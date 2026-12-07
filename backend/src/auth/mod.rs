use crate::config::AppConfig;
use crate::errors::{AppError, AppResult};
use crate::models::{UserPublic, UserRole};
use crate::utils::sha256_hex;
use argon2::{
    password_hash::{rand_core::OsRng, PasswordHash, PasswordHasher, PasswordVerifier, SaltString},
    Argon2,
};
use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use chrono::{DateTime, Duration, Utc};
use rand::RngCore;
use sqlx::{PgPool, Row};
use uuid::Uuid;

pub const SESSION_COOKIE_NAME: &str = "tg_session";

pub fn hash_password(password: &str) -> AppResult<String> {
    let salt = SaltString::generate(&mut OsRng);
    Argon2::default()
        .hash_password(password.as_bytes(), &salt)
        .map(|h| h.to_string())
        .map_err(|e| AppError::Internal(format!("Password hashing failed: {e}")))
}

pub fn verify_password(password: &str, stored_hash: &str) -> bool {
    let Ok(parsed) = PasswordHash::new(stored_hash) else {
        return false;
    };
    Argon2::default()
        .verify_password(password.as_bytes(), &parsed)
        .is_ok()
}

pub fn generate_random_token() -> String {
    let mut bytes = [0u8; 32];
    OsRng.fill_bytes(&mut bytes);
    URL_SAFE_NO_PAD.encode(bytes)
}

pub struct CreatedSession {
    pub raw_session_token: String,
    pub csrf_token: String,
    pub expires_at: DateTime<Utc>,
}

pub async fn create_user_session(
    pool: &PgPool,
    config: &AppConfig,
    user_id: Uuid,
    ip_address: Option<&str>,
    user_agent: Option<&str>,
) -> AppResult<CreatedSession> {
    let raw_session_token = generate_random_token();
    let csrf_token = generate_random_token();
    let token_hash = sha256_hex(raw_session_token.as_bytes());
    let csrf_token_hash = sha256_hex(csrf_token.as_bytes());
    let expires_at = Utc::now() + Duration::hours(config.session_ttl_hours);

    sqlx::query(
        r#"
        INSERT INTO user_sessions (user_id, token_hash, csrf_token_hash, ip_address, user_agent, expires_at)
        VALUES ($1, $2, $3, $4, $5, $6)
        "#,
    )
    .bind(user_id)
    .bind(&token_hash)
    .bind(&csrf_token_hash)
    .bind(ip_address)
    .bind(user_agent)
    .bind(expires_at)
    .execute(pool)
    .await?;

    Ok(CreatedSession {
        raw_session_token,
        csrf_token,
        expires_at,
    })
}

pub async fn revoke_session_by_token(pool: &PgPool, raw_token: &str) -> AppResult<()> {
    let token_hash = sha256_hex(raw_token.as_bytes());
    sqlx::query("UPDATE user_sessions SET revoked_at = NOW() WHERE token_hash = $1 AND revoked_at IS NULL")
        .bind(token_hash)
        .execute(pool)
        .await?;
    Ok(())
}

pub async fn revoke_all_user_sessions(pool: &PgPool, user_id: Uuid) -> AppResult<()> {
    sqlx::query("UPDATE user_sessions SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL")
        .bind(user_id)
        .execute(pool)
        .await?;
    Ok(())
}

pub async fn lookup_active_session(
    pool: &PgPool,
    raw_token: &str,
) -> AppResult<Option<(UserPublic, String, DateTime<Utc>)>> {
    let token_hash = sha256_hex(raw_token.as_bytes());
    let row = sqlx::query(
        r#"
        SELECT
            u.id, u.email, u.display_name, u.role, u.email_verified, u.is_active, u.created_at,
            s.csrf_token_hash, s.expires_at
        FROM user_sessions s
        INNER JOIN users u ON u.id = s.user_id
        WHERE s.token_hash = $1
          AND s.revoked_at IS NULL
          AND s.expires_at > NOW()
          AND u.is_active = TRUE
        "#,
    )
    .bind(token_hash)
    .fetch_optional(pool)
    .await?;

    let Some(row) = row else {
        return Ok(None);
    };

    let user = UserPublic {
        id: row.get("id"),
        email: row.get("email"),
        display_name: row.get("display_name"),
        role: UserRole::from_db(row.get::<String, _>("role").as_str()),
        email_verified: row.get("email_verified"),
        created_at: row.get("created_at"),
    };
    let csrf_token_hash: String = row.get("csrf_token_hash");
    let expires_at: DateTime<Utc> = row.get("expires_at");

    Ok(Some((user, csrf_token_hash, expires_at)))
}

pub fn build_session_cookie(config: &AppConfig, raw_token: &str) -> String {
    let max_age = config.session_ttl_hours * 3600;
    let secure_attr = if config.cookie_secure { "; Secure" } else { "" };
    format!(
        "{SESSION_COOKIE_NAME}={raw_token}; HttpOnly; Path=/; Max-Age={max_age}; SameSite={}{}",
        config.cookie_samesite, secure_attr
    )
}

pub fn build_clear_session_cookie(config: &AppConfig) -> String {
    let secure_attr = if config.cookie_secure { "; Secure" } else { "" };
    format!(
        "{SESSION_COOKIE_NAME}=; HttpOnly; Path=/; Max-Age=0; SameSite={}{}",
        config.cookie_samesite, secure_attr
    )
}
