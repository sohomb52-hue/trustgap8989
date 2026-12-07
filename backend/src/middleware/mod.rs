use crate::auth::{lookup_active_session, SESSION_COOKIE_NAME};
use crate::config::AppConfig;
use crate::errors::AppError;
use crate::models::UserPublic;
use crate::security::InMemoryRateLimiter;
use crate::utils::{constant_time_eq, sha256_hex};
use axum::{
    extract::FromRequestParts,
    http::{header, request::Parts, Method},
};
use sqlx::PgPool;
use std::sync::Arc;

#[derive(Clone)]
pub struct AppState {
    pub config: AppConfig,
    pub db: PgPool,
    pub redis: Option<redis::Client>,
    pub http_client: reqwest::Client,
    pub login_limiter: Arc<InMemoryRateLimiter>,
    pub api_limiter: Arc<InMemoryRateLimiter>,
}

#[derive(Debug, Clone)]
pub struct AuthContext {
    pub user: UserPublic,
    pub raw_token: String,
    pub csrf_token_hash: String,
    pub via_cookie: bool,
}

#[axum::async_trait]
impl FromRequestParts<AppState> for AuthContext {
    type Rejection = AppError;

    async fn from_request_parts(
        parts: &mut Parts,
        state: &AppState,
    ) -> Result<Self, Self::Rejection> {
        let mut via_cookie = false;
        let raw_token = if let Some(cookie_token) = extract_cookie_token(parts) {
            via_cookie = true;
            cookie_token
        } else if let Some(bearer) = extract_bearer_token(parts) {
            bearer
        } else {
            return Err(AppError::Unauthorized(
                "Authentication required".to_string(),
            ));
        };

        let Some((user, csrf_token_hash, _expires_at)) =
            lookup_active_session(&state.db, &raw_token).await?
        else {
            return Err(AppError::Unauthorized(
                "Session is invalid, expired, or revoked".to_string(),
            ));
        };

        // Enforce CSRF and Origin checks for cookie-authenticated mutations
        if via_cookie
            && matches!(
                parts.method,
                Method::POST | Method::PUT | Method::PATCH | Method::DELETE
            )
        {
            verify_origin(&parts.headers, &state.config)?;
            let provided_csrf = parts
                .headers
                .get("x-csrf-token")
                .and_then(|v| v.to_str().ok())
                .ok_or_else(|| AppError::Forbidden("Missing X-CSRF-Token header".to_string()))?;

            let provided_hash = sha256_hex(provided_csrf.as_bytes());
            if !constant_time_eq(&provided_hash, &csrf_token_hash) {
                return Err(AppError::Forbidden("Invalid CSRF token".to_string()));
            }
        }

        Ok(AuthContext {
            user,
            raw_token,
            csrf_token_hash,
            via_cookie,
        })
    }
}

fn verify_origin(headers: &axum::http::HeaderMap, config: &AppConfig) -> Result<(), AppError> {
    if let Some(origin) = headers.get(header::ORIGIN).and_then(|v| v.to_str().ok()) {
        if !config.allowed_origins.iter().any(|allowed| allowed == origin) {
            return Err(AppError::Forbidden(
                "Request origin is not in CORS/CSRF allowlist".to_string(),
            ));
        }
    }
    Ok(())
}

fn extract_cookie_token(parts: &Parts) -> Option<String> {
    let cookie_header = parts.headers.get(header::COOKIE)?.to_str().ok()?;
    for pair in cookie_header.split(';') {
        let mut kv = pair.trim().splitn(2, '=');
        let key = kv.next()?.trim();
        let val = kv.next()?.trim();
        if key == SESSION_COOKIE_NAME && !val.is_empty() {
            return Some(val.to_string());
        }
    }
    None
}

fn extract_bearer_token(parts: &Parts) -> Option<String> {
    let auth = parts.headers.get(header::AUTHORIZATION)?.to_str().ok()?;
    let token = auth.strip_prefix("Bearer ")?.trim();
    if token.is_empty() {
        None
    } else {
        Some(token.to_string())
    }
}

pub fn extract_client_ip(headers: &axum::http::HeaderMap) -> Option<String> {
    if let Some(fwd) = headers.get("x-forwarded-for").and_then(|v| v.to_str().ok()) {
        if let Some(first) = fwd.split(',').next() {
            let trimmed = first.trim();
            if !trimmed.is_empty() {
                return Some(trimmed.to_string());
            }
        }
    }
    headers
        .get("x-real-ip")
        .and_then(|v| v.to_str().ok())
        .map(|s| s.trim().to_string())
}
