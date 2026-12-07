use crate::errors::{AppError, AppResult};
use crate::middleware::{AppState, AuthContext};
use crate::models::{AnalysisJobResponse, AnalyzeMessageRequest, AnalyzeUrlRequest};
use crate::routes::investigations::verify_investigation_access;
use crate::security::{sanitize_filename, validate_http_url_syntax, verify_upload_magic_bytes};
use crate::storage::EvidenceStorage;
use crate::workers::{spawn_file_job, spawn_message_job, spawn_qr_job, spawn_url_job};
use axum::{
    extract::{Multipart, Path, State},
    http::StatusCode,
    response::IntoResponse,
    Json,
};
use serde_json::json;
use sqlx::{PgPool, Row};
use uuid::Uuid;
use validator::Validate;

async fn ensure_or_create_investigation(
    pool: &PgPool,
    auth: &AuthContext,
    maybe_id: Option<Uuid>,
    default_title: &str,
) -> AppResult<Uuid> {
    if let Some(id) = maybe_id {
        let _ = verify_investigation_access(pool, auth, id).await?;
        sqlx::query("UPDATE investigations SET status = 'processing', updated_at = NOW() WHERE id = $1")
            .bind(id)
            .execute(pool)
            .await?;
        return Ok(id);
    }

    let id: Uuid = sqlx::query_scalar(
        "INSERT INTO investigations (owner_id, title, status) VALUES ($1, $2, 'processing') RETURNING id",
    )
    .bind(auth.user.id)
    .bind(default_title)
    .fetch_one(pool)
    .await?;

    Ok(id)
}

async fn create_analysis_job(
    pool: &PgPool,
    investigation_id: Uuid,
    evidence_id: Uuid,
    user_id: Uuid,
    job_type: &str,
) -> AppResult<AnalysisJobResponse> {
    let row = sqlx::query(
        r#"
        INSERT INTO analysis_jobs (investigation_id, evidence_id, requested_by, job_type, status, progress_percent, current_stage)
        VALUES ($1, $2, $3, $4, 'queued', 0, 'queued')
        RETURNING id, investigation_id, evidence_id, job_type, status, progress_percent, current_stage, error_message, created_at, completed_at
        "#,
    )
    .bind(investigation_id)
    .bind(evidence_id)
    .bind(user_id)
    .bind(job_type)
    .fetch_one(pool)
    .await?;

    Ok(AnalysisJobResponse {
        job_id: row.get("id"),
        investigation_id: row.get("investigation_id"),
        evidence_id: row.get("evidence_id"),
        job_type: row.get("job_type"),
        status: row.get("status"),
        progress_percent: row.get("progress_percent"),
        current_stage: row.get("current_stage"),
        error_message: row.get("error_message"),
        created_at: row.get("created_at"),
        completed_at: row.get("completed_at"),
    })
}

pub async fn analyze_url(
    State(state): State<AppState>,
    auth: AuthContext,
    Json(payload): Json<AnalyzeUrlRequest>,
) -> AppResult<impl IntoResponse> {
    payload
        .validate()
        .map_err(|e| AppError::Validation(e.to_string()))?;

    // Fast synchronous SSRF syntax pre-check before queuing background job
    let parsed = validate_http_url_syntax(&payload.url)?;
    let title = format!(
        "URL Triage: {}",
        parsed.host_str().unwrap_or("target")
    );
    let inv_id = ensure_or_create_investigation(
        &state.db,
        &auth,
        payload.investigation_id,
        &title,
    )
    .await?;

    let source_label = payload
        .source_label
        .unwrap_or_else(|| parsed.host_str().unwrap_or("submitted_url").to_string());

    let evidence_id: Uuid = sqlx::query_scalar(
        "INSERT INTO evidence (investigation_id, submitted_by, evidence_type, source_label, raw_content, normalized_content, provenance) VALUES ($1, $2, 'url', $3, $4, $5, 'user_provided') RETURNING id",
    )
    .bind(inv_id)
    .bind(auth.user.id)
    .bind(source_label)
    .bind(payload.url.trim())
    .bind(parsed.as_str())
    .fetch_one(&state.db)
    .await?;

    let job = create_analysis_job(&state.db, inv_id, evidence_id, auth.user.id, "url").await?;

    spawn_url_job(
        state.db.clone(),
        state.config.clone(),
        state.http_client.clone(),
        job.job_id,
        inv_id,
        evidence_id,
        payload.url,
    );

    Ok((StatusCode::ACCEPTED, Json(job)))
}

pub async fn analyze_message(
    State(state): State<AppState>,
    auth: AuthContext,
    Json(payload): Json<AnalyzeMessageRequest>,
) -> AppResult<impl IntoResponse> {
    payload
        .validate()
        .map_err(|e| AppError::Validation(e.to_string()))?;

    let channel = payload.channel.as_deref().unwrap_or("message");
    let evidence_type = if channel == "email" { "email" } else { "message" };
    let inv_id = ensure_or_create_investigation(
        &state.db,
        &auth,
        payload.investigation_id,
        "Message & Social-Engineering Investigation",
    )
    .await?;

    let source_label = payload
        .source_label
        .unwrap_or_else(|| format!("{channel} submission"));

    let evidence_id: Uuid = sqlx::query_scalar(
        "INSERT INTO evidence (investigation_id, submitted_by, evidence_type, source_label, raw_content, provenance, metadata) VALUES ($1, $2, $3, $4, $5, 'user_provided', $6) RETURNING id",
    )
    .bind(inv_id)
    .bind(auth.user.id)
    .bind(evidence_type)
    .bind(source_label)
    .bind(&payload.content)
    .bind(json!({ "channel": channel, "has_headers": payload.headers.is_some() }))
    .fetch_one(&state.db)
    .await?;

    let job = create_analysis_job(&state.db, inv_id, evidence_id, auth.user.id, "message").await?;

    spawn_message_job(
        state.db.clone(),
        state.config.clone(),
        state.http_client.clone(),
        job.job_id,
        inv_id,
        evidence_id,
        payload.content,
        payload.headers,
    );

    Ok((StatusCode::ACCEPTED, Json(job)))
}

pub async fn analyze_file(
    State(state): State<AppState>,
    auth: AuthContext,
    multipart: Multipart,
) -> AppResult<impl IntoResponse> {
    handle_multipart_upload(state, auth, multipart, false).await
}

pub async fn analyze_qr(
    State(state): State<AppState>,
    auth: AuthContext,
    multipart: Multipart,
) -> AppResult<impl IntoResponse> {
    handle_multipart_upload(state, auth, multipart, true).await
}

async fn handle_multipart_upload(
    state: AppState,
    auth: AuthContext,
    mut multipart: Multipart,
    qr_only: bool,
) -> AppResult<impl IntoResponse> {
    let mut investigation_id: Option<Uuid> = None;
    let mut source_label: Option<String> = None;
    let mut file_name = String::from("artifact");
    let mut declared_mime: Option<String> = None;
    let mut file_bytes: Option<Vec<u8>> = None;

    while let Some(field) = multipart
        .next_field()
        .await
        .map_err(|e| AppError::BadRequest(format!("Multipart read error: {e}")))?
    {
        let name = field.name().unwrap_or("").to_string();
        if name == "investigation_id" {
            if let Ok(text) = field.text().await {
                if !text.trim().is_empty() {
                    investigation_id = Some(
                        Uuid::parse_str(text.trim())
                            .map_err(|_| AppError::Validation("Invalid investigation_id UUID".to_string()))?,
                    );
                }
            }
        } else if name == "source_label" {
            source_label = field.text().await.ok();
        } else if name == "file" {
            if let Some(fname) = field.file_name() {
                file_name = sanitize_filename(fname);
            }
            declared_mime = field.content_type().map(|m| m.to_string());
            let bytes = field
                .bytes()
                .await
                .map_err(|e| AppError::BadRequest(format!("Failed reading uploaded bytes: {e}")))?;
            if bytes.len() > state.config.max_upload_bytes {
                return Err(AppError::PayloadTooLarge(format!(
                    "File exceeds maximum allowed size of {} bytes",
                    state.config.max_upload_bytes
                )));
            }
            file_bytes = Some(bytes.to_vec());
        }
    }

    let bytes = file_bytes
        .ok_or_else(|| AppError::Validation("Multipart 'file' field is required".to_string()))?;

    let verified_mime =
        verify_upload_magic_bytes(&file_name, declared_mime.as_deref(), &bytes)?;

    if qr_only && !verified_mime.starts_with("image/") {
        return Err(AppError::Validation(
            "QR code analysis requires a verified PNG, JPEG, or WEBP image".to_string(),
        ));
    }

    let storage = EvidenceStorage::init(&state.config.storage_dir).await?;
    let (storage_key, sha256) = storage.store_bytes(&bytes).await?;

    let inv_id = ensure_or_create_investigation(
        &state.db,
        &auth,
        investigation_id,
        if qr_only {
            "QR Code Investigation"
        } else {
            "Document & Screenshot Investigation"
        },
    )
    .await?;

    let ev_type = if qr_only {
        "qr_code"
    } else if verified_mime.starts_with("image/") {
        "screenshot"
    } else {
        "document"
    };

    let evidence_id: Uuid = sqlx::query_scalar(
        r#"
        INSERT INTO evidence (
            investigation_id, submitted_by, evidence_type, source_label,
            file_name, declared_mime_type, verified_mime_type, file_size_bytes,
            file_sha256, storage_key, provenance
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'user_provided')
        RETURNING id
        "#,
    )
    .bind(inv_id)
    .bind(auth.user.id)
    .bind(ev_type)
    .bind(source_label.unwrap_or_else(|| file_name.clone()))
    .bind(&file_name)
    .bind(declared_mime)
    .bind(&verified_mime)
    .bind(bytes.len() as i64)
    .bind(&sha256)
    .bind(&storage_key)
    .fetch_one(&state.db)
    .await?;

    let job_type = if qr_only { "qr" } else { "file" };
    let job = create_analysis_job(&state.db, inv_id, evidence_id, auth.user.id, job_type).await?;

    if qr_only {
        spawn_qr_job(
            state.db.clone(),
            state.config.clone(),
            state.http_client.clone(),
            job.job_id,
            inv_id,
            evidence_id,
            bytes,
        );
    } else {
        spawn_file_job(
            state.db.clone(),
            state.config.clone(),
            state.http_client.clone(),
            job.job_id,
            inv_id,
            evidence_id,
            verified_mime,
            bytes,
        );
    }

    Ok((StatusCode::ACCEPTED, Json(job)))
}

pub async fn get_analysis_job_status(
    State(state): State<AppState>,
    auth: AuthContext,
    Path(job_id): Path<Uuid>,
) -> AppResult<Json<AnalysisJobResponse>> {
    let row = sqlx::query(
        r#"
        SELECT id, investigation_id, evidence_id, job_type, status, progress_percent,
               current_stage, error_message, created_at, completed_at
        FROM analysis_jobs
        WHERE id = $1
        "#,
    )
    .bind(job_id)
    .fetch_optional(&state.db)
    .await?
    .ok_or_else(|| AppError::NotFound("Analysis job not found".to_string()))?;

    let inv_id: Uuid = row.get("investigation_id");
    let _ = verify_investigation_access(&state.db, &auth, inv_id).await?;

    Ok(Json(AnalysisJobResponse {
        job_id: row.get("id"),
        investigation_id: inv_id,
        evidence_id: row.get("evidence_id"),
        job_type: row.get("job_type"),
        status: row.get("status"),
        progress_percent: row.get("progress_percent"),
        current_stage: row.get("current_stage"),
        error_message: row.get("error_message"),
        created_at: row.get("created_at"),
        completed_at: row.get("completed_at"),
    }))
}

pub async fn get_analysis_result(
    State(state): State<AppState>,
    auth: AuthContext,
    Path(job_or_result_id): Path<Uuid>,
) -> AppResult<Json<serde_json::Value>> {
    let row = sqlx::query(
        r#"
        SELECT id, job_id, investigation_id, evidence_id, analysis_type, summary,
               risk_level, confidence, findings, category_scores, recommended_actions, limitations, created_at
        FROM analysis_results
        WHERE id = $1 OR job_id = $1
        LIMIT 1
        "#,
    )
    .bind(job_or_result_id)
    .fetch_optional(&state.db)
    .await?
    .ok_or_else(|| AppError::NotFound("Analysis result not yet available".to_string()))?;

    let inv_id: Uuid = row.get("investigation_id");
    let _ = verify_investigation_access(&state.db, &auth, inv_id).await?;

    let result_id: Uuid = row.get("id");
    let providers = sqlx::query(
        r#"
        SELECT provider_name, availability_status, verdict, raw_summary, retrieved_at
        FROM provider_results
        WHERE analysis_result_id = $1
        "#,
    )
    .bind(result_id)
    .fetch_all(&state.db)
    .await?;

    Ok(Json(json!({
        "id": result_id,
        "job_id": row.get::<Uuid, _>("job_id"),
        "investigation_id": inv_id,
        "evidence_id": row.get::<Option<Uuid>, _>("evidence_id"),
        "analysis_type": row.get::<String, _>("analysis_type"),
        "summary": row.get::<String, _>("summary"),
        "risk_level": row.get::<String, _>("risk_level"),
        "confidence": row.get::<f64, _>("confidence"),
        "findings": row.get::<serde_json::Value, _>("findings"),
        "details": row.get::<serde_json::Value, _>("category_scores"),
        "recommended_actions": row.get::<serde_json::Value, _>("recommended_actions"),
        "limitations": row.get::<serde_json::Value, _>("limitations"),
        "providers": providers.into_iter().map(|p| json!({
            "provider_name": p.get::<String, _>("provider_name"),
            "availability": p.get::<String, _>("availability_status"),
            "verdict": p.get::<Option<String>, _>("verdict"),
            "summary": p.get::<serde_json::Value, _>("raw_summary"),
            "retrieved_at": p.get::<chrono::DateTime<chrono::Utc>, _>("retrieved_at"),
        })).collect::<Vec<_>>(),
        "created_at": row.get::<chrono::DateTime<chrono::Utc>, _>("created_at"),
    })))
}
