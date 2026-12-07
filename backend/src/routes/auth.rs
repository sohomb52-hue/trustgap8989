use crate::auth::{
    build_clear_session_cookie, build_session_cookie, create_user_session, generate_random_token,
    hash_password, revoke_all_user_sessions, revoke_session_by_token, verify_password,
};
use crate::errors::{AppError, AppResult};
use crate::middleware::{extract_client_ip, AppState, AuthContext};
use crate::models::{
    AuthSessionResponse, LoginRequest, PasswordResetConfirm, PasswordResetRequest, RegisterRequest,
    UpdateProfileRequest, UserPublic, UserRole,
};
use crate::security::write_audit_log;
use crate::utils::{normalize_email, sha256_hex};
use axum::{
    extract::State,
    http::{header, HeaderMap, StatusCode},
    response::IntoResponse,
    Json,
};
use chrono::{Duration, Utc};
use serde_json::json;
use sqlx::Row;
use uuid::Uuid;
use validator::Validate;

#[utoipa::path(
    post,
    path = "/api/v1/auth/register",
    request_body = RegisterRequest,
    responses((status = 201, body = AuthSessionResponse))
)]
pub async fn register(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(payload): Json<RegisterRequest>,
) -> AppResult<impl IntoResponse> {
    payload
        .validate()
        .map_err(|e| AppError::Validation(e.to_string()))?;

    let email = normalize_email(&payload.email);
    let ip = extract_client_ip(&headers);
    let ua = headers
        .get(header::USER_AGENT)
        .and_then(|v| v.to_str().ok())
        .map(|s| s.to_string());

    let existing: Option<Uuid> =
        sqlx::query_scalar("SELECT id FROM users WHERE LOWER(email) = $1")
            .bind(&email)
            .fetch_optional(&state.db)
            .await?;

    if existing.is_some() {
        return Err(AppError::Conflict(
            "An account with that email already exists".to_string(),
        ));
    }

    let password_hash = hash_password(&payload.password)?;

    let mut tx = state.db.begin().await?;
    let row = sqlx::query(
        r#"
        INSERT INTO users (email, display_name, password_hash, role)
        VALUES ($1, $2, $3, 'user')
        RETURNING id, email, display_name, role, email_verified, created_at
        "#,
    )
    .bind(&email)
    .bind(payload.display_name.trim())
    .bind(&password_hash)
    .fetch_one(&mut *tx)
    .await?;

    let user_id: Uuid = row.get("id");
    sqlx::query("INSERT INTO user_settings (user_id) VALUES ($1)")
        .bind(user_id)
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;

    let session = create_user_session(
        &state.db,
        &state.config,
        user_id,
        ip.as_deref(),
        ua.as_deref(),
    )
    .await?;

    write_audit_log(
        &state.db,
        Some(user_id),
        "auth.register",
        "user",
        Some(user_id),
        "success",
        ip.as_deref(),
        json!({}),
    )
    .await;

    let user = UserPublic {
        id: user_id,
        email: row.get("email"),
        display_name: row.get("display_name"),
        role: UserRole::from_db(row.get::<String, _>("role").as_str()),
        email_verified: row.get("email_verified"),
        created_at: row.get("created_at"),
    };

    let cookie = build_session_cookie(&state.config, &session.raw_session_token);
    Ok((
        StatusCode::CREATED,
        [(header::SET_COOKIE, cookie)],
        Json(AuthSessionResponse {
            user,
            csrf_token: session.csrf_token,
            expires_at: session.expires_at,
        }),
    ))
}

#[utoipa::path(
    post,
    path = "/api/v1/auth/login",
    request_body = LoginRequest,
    responses((status = 200, body = AuthSessionResponse))
)]
pub async fn login(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(payload): Json<LoginRequest>,
) -> AppResult<impl IntoResponse> {
    payload
        .validate()
        .map_err(|e| AppError::Validation(e.to_string()))?;

    let email = normalize_email(&payload.email);
    let ip = extract_client_ip(&headers);
    let rate_key = format!("login:{}:{}", ip.as_deref().unwrap_or("unknown"), email);

    if !state.login_limiter.check_and_record(&rate_key) {
        write_audit_log(
            &state.db,
            None,
            "auth.login_rate_limited",
            "user",
            None,
            "denied",
            ip.as_deref(),
            json!({ "email": email }),
        )
        .await;
        return Err(AppError::TooManyRequests(
            "Too many login attempts. Please wait before retrying.".to_string(),
        ));
    }

    let ua = headers
        .get(header::USER_AGENT)
        .and_then(|v| v.to_str().ok())
        .map(|s| s.to_string());

    let row = sqlx::query(
        r#"
        SELECT id, email, display_name, password_hash, role, email_verified, is_active,
               failed_login_attempts, locked_until, created_at
        FROM users
        WHERE LOWER(email) = $1
        "#,
    )
    .bind(&email)
    .fetch_optional(&state.db)
    .await?;

    let Some(row) = row else {
        write_audit_log(
            &state.db,
            None,
            "auth.login_failed",
            "user",
            None,
            "failure",
            ip.as_deref(),
            json!({ "reason": "unknown_account" }),
        )
        .await;
        return Err(AppError::Unauthorized(
            "Invalid email or password".to_string(),
        ));
    };

    let user_id: Uuid = row.get("id");
    let is_active: bool = row.get("is_active");
    let locked_until: Option<chrono::DateTime<Utc>> = row.get("locked_until");

    if !is_active {
        return Err(AppError::Forbidden("Account is deactivated".to_string()));
    }

    if let Some(until) = locked_until {
        if until > Utc::now() {
            return Err(AppError::TooManyRequests(
                "Account temporarily locked due to repeated failed attempts".to_string(),
            ));
        }
    }

    let stored_hash: String = row.get("password_hash");
    if !verify_password(&payload.password, &stored_hash) {
        let attempts: i32 = row.get("failed_login_attempts");
        let next_attempts = attempts + 1;
        let next_lock = if next_attempts >= 5 {
            Some(Utc::now() + Duration::minutes(15))
        } else {
            None
        };
        sqlx::query(
            "UPDATE users SET failed_login_attempts = $2, locked_until = $3, updated_at = NOW() WHERE id = $1",
        )
        .bind(user_id)
        .bind(next_attempts)
        .bind(next_lock)
        .execute(&state.db)
        .await?;

        write_audit_log(
            &state.db,
            Some(user_id),
            "auth.login_failed",
            "user",
            Some(user_id),
            "failure",
            ip.as_deref(),
            json!({ "attempts": next_attempts }),
        )
        .await;

        return Err(AppError::Unauthorized(
            "Invalid email or password".to_string(),
        ));
    }

    sqlx::query(
        "UPDATE users SET failed_login_attempts = 0, locked_until = NULL, updated_at = NOW() WHERE id = $1",
    )
    .bind(user_id)
    .execute(&state.db)
    .await?;

    let session = create_user_session(
        &state.db,
        &state.config,
        user_id,
        ip.as_deref(),
        ua.as_deref(),
    )
    .await?;

    write_audit_log(
        &state.db,
        Some(user_id),
        "auth.login",
        "user",
        Some(user_id),
        "success",
        ip.as_deref(),
        json!({}),
    )
    .await;

    let user = UserPublic {
        id: user_id,
        email: row.get("email"),
        display_name: row.get("display_name"),
        role: UserRole::from_db(row.get::<String, _>("role").as_str()),
        email_verified: row.get("email_verified"),
        created_at: row.get("created_at"),
    };

    let cookie = build_session_cookie(&state.config, &session.raw_session_token);
    Ok((
        StatusCode::OK,
        [(header::SET_COOKIE, cookie)],
        Json(AuthSessionResponse {
            user,
            csrf_token: session.csrf_token,
            expires_at: session.expires_at,
        }),
    ))
}

#[utoipa::path(post, path = "/api/v1/auth/logout", responses((status = 200)))]
pub async fn logout(
    State(state): State<AppState>,
    headers: HeaderMap,
    auth: AuthContext,
) -> AppResult<impl IntoResponse> {
    revoke_session_by_token(&state.db, &auth.raw_token).await?;
    let ip = extract_client_ip(&headers);
    write_audit_log(
        &state.db,
        Some(auth.user.id),
        "auth.logout",
        "session",
        None,
        "success",
        ip.as_deref(),
        json!({}),
    )
    .await;

    let clear_cookie = build_clear_session_cookie(&state.config);
    Ok((
        StatusCode::OK,
        [(header::SET_COOKIE, clear_cookie)],
        Json(json!({ "status": "logged_out" })),
    ))
}

#[utoipa::path(get, path = "/api/v1/auth/me", responses((status = 200, body = UserPublic)))]
pub async fn me(
    State(state): State<AppState>,
    auth: AuthContext,
) -> AppResult<Json<serde_json::Value>> {
    let settings = sqlx::query(
        "SELECT default_retention_days, enable_ai_semantic_analysis, preferred_theme FROM user_settings WHERE user_id = $1",
    )
    .bind(auth.user.id)
    .fetch_optional(&state.db)
    .await?;

    let settings_json = settings.map(|r| {
        json!({
            "default_retention_days": r.get::<i32, _>("default_retention_days"),
            "enable_ai_semantic_analysis": r.get::<bool, _>("enable_ai_semantic_analysis"),
            "preferred_theme": r.get::<String, _>("preferred_theme"),
        })
    });

    Ok(Json(json!({
        "user": auth.user,
        "settings": settings_json
    })))
}

pub async fn update_me(
    State(state): State<AppState>,
    auth: AuthContext,
    Json(payload): Json<UpdateProfileRequest>,
) -> AppResult<Json<serde_json::Value>> {
    payload
        .validate()
        .map_err(|e| AppError::Validation(e.to_string()))?;

    if let Some(name) = payload.display_name {
        sqlx::query("UPDATE users SET display_name = $2, updated_at = NOW() WHERE id = $1")
            .bind(auth.user.id)
            .bind(name.trim())
            .execute(&state.db)
            .await?;
    }

    if payload.default_retention_days.is_some()
        || payload.enable_ai_semantic_analysis.is_some()
        || payload.preferred_theme.is_some()
    {
        let retention = payload.default_retention_days.map(|d| d.clamp(7, 3650));
        let theme = payload.preferred_theme.filter(|t| t == "dark" || t == "light");
        sqlx::query(
            r#"
            UPDATE user_settings
            SET default_retention_days = COALESCE($2, default_retention_days),
                enable_ai_semantic_analysis = COALESCE($3, enable_ai_semantic_analysis),
                preferred_theme = COALESCE($4, preferred_theme),
                updated_at = NOW()
            WHERE user_id = $1
            "#,
        )
        .bind(auth.user.id)
        .bind(retention)
        .bind(payload.enable_ai_semantic_analysis)
        .bind(theme)
        .execute(&state.db)
        .await?;
    }

    Ok(Json(json!({ "updated": true })))
}

pub async fn request_password_reset(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(payload): Json<PasswordResetRequest>,
) -> AppResult<Json<serde_json::Value>> {
    payload
        .validate()
        .map_err(|e| AppError::Validation(e.to_string()))?;
    let email = normalize_email(&payload.email);
    let ip = extract_client_ip(&headers);

    if let Some(user_id) = sqlx::query_scalar::<_, Uuid>("SELECT id FROM users WHERE LOWER(email) = $1")
        .bind(&email)
        .fetch_optional(&state.db)
        .await?
    {
        let raw_token = generate_random_token();
        let token_hash = sha256_hex(raw_token.as_bytes());
        let expires_at = Utc::now() + Duration::minutes(30);
        sqlx::query(
            "INSERT INTO auth_tokens (user_id, purpose, token_hash, expires_at) VALUES ($1, 'password_reset', $2, $3)",
        )
        .bind(user_id)
        .bind(token_hash)
        .bind(expires_at)
        .execute(&state.db)
        .await?;

        write_audit_log(
            &state.db,
            Some(user_id),
            "auth.password_reset_requested",
            "user",
            Some(user_id),
            "success",
            ip.as_deref(),
            json!({}),
        )
        .await;
    }

    // Never reveal whether an email exists in the system
    Ok(Json(json!({
        "status": "If the account exists, a password reset instruction has been queued."
    })))
}

pub async fn confirm_password_reset(
    State(state): State<AppState>,
    Json(payload): Json<PasswordResetConfirm>,
) -> AppResult<Json<serde_json::Value>> {
    payload
        .validate()
        .map_err(|e| AppError::Validation(e.to_string()))?;

    let token_hash = sha256_hex(payload.token.as_bytes());
    let row = sqlx::query(
        r#"
        SELECT id, user_id
        FROM auth_tokens
        WHERE token_hash = $1
          AND purpose = 'password_reset'
          AND consumed_at IS NULL
          AND expires_at > NOW()
        "#,
    )
    .bind(&token_hash)
    .fetch_optional(&state.db)
    .await?
    .ok_or_else(|| AppError::BadRequest("Invalid or expired password reset token".to_string()))?;

    let token_id: Uuid = row.get("id");
    let user_id: Uuid = row.get("user_id");
    let new_hash = hash_password(&payload.new_password)?;

    let mut tx = state.db.begin().await?;
    sqlx::query("UPDATE users SET password_hash = $2, failed_login_attempts = 0, locked_until = NULL, updated_at = NOW() WHERE id = $1")
        .bind(user_id)
        .bind(&new_hash)
        .execute(&mut *tx)
        .await?;
    sqlx::query("UPDATE auth_tokens SET consumed_at = NOW() WHERE id = $1")
        .bind(token_id)
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;

    revoke_all_user_sessions(&state.db, user_id).await?;
    Ok(Json(json!({ "status": "password_updated" })))
}
