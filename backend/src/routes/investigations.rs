use crate::correlation::load_correlation_graph;
use crate::errors::{AppError, AppResult};
use crate::middleware::{extract_client_ip, AppState, AuthContext};
use crate::models::{
    AddEvidenceRequest, AddNoteRequest, CreateInvestigationRequest, EvidenceRecord,
    InvestigationSummary, PaginationQuery, UpdateInvestigationRequest,
};
use crate::security::write_audit_log;
use crate::services::reporting::{build_investigation_json_report, render_pdf_report};
use axum::{
    extract::{Path, Query, State},
    http::{header, HeaderMap, StatusCode},
    response::IntoResponse,
    Json,
};
use chrono::{Duration, Utc};
use serde::Deserialize;
use serde_json::json;
use sqlx::{PgPool, Row};
use uuid::Uuid;
use validator::Validate;

pub async fn verify_investigation_access(
    pool: &PgPool,
    auth: &AuthContext,
    investigation_id: Uuid,
) -> AppResult<InvestigationSummary> {
    let row = sqlx::query(
        r#"
        SELECT id, owner_id, title, description, status, overall_risk_level,
               overall_risk_score, confidence_level, risk_summary, tags, created_at, updated_at
        FROM investigations
        WHERE id = $1
        "#,
    )
    .bind(investigation_id)
    .fetch_optional(pool)
    .await?
    .ok_or_else(|| AppError::NotFound("Investigation not found".to_string()))?;

    let owner_id: Uuid = row.get("owner_id");
    if owner_id != auth.user.id && !auth.user.role.can_access_all_investigations() {
        return Err(AppError::Forbidden(
            "You do not have permission to access this investigation".to_string(),
        ));
    }

    Ok(InvestigationSummary {
        id: row.get("id"),
        owner_id,
        title: row.get("title"),
        description: row.get("description"),
        status: row.get("status"),
        overall_risk_level: row.get("overall_risk_level"),
        overall_risk_score: row.get("overall_risk_score"),
        confidence_level: row.get("confidence_level"),
        risk_summary: row.get("risk_summary"),
        tags: row.get("tags"),
        created_at: row.get("created_at"),
        updated_at: row.get("updated_at"),
    })
}

pub async fn create_investigation(
    State(state): State<AppState>,
    headers: HeaderMap,
    auth: AuthContext,
    Json(payload): Json<CreateInvestigationRequest>,
) -> AppResult<impl IntoResponse> {
    payload
        .validate()
        .map_err(|e| AppError::Validation(e.to_string()))?;

    let tags: Vec<String> = payload
        .tags
        .unwrap_or_default()
        .into_iter()
        .map(|t| t.trim().to_string())
        .filter(|t| !t.is_empty())
        .take(15)
        .collect();

    let retention_expires_at = Utc::now() + Duration::days(state.config.evidence_retention_days);

    let row = sqlx::query(
        r#"
        INSERT INTO investigations (owner_id, title, description, tags, retention_expires_at)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING id, owner_id, title, description, status, overall_risk_level,
                  overall_risk_score, confidence_level, risk_summary, tags, created_at, updated_at
        "#,
    )
    .bind(auth.user.id)
    .bind(payload.title.trim())
    .bind(payload.description.unwrap_or_default().trim())
    .bind(&tags)
    .bind(retention_expires_at)
    .fetch_one(&state.db)
    .await?;

    let inv_id: Uuid = row.get("id");
    sqlx::query(
        "INSERT INTO investigation_timeline (investigation_id, actor_id, event_type, title, description, provenance) VALUES ($1, $2, 'case_created', 'Investigation Opened', 'Case initialized by user.', 'user_provided')",
    )
    .bind(inv_id)
    .bind(auth.user.id)
    .execute(&state.db)
    .await?;

    let ip = extract_client_ip(&headers);
    write_audit_log(
        &state.db,
        Some(auth.user.id),
        "investigation.create",
        "investigation",
        Some(inv_id),
        "success",
        ip.as_deref(),
        json!({}),
    )
    .await;

    Ok((
        StatusCode::CREATED,
        Json(InvestigationSummary {
            id: inv_id,
            owner_id: row.get("owner_id"),
            title: row.get("title"),
            description: row.get("description"),
            status: row.get("status"),
            overall_risk_level: row.get("overall_risk_level"),
            overall_risk_score: row.get("overall_risk_score"),
            confidence_level: row.get("confidence_level"),
            risk_summary: row.get("risk_summary"),
            tags: row.get("tags"),
            created_at: row.get("created_at"),
            updated_at: row.get("updated_at"),
        }),
    ))
}

pub async fn list_investigations(
    State(state): State<AppState>,
    auth: AuthContext,
    Query(query): Query<PaginationQuery>,
) -> AppResult<Json<serde_json::Value>> {
    let page = query.page.unwrap_or(1).max(1);
    let per_page = query.per_page.unwrap_or(20).clamp(1, 100);
    let offset = (page - 1) * per_page;

    let rows = if auth.user.role.can_access_all_investigations() {
        sqlx::query(
            r#"
            SELECT id, owner_id, title, description, status, overall_risk_level,
                   overall_risk_score, confidence_level, risk_summary, tags, created_at, updated_at
            FROM investigations
            WHERE ($1::text IS NULL OR status = $1)
            ORDER BY updated_at DESC
            LIMIT $2 OFFSET $3
            "#,
        )
        .bind(&query.status)
        .bind(per_page)
        .bind(offset)
        .fetch_all(&state.db)
        .await?
    } else {
        sqlx::query(
            r#"
            SELECT id, owner_id, title, description, status, overall_risk_level,
                   overall_risk_score, confidence_level, risk_summary, tags, created_at, updated_at
            FROM investigations
            WHERE owner_id = $1
              AND ($2::text IS NULL OR status = $2)
            ORDER BY updated_at DESC
            LIMIT $3 OFFSET $4
            "#,
        )
        .bind(auth.user.id)
        .bind(&query.status)
        .bind(per_page)
        .bind(offset)
        .fetch_all(&state.db)
        .await?
    };

    let items: Vec<InvestigationSummary> = rows
        .into_iter()
        .map(|row| InvestigationSummary {
            id: row.get("id"),
            owner_id: row.get("owner_id"),
            title: row.get("title"),
            description: row.get("description"),
            status: row.get("status"),
            overall_risk_level: row.get("overall_risk_level"),
            overall_risk_score: row.get("overall_risk_score"),
            confidence_level: row.get("confidence_level"),
            risk_summary: row.get("risk_summary"),
            tags: row.get("tags"),
            created_at: row.get("created_at"),
            updated_at: row.get("updated_at"),
        })
        .collect();

    Ok(Json(json!({
        "items": items,
        "page": page,
        "per_page": per_page,
    })))
}

pub async fn get_investigation(
    State(state): State<AppState>,
    auth: AuthContext,
    Path(id): Path<Uuid>,
) -> AppResult<Json<InvestigationSummary>> {
    let summary = verify_investigation_access(&state.db, &auth, id).await?;
    Ok(Json(summary))
}

pub async fn update_investigation(
    State(state): State<AppState>,
    auth: AuthContext,
    Path(id): Path<Uuid>,
    Json(payload): Json<UpdateInvestigationRequest>,
) -> AppResult<Json<InvestigationSummary>> {
    payload
        .validate()
        .map_err(|e| AppError::Validation(e.to_string()))?;
    let _ = verify_investigation_access(&state.db, &auth, id).await?;

    let status_str = payload.status.map(|s| s.as_str().to_string());
    let row = sqlx::query(
        r#"
        UPDATE investigations
        SET title = COALESCE($2, title),
            description = COALESCE($3, description),
            status = COALESCE($4, status),
            tags = COALESCE($5, tags),
            updated_at = NOW()
        WHERE id = $1
        RETURNING id, owner_id, title, description, status, overall_risk_level,
                  overall_risk_score, confidence_level, risk_summary, tags, created_at, updated_at
        "#,
    )
    .bind(id)
    .bind(payload.title.map(|t| t.trim().to_string()))
    .bind(payload.description.map(|d| d.trim().to_string()))
    .bind(status_str)
    .bind(payload.tags)
    .fetch_one(&state.db)
    .await?;

    Ok(Json(InvestigationSummary {
        id: row.get("id"),
        owner_id: row.get("owner_id"),
        title: row.get("title"),
        description: row.get("description"),
        status: row.get("status"),
        overall_risk_level: row.get("overall_risk_level"),
        overall_risk_score: row.get("overall_risk_score"),
        confidence_level: row.get("confidence_level"),
        risk_summary: row.get("risk_summary"),
        tags: row.get("tags"),
        created_at: row.get("created_at"),
        updated_at: row.get("updated_at"),
    }))
}

pub async fn delete_investigation(
    State(state): State<AppState>,
    headers: HeaderMap,
    auth: AuthContext,
    Path(id): Path<Uuid>,
) -> AppResult<Json<serde_json::Value>> {
    let existing = verify_investigation_access(&state.db, &auth, id).await?;
    if existing.owner_id != auth.user.id && auth.user.role != crate::models::UserRole::Admin {
        return Err(AppError::Forbidden(
            "Only the investigation owner or administrator can delete a case".to_string(),
        ));
    }

    sqlx::query("DELETE FROM investigations WHERE id = $1")
        .bind(id)
        .execute(&state.db)
        .await?;

    let ip = extract_client_ip(&headers);
    write_audit_log(
        &state.db,
        Some(auth.user.id),
        "investigation.delete",
        "investigation",
        Some(id),
        "success",
        ip.as_deref(),
        json!({}),
    )
    .await;

    Ok(Json(json!({ "deleted": true, "id": id })))
}

pub async fn add_evidence(
    State(state): State<AppState>,
    auth: AuthContext,
    Path(investigation_id): Path<Uuid>,
    Json(payload): Json<AddEvidenceRequest>,
) -> AppResult<impl IntoResponse> {
    payload
        .validate()
        .map_err(|e| AppError::Validation(e.to_string()))?;
    let _ = verify_investigation_access(&state.db, &auth, investigation_id).await?;

    let row = sqlx::query(
        r#"
        INSERT INTO evidence (investigation_id, submitted_by, evidence_type, source_label, raw_content, provenance)
        VALUES ($1, $2, $3, $4, $5, 'user_provided')
        RETURNING id, investigation_id, submitted_by, evidence_type, source_label, raw_content,
                  file_name, verified_mime_type, file_size_bytes, file_sha256, provenance, metadata, created_at
        "#,
    )
    .bind(investigation_id)
    .bind(auth.user.id)
    .bind(payload.evidence_type.as_str())
    .bind(payload.source_label.unwrap_or_default().trim())
    .bind(&payload.content)
    .fetch_one(&state.db)
    .await?;

    let ev_id: Uuid = row.get("id");
    sqlx::query(
        "INSERT INTO investigation_timeline (investigation_id, actor_id, event_type, title, description, provenance) VALUES ($1, $2, 'evidence_added', 'Evidence Submitted', $3, 'user_provided')",
    )
    .bind(investigation_id)
    .bind(auth.user.id)
    .bind(format!("Added {} evidence item.", payload.evidence_type.as_str()))
    .execute(&state.db)
    .await?;

    Ok((
        StatusCode::CREATED,
        Json(EvidenceRecord {
            id: ev_id,
            investigation_id: row.get("investigation_id"),
            submitted_by: row.get("submitted_by"),
            evidence_type: row.get("evidence_type"),
            source_label: row.get("source_label"),
            raw_content: row.get("raw_content"),
            file_name: row.get("file_name"),
            verified_mime_type: row.get("verified_mime_type"),
            file_size_bytes: row.get("file_size_bytes"),
            file_sha256: row.get("file_sha256"),
            provenance: row.get("provenance"),
            metadata: row.get("metadata"),
            created_at: row.get("created_at"),
        }),
    ))
}

pub async fn list_evidence(
    State(state): State<AppState>,
    auth: AuthContext,
    Path(investigation_id): Path<Uuid>,
) -> AppResult<Json<Vec<EvidenceRecord>>> {
    let _ = verify_investigation_access(&state.db, &auth, investigation_id).await?;
    let rows = sqlx::query(
        r#"
        SELECT id, investigation_id, submitted_by, evidence_type, source_label, raw_content,
               file_name, verified_mime_type, file_size_bytes, file_sha256, provenance, metadata, created_at
        FROM evidence
        WHERE investigation_id = $1
        ORDER BY created_at ASC
        "#,
    )
    .bind(investigation_id)
    .fetch_all(&state.db)
    .await?;

    let items = rows
        .into_iter()
        .map(|row| EvidenceRecord {
            id: row.get("id"),
            investigation_id: row.get("investigation_id"),
            submitted_by: row.get("submitted_by"),
            evidence_type: row.get("evidence_type"),
            source_label: row.get("source_label"),
            raw_content: row.get("raw_content"),
            file_name: row.get("file_name"),
            verified_mime_type: row.get("verified_mime_type"),
            file_size_bytes: row.get("file_size_bytes"),
            file_sha256: row.get("file_sha256"),
            provenance: row.get("provenance"),
            metadata: row.get("metadata"),
            created_at: row.get("created_at"),
        })
        .collect();

    Ok(Json(items))
}

pub async fn delete_evidence(
    State(state): State<AppState>,
    auth: AuthContext,
    Path(evidence_id): Path<Uuid>,
) -> AppResult<Json<serde_json::Value>> {
    let row = sqlx::query("SELECT investigation_id FROM evidence WHERE id = $1")
        .bind(evidence_id)
        .fetch_optional(&state.db)
        .await?
        .ok_or_else(|| AppError::NotFound("Evidence item not found".to_string()))?;

    let inv_id: Uuid = row.get("investigation_id");
    let _ = verify_investigation_access(&state.db, &auth, inv_id).await?;

    sqlx::query("DELETE FROM evidence WHERE id = $1")
        .bind(evidence_id)
        .execute(&state.db)
        .await?;

    Ok(Json(json!({ "deleted": true, "id": evidence_id })))
}

pub async fn get_investigation_graph(
    State(state): State<AppState>,
    auth: AuthContext,
    Path(investigation_id): Path<Uuid>,
) -> AppResult<Json<crate::correlation::AttackChainGraph>> {
    let _ = verify_investigation_access(&state.db, &auth, investigation_id).await?;
    let graph = load_correlation_graph(&state.db, investigation_id).await?;
    Ok(Json(graph))
}

pub async fn get_investigation_timeline(
    State(state): State<AppState>,
    auth: AuthContext,
    Path(investigation_id): Path<Uuid>,
) -> AppResult<Json<Vec<serde_json::Value>>> {
    let _ = verify_investigation_access(&state.db, &auth, investigation_id).await?;
    let rows = sqlx::query(
        r#"
        SELECT id, event_type, title, description, provenance, occurred_at
        FROM investigation_timeline
        WHERE investigation_id = $1
        ORDER BY occurred_at ASC
        "#,
    )
    .bind(investigation_id)
    .fetch_all(&state.db)
    .await?;

    Ok(Json(
        rows.into_iter()
            .map(|r| {
                json!({
                    "id": r.get::<Uuid, _>("id"),
                    "event_type": r.get::<String, _>("event_type"),
                    "title": r.get::<String, _>("title"),
                    "description": r.get::<String, _>("description"),
                    "provenance": r.get::<String, _>("provenance"),
                    "occurred_at": r.get::<chrono::DateTime<Utc>, _>("occurred_at"),
                })
            })
            .collect(),
    ))
}

pub async fn add_note(
    State(state): State<AppState>,
    auth: AuthContext,
    Path(investigation_id): Path<Uuid>,
    Json(payload): Json<AddNoteRequest>,
) -> AppResult<impl IntoResponse> {
    payload
        .validate()
        .map_err(|e| AppError::Validation(e.to_string()))?;
    let _ = verify_investigation_access(&state.db, &auth, investigation_id).await?;

    let row = sqlx::query(
        "INSERT INTO investigation_notes (investigation_id, author_id, content) VALUES ($1, $2, $3) RETURNING id, content, created_at",
    )
    .bind(investigation_id)
    .bind(auth.user.id)
    .bind(payload.content.trim())
    .fetch_one(&state.db)
    .await?;

    Ok((
        StatusCode::CREATED,
        Json(json!({
            "id": row.get::<Uuid, _>("id"),
            "content": row.get::<String, _>("content"),
            "created_at": row.get::<chrono::DateTime<Utc>, _>("created_at"),
        })),
    ))
}

#[derive(Deserialize)]
pub struct GenerateReportRequest {
    pub format: Option<String>,
}

pub async fn generate_report(
    State(state): State<AppState>,
    auth: AuthContext,
    Path(investigation_id): Path<Uuid>,
    Json(payload): Json<GenerateReportRequest>,
) -> AppResult<impl IntoResponse> {
    let _ = verify_investigation_access(&state.db, &auth, investigation_id).await?;
    let format = payload
        .format
        .as_deref()
        .map(|f| if f.eq_ignore_ascii_case("pdf") { "pdf" } else { "json" })
        .unwrap_or("json");

    let report_json = build_investigation_json_report(&state.db, investigation_id).await?;
    let pdf_bytes = if format == "pdf" {
        Some(render_pdf_report(&report_json)?)
    } else {
        None
    };

    let report_id: Uuid = sqlx::query_scalar(
        "INSERT INTO investigation_reports (investigation_id, generated_by, format, report_json, pdf_bytes) VALUES ($1, $2, $3, $4, $5) RETURNING id",
    )
    .bind(investigation_id)
    .bind(auth.user.id)
    .bind(format)
    .bind(&report_json)
    .bind(pdf_bytes)
    .fetch_one(&state.db)
    .await?;

    Ok((
        StatusCode::CREATED,
        Json(json!({
            "report_id": report_id,
            "investigation_id": investigation_id,
            "format": format,
            "download_url": format!("/api/v1/reports/{report_id}"),
        })),
    ))
}

pub async fn get_report(
    State(state): State<AppState>,
    auth: AuthContext,
    Path(report_id): Path<Uuid>,
) -> AppResult<impl IntoResponse> {
    let row = sqlx::query(
        "SELECT investigation_id, format, report_json, pdf_bytes, created_at FROM investigation_reports WHERE id = $1",
    )
    .bind(report_id)
    .fetch_optional(&state.db)
    .await?
    .ok_or_else(|| AppError::NotFound("Report not found".to_string()))?;

    let inv_id: Uuid = row.get("investigation_id");
    let _ = verify_investigation_access(&state.db, &auth, inv_id).await?;

    let format: String = row.get("format");
    if format == "pdf" {
        let bytes: Option<Vec<u8>> = row.get("pdf_bytes");
        let pdf = bytes.ok_or_else(|| AppError::Internal("Missing PDF payload".to_string()))?;
        return Ok((
            StatusCode::OK,
            [
                (header::CONTENT_TYPE, "application/pdf".to_string()),
                (
                    header::CONTENT_DISPOSITION,
                    format!("attachment; filename=\"trustgap-report-{report_id}.pdf\""),
                ),
            ],
            pdf,
        )
            .into_response());
    }

    let json_val: Option<serde_json::Value> = row.get("report_json");
    Ok(Json(json_val.unwrap_or_else(|| json!({}))).into_response())
}

pub async fn get_overview(
    State(state): State<AppState>,
    auth: AuthContext,
) -> AppResult<Json<serde_json::Value>> {
    let all_access = auth.user.role.can_access_all_investigations();

    let counts = if all_access {
        sqlx::query(
            r#"
            SELECT
                COUNT(*)::bigint AS total_investigations,
                COUNT(*) FILTER (WHERE overall_risk_level IN ('high', 'critical'))::bigint AS high_risk_count,
                COUNT(*) FILTER (WHERE status IN ('new', 'processing'))::bigint AS pending_count
            FROM investigations
            "#,
        )
        .fetch_one(&state.db)
        .await?
    } else {
        sqlx::query(
            r#"
            SELECT
                COUNT(*)::bigint AS total_investigations,
                COUNT(*) FILTER (WHERE overall_risk_level IN ('high', 'critical'))::bigint AS high_risk_count,
                COUNT(*) FILTER (WHERE status IN ('new', 'processing'))::bigint AS pending_count
            FROM investigations
            WHERE owner_id = $1
            "#,
        )
        .bind(auth.user.id)
        .fetch_one(&state.db)
        .await?
    };

    let recent_cases = if all_access {
        sqlx::query(
            r#"
            SELECT id, owner_id, title, description, status, overall_risk_level,
                   overall_risk_score, confidence_level, risk_summary, tags, created_at, updated_at
            FROM investigations
            ORDER BY updated_at DESC
            LIMIT 6
            "#,
        )
        .fetch_all(&state.db)
        .await?
    } else {
        sqlx::query(
            r#"
            SELECT id, owner_id, title, description, status, overall_risk_level,
                   overall_risk_score, confidence_level, risk_summary, tags, created_at, updated_at
            FROM investigations
            WHERE owner_id = $1
            ORDER BY updated_at DESC
            LIMIT 6
            "#,
        )
        .bind(auth.user.id)
        .fetch_all(&state.db)
        .await?
    };

    let recent_indicators = if all_access {
        sqlx::query(
            r#"
            SELECT id, investigation_id, indicator_type, normalized_value, source, confidence, severity, is_verified, first_seen
            FROM extracted_indicators
            ORDER BY first_seen DESC
            LIMIT 8
            "#,
        )
        .fetch_all(&state.db)
        .await?
    } else {
        sqlx::query(
            r#"
            SELECT ei.id, ei.investigation_id, ei.indicator_type, ei.normalized_value, ei.source, ei.confidence, ei.severity, ei.is_verified, ei.first_seen
            FROM extracted_indicators ei
            INNER JOIN investigations inv ON inv.id = ei.investigation_id
            WHERE inv.owner_id = $1
            ORDER BY ei.first_seen DESC
            LIMIT 8
            "#,
        )
        .bind(auth.user.id)
        .fetch_all(&state.db)
        .await?
    };

    let recent_activity = if all_access {
        sqlx::query(
            r#"
            SELECT id, investigation_id, event_type, title, description, provenance, occurred_at
            FROM investigation_timeline
            ORDER BY occurred_at DESC
            LIMIT 8
            "#,
        )
        .fetch_all(&state.db)
        .await?
    } else {
        sqlx::query(
            r#"
            SELECT tl.id, tl.investigation_id, tl.event_type, tl.title, tl.description, tl.provenance, tl.occurred_at
            FROM investigation_timeline tl
            INNER JOIN investigations inv ON inv.id = tl.investigation_id
            WHERE inv.owner_id = $1
            ORDER BY tl.occurred_at DESC
            LIMIT 8
            "#,
        )
        .bind(auth.user.id)
        .fetch_all(&state.db)
        .await?
    };

    Ok(Json(json!({
        "metrics": {
            "total_investigations": counts.get::<i64, _>("total_investigations"),
            "high_risk_findings": counts.get::<i64, _>("high_risk_count"),
            "pending_analysis": counts.get::<i64, _>("pending_count"),
        },
        "recent_investigations": recent_cases.into_iter().map(|row| InvestigationSummary {
            id: row.get("id"),
            owner_id: row.get("owner_id"),
            title: row.get("title"),
            description: row.get("description"),
            status: row.get("status"),
            overall_risk_level: row.get("overall_risk_level"),
            overall_risk_score: row.get("overall_risk_score"),
            confidence_level: row.get("confidence_level"),
            risk_summary: row.get("risk_summary"),
            tags: row.get("tags"),
            created_at: row.get("created_at"),
            updated_at: row.get("updated_at"),
        }).collect::<Vec<_>>(),
        "recent_indicators": recent_indicators.into_iter().map(|r| json!({
            "id": r.get::<Uuid, _>("id"),
            "investigation_id": r.get::<Uuid, _>("investigation_id"),
            "indicator_type": r.get::<String, _>("indicator_type"),
            "normalized_value": r.get::<String, _>("normalized_value"),
            "source": r.get::<String, _>("source"),
            "confidence": r.get::<f64, _>("confidence"),
            "severity": r.get::<String, _>("severity"),
            "is_verified": r.get::<bool, _>("is_verified"),
            "first_seen": r.get::<chrono::DateTime<Utc>, _>("first_seen"),
        })).collect::<Vec<_>>(),
        "recent_activity": recent_activity.into_iter().map(|r| json!({
            "id": r.get::<Uuid, _>("id"),
            "investigation_id": r.get::<Uuid, _>("investigation_id"),
            "event_type": r.get::<String, _>("event_type"),
            "title": r.get::<String, _>("title"),
            "description": r.get::<String, _>("description"),
            "provenance": r.get::<String, _>("provenance"),
            "occurred_at": r.get::<chrono::DateTime<Utc>, _>("occurred_at"),
        })).collect::<Vec<_>>(),
    })))
}

pub async fn list_all_evidence(
    State(state): State<AppState>,
    auth: AuthContext,
) -> AppResult<Json<serde_json::Value>> {
    let rows = if auth.user.role.can_access_all_investigations() {
        sqlx::query(
            r#"
            SELECT e.id, e.investigation_id, inv.title AS investigation_title,
                   e.submitted_by, e.evidence_type, e.source_label, e.raw_content,
                   e.file_name, e.verified_mime_type, e.file_size_bytes, e.file_sha256,
                   e.provenance, e.metadata, e.created_at
            FROM evidence e
            INNER JOIN investigations inv ON inv.id = e.investigation_id
            ORDER BY e.created_at DESC
            LIMIT 100
            "#,
        )
        .fetch_all(&state.db)
        .await?
    } else {
        sqlx::query(
            r#"
            SELECT e.id, e.investigation_id, inv.title AS investigation_title,
                   e.submitted_by, e.evidence_type, e.source_label, e.raw_content,
                   e.file_name, e.verified_mime_type, e.file_size_bytes, e.file_sha256,
                   e.provenance, e.metadata, e.created_at
            FROM evidence e
            INNER JOIN investigations inv ON inv.id = e.investigation_id
            WHERE inv.owner_id = $1
            ORDER BY e.created_at DESC
            LIMIT 100
            "#,
        )
        .bind(auth.user.id)
        .fetch_all(&state.db)
        .await?
    };

    Ok(Json(json!({
        "items": rows.into_iter().map(|row| json!({
            "id": row.get::<Uuid, _>("id"),
            "investigation_id": row.get::<Uuid, _>("investigation_id"),
            "investigation_title": row.get::<String, _>("investigation_title"),
            "submitted_by": row.get::<Uuid, _>("submitted_by"),
            "evidence_type": row.get::<String, _>("evidence_type"),
            "source_label": row.get::<String, _>("source_label"),
            "raw_content": row.get::<Option<String>, _>("raw_content"),
            "file_name": row.get::<Option<String>, _>("file_name"),
            "verified_mime_type": row.get::<Option<String>, _>("verified_mime_type"),
            "file_size_bytes": row.get::<Option<i64>, _>("file_size_bytes"),
            "file_sha256": row.get::<Option<String>, _>("file_sha256"),
            "provenance": row.get::<String, _>("provenance"),
            "metadata": row.get::<serde_json::Value, _>("metadata"),
            "created_at": row.get::<chrono::DateTime<Utc>, _>("created_at"),
        })).collect::<Vec<_>>()
    })))
}

pub async fn list_reports(
    State(state): State<AppState>,
    auth: AuthContext,
) -> AppResult<Json<serde_json::Value>> {
    let rows = if auth.user.role.can_access_all_investigations() {
        sqlx::query(
            r#"
            SELECT r.id, r.investigation_id, inv.title AS investigation_title,
                   inv.overall_risk_level, inv.status AS investigation_status,
                   r.format, r.created_at
            FROM investigation_reports r
            INNER JOIN investigations inv ON inv.id = r.investigation_id
            ORDER BY r.created_at DESC
            LIMIT 100
            "#,
        )
        .fetch_all(&state.db)
        .await?
    } else {
        sqlx::query(
            r#"
            SELECT r.id, r.investigation_id, inv.title AS investigation_title,
                   inv.overall_risk_level, inv.status AS investigation_status,
                   r.format, r.created_at
            FROM investigation_reports r
            INNER JOIN investigations inv ON inv.id = r.investigation_id
            WHERE inv.owner_id = $1
            ORDER BY r.created_at DESC
            LIMIT 100
            "#,
        )
        .bind(auth.user.id)
        .fetch_all(&state.db)
        .await?
    };

    Ok(Json(json!({
        "items": rows.into_iter().map(|row| {
            let id: Uuid = row.get("id");
            json!({
                "id": id,
                "investigation_id": row.get::<Uuid, _>("investigation_id"),
                "investigation_title": row.get::<String, _>("investigation_title"),
                "risk_level": row.get::<String, _>("overall_risk_level"),
                "status": row.get::<String, _>("investigation_status"),
                "format": row.get::<String, _>("format"),
                "download_url": format!("/api/v1/reports/{id}"),
                "created_at": row.get::<chrono::DateTime<Utc>, _>("created_at"),
            })
        }).collect::<Vec<_>>()
    })))
}
