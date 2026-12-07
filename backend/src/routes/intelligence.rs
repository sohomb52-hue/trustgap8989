use crate::errors::{AppError, AppResult};
use crate::middleware::{AppState, AuthContext};
use axum::{
    extract::{Path, Query, State},
    Json,
};
use serde::Deserialize;
use serde_json::json;
use sqlx::Row;
use uuid::Uuid;

#[derive(Deserialize)]
pub struct IndicatorSearchQuery {
    pub q: Option<String>,
    pub indicator_type: Option<String>,
    pub limit: Option<i64>,
}

pub async fn get_indicator_detail(
    State(state): State<AppState>,
    auth: AuthContext,
    Path(indicator_id): Path<Uuid>,
) -> AppResult<Json<serde_json::Value>> {
    // Enforce strict user isolation: never reveal another user's private PII/evidence
    let row = if auth.user.role.can_access_all_investigations() {
        sqlx::query(
            r#"
            SELECT ei.id, ei.investigation_id, ei.indicator_type, ei.normalized_value,
                   ei.source, ei.confidence, ei.severity, ei.is_verified, ei.first_seen, ei.last_seen,
                   ti.provider_references
            FROM extracted_indicators ei
            LEFT JOIN threat_intelligence ti ON ti.id = ei.threat_intel_id
            WHERE ei.id = $1
            "#,
        )
        .bind(indicator_id)
        .fetch_optional(&state.db)
        .await?
    } else {
        sqlx::query(
            r#"
            SELECT ei.id, ei.investigation_id, ei.indicator_type, ei.normalized_value,
                   ei.source, ei.confidence, ei.severity, ei.is_verified, ei.first_seen, ei.last_seen,
                   ti.provider_references
            FROM extracted_indicators ei
            INNER JOIN investigations inv ON inv.id = ei.investigation_id
            LEFT JOIN threat_intelligence ti ON ti.id = ei.threat_intel_id
            WHERE ei.id = $1 AND inv.owner_id = $2
            "#,
        )
        .bind(indicator_id)
        .bind(auth.user.id)
        .fetch_optional(&state.db)
        .await?
    };

    let Some(row) = row else {
        return Err(AppError::NotFound("Indicator not found".to_string()));
    };

    Ok(Json(json!({
        "id": row.get::<Uuid, _>("id"),
        "investigation_id": row.get::<Uuid, _>("investigation_id"),
        "indicator_type": row.get::<String, _>("indicator_type"),
        "normalized_value": row.get::<String, _>("normalized_value"),
        "source": row.get::<String, _>("source"),
        "confidence": row.get::<f64, _>("confidence"),
        "severity": row.get::<String, _>("severity"),
        "is_verified": row.get::<bool, _>("is_verified"),
        "first_seen": row.get::<chrono::DateTime<chrono::Utc>, _>("first_seen"),
        "last_seen": row.get::<chrono::DateTime<chrono::Utc>, _>("last_seen"),
        "provider_references": row.get::<Option<serde_json::Value>, _>("provider_references").unwrap_or_else(|| json!([])),
    })))
}

pub async fn search_indicators(
    State(state): State<AppState>,
    auth: AuthContext,
    Query(query): Query<IndicatorSearchQuery>,
) -> AppResult<Json<serde_json::Value>> {
    let q_pattern = query
        .q
        .as_deref()
        .map(|s| format!("%{}%", s.trim().to_ascii_lowercase()))
        .unwrap_or_else(|| "%".to_string());
    let limit = query.limit.unwrap_or(30).clamp(1, 100);

    let rows = if auth.user.role.can_access_all_investigations() {
        sqlx::query(
            r#"
            SELECT id, investigation_id, indicator_type, normalized_value, source, confidence, severity, is_verified, first_seen
            FROM extracted_indicators
            WHERE LOWER(normalized_value) LIKE $1
              AND ($2::text IS NULL OR indicator_type = $2)
            ORDER BY first_seen DESC
            LIMIT $3
            "#,
        )
        .bind(&q_pattern)
        .bind(&query.indicator_type)
        .bind(limit)
        .fetch_all(&state.db)
        .await?
    } else {
        sqlx::query(
            r#"
            SELECT ei.id, ei.investigation_id, ei.indicator_type, ei.normalized_value, ei.source, ei.confidence, ei.severity, ei.is_verified, ei.first_seen
            FROM extracted_indicators ei
            INNER JOIN investigations inv ON inv.id = ei.investigation_id
            WHERE inv.owner_id = $1
              AND LOWER(ei.normalized_value) LIKE $2
              AND ($3::text IS NULL OR ei.indicator_type = $3)
            ORDER BY ei.first_seen DESC
            LIMIT $4
            "#,
        )
        .bind(auth.user.id)
        .bind(&q_pattern)
        .bind(&query.indicator_type)
        .bind(limit)
        .fetch_all(&state.db)
        .await?
    };

    let items: Vec<serde_json::Value> = rows
        .into_iter()
        .map(|r| {
            json!({
                "id": r.get::<Uuid, _>("id"),
                "investigation_id": r.get::<Uuid, _>("investigation_id"),
                "indicator_type": r.get::<String, _>("indicator_type"),
                "normalized_value": r.get::<String, _>("normalized_value"),
                "source": r.get::<String, _>("source"),
                "confidence": r.get::<f64, _>("confidence"),
                "severity": r.get::<String, _>("severity"),
                "is_verified": r.get::<bool, _>("is_verified"),
                "first_seen": r.get::<chrono::DateTime<chrono::Utc>, _>("first_seen"),
            })
        })
        .collect();

    Ok(Json(json!({ "items": items })))
}
