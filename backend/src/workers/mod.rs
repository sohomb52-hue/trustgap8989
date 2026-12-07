use crate::analysis::document_qr_engine::{decode_qr_from_image_bytes, extract_document_or_screenshot};
use crate::analysis::message_engine::analyze_message_content;
use crate::analysis::url_engine::analyze_url_target;
use crate::config::AppConfig;
use crate::correlation::rebuild_correlation_graph;
use crate::intelligence::upsert_threat_intel;
use crate::models::{IndicatorFinding, ProviderAvailability};
use crate::services::risk_engine::{evaluate_investigation_risk, RiskInputs};
use serde_json::json;
use sqlx::{PgPool, Row};
use uuid::Uuid;

pub fn spawn_url_job(
    pool: PgPool,
    config: AppConfig,
    http_client: reqwest::Client,
    job_id: Uuid,
    investigation_id: Uuid,
    evidence_id: Uuid,
    raw_url: String,
) {
    tokio::spawn(async move {
        let _ = mark_job_running(&pool, job_id, "validating_and_resolving").await;
        match analyze_url_target(&pool, &config, &http_client, &raw_url).await {
            Ok(out) => {
                let _ = update_job_stage(&pool, job_id, 65, "persisting_indicators").await;
                let _ = persist_findings(&pool, investigation_id, evidence_id, &out.findings).await;

                let has_threat_match = out.provider_checks.iter().any(|p| {
                    matches!(p.verdict.as_deref(), Some("threat_match") | Some("malicious"))
                });
                let risk_label = if has_threat_match {
                    "critical"
                } else if !out.structural_signals.is_empty() {
                    "high"
                } else {
                    "low"
                };

                let result_id = persist_analysis_result(
                    &pool,
                    job_id,
                    investigation_id,
                    Some(evidence_id),
                    "url",
                    &format!("URL analysis completed for {} ({} structural signals).", out.normalized_url, out.structural_signals.len()),
                    risk_label,
                    0.82,
                    json!(out.structural_signals),
                    json!({ "redirect_chain": out.redirect_chain, "provider_checks": out.provider_checks }),
                    json!(["Do not interact with suspicious links or enter credentials."]),
                    json!(out.limitations),
                )
                .await
                .ok();

                for check in &out.provider_checks {
                    crate::intelligence::persist_provider_result(
                        &pool,
                        result_id,
                        "url",
                        &out.normalized_url,
                        check,
                        6,
                    )
                    .await;
                }

                let _ = finalize_investigation_pipeline(&pool, investigation_id, job_id).await;
            }
            Err(err) => {
                let _ = mark_job_failed(&pool, job_id, &err.to_string()).await;
            }
        }
    });
}

pub fn spawn_message_job(
    pool: PgPool,
    config: AppConfig,
    http_client: reqwest::Client,
    job_id: Uuid,
    investigation_id: Uuid,
    evidence_id: Uuid,
    content: String,
    headers: Option<String>,
) {
    tokio::spawn(async move {
        let _ = mark_job_running(&pool, job_id, "evaluating_rules_and_semantics").await;
        let out = analyze_message_content(&config, &http_client, &content, headers.as_deref()).await;
        let _ = update_job_stage(&pool, job_id, 65, "persisting_indicators").await;
        let _ = persist_findings(&pool, investigation_id, evidence_id, &out.findings).await;

        let has_crit = out.signals.iter().any(|s| s.severity == "critical");
        let risk_label = if has_crit {
            "critical"
        } else if !out.signals.is_empty() || !out.header_anomalies.is_empty() {
            "high"
        } else {
            "low"
        };

        let _ = persist_analysis_result(
            &pool,
            job_id,
            investigation_id,
            Some(evidence_id),
            "message",
            &format!("Message analysis detected {} rule signal(s) and {} header anomaly(s).", out.signals.len(), out.header_anomalies.len()),
            risk_label,
            0.84,
            json!(out.signals),
            json!({ "header_anomalies": out.header_anomalies, "semantic_assessment": out.semantic_assessment }),
            json!(out.recommended_actions),
            json!(out.limitations),
        )
        .await;

        let _ = finalize_investigation_pipeline(&pool, investigation_id, job_id).await;
    });
}

pub fn spawn_file_job(
    pool: PgPool,
    config: AppConfig,
    http_client: reqwest::Client,
    job_id: Uuid,
    investigation_id: Uuid,
    evidence_id: Uuid,
    verified_mime: String,
    bytes: Vec<u8>,
) {
    tokio::spawn(async move {
        let _ = mark_job_running(&pool, job_id, "extracting_document_and_ocr").await;
        let doc_out = extract_document_or_screenshot(&config, &verified_mime, &bytes).await;
        let _ = persist_findings(&pool, investigation_id, evidence_id, &doc_out.findings).await;

        let mut limitations = doc_out.limitations;
        let mut combined_signals = json!([]);
        let mut actions = json!([]);

        if !doc_out.extracted_text.trim().is_empty() {
            let msg_out = analyze_message_content(&config, &http_client, &doc_out.extracted_text, None).await;
            let _ = persist_findings(&pool, investigation_id, evidence_id, &msg_out.findings).await;
            combined_signals = json!(msg_out.signals);
            actions = json!(msg_out.recommended_actions);
            limitations.extend(msg_out.limitations);
        }

        let _ = persist_analysis_result(
            &pool,
            job_id,
            investigation_id,
            Some(evidence_id),
            "file",
            &format!("File analysis ({verified_mime}) extracted {} chars and {} QR payload(s).", doc_out.extracted_text.len(), doc_out.qr_payloads.len()),
            if doc_out.qr_payloads.is_empty() { "moderate" } else { "high" },
            0.78,
            combined_signals,
            json!({ "qr_payloads": doc_out.qr_payloads }),
            actions,
            json!(limitations),
        )
        .await;

        let _ = finalize_investigation_pipeline(&pool, investigation_id, job_id).await;
    });
}

pub fn spawn_qr_job(
    pool: PgPool,
    config: AppConfig,
    http_client: reqwest::Client,
    job_id: Uuid,
    investigation_id: Uuid,
    evidence_id: Uuid,
    bytes: Vec<u8>,
) {
    tokio::spawn(async move {
        let _ = mark_job_running(&pool, job_id, "decoding_qr_matrix").await;
        let qr = decode_qr_from_image_bytes(&bytes);
        let _ = persist_findings(&pool, investigation_id, evidence_id, &qr.findings).await;

        let mut url_reports = Vec::new();
        let mut limitations = qr.limitations;
        for u in &qr.extracted_urls {
            match analyze_url_target(&pool, &config, &http_client, u).await {
                Ok(uout) => {
                    let _ = persist_findings(&pool, investigation_id, evidence_id, &uout.findings).await;
                    limitations.extend(uout.limitations.clone());
                    url_reports.push(uout);
                }
                Err(e) => limitations.push(format!("QR URL '{u}' blocked or unreachable: {e}")),
            }
        }

        let risk_label = if !qr.payment_uris.is_empty() { "high" } else if !qr.extracted_urls.is_empty() { "moderate" } else { "low" };

        let _ = persist_analysis_result(
            &pool,
            job_id,
            investigation_id,
            Some(evidence_id),
            "qr",
            &format!("QR decoding extracted {} payload(s), {} payment URI(s), {} URL(s).", qr.decoded_payloads.len(), qr.payment_uris.len(), qr.extracted_urls.len()),
            risk_label,
            0.85,
            json!(qr.decoded_payloads),
            json!({ "payment_uris": qr.payment_uris, "url_inspections": url_reports }),
            json!(["Never authorize QR-initiated payments from unsolicited messages."]),
            json!(limitations),
        )
        .await;

        let _ = finalize_investigation_pipeline(&pool, investigation_id, job_id).await;
    });
}

async fn mark_job_running(pool: &PgPool, job_id: Uuid, stage: &str) -> Result<(), sqlx::Error> {
    sqlx::query("UPDATE analysis_jobs SET status = 'running', progress_percent = 20, current_stage = $2, started_at = NOW() WHERE id = $1")
        .bind(job_id)
        .bind(stage)
        .execute(pool)
        .await?;
    Ok(())
}

async fn update_job_stage(pool: &PgPool, job_id: Uuid, pct: i32, stage: &str) -> Result<(), sqlx::Error> {
    sqlx::query("UPDATE analysis_jobs SET progress_percent = $2, current_stage = $3 WHERE id = $1")
        .bind(job_id)
        .bind(pct)
        .bind(stage)
        .execute(pool)
        .await?;
    Ok(())
}

async fn mark_job_failed(pool: &PgPool, job_id: Uuid, err_msg: &str) -> Result<(), sqlx::Error> {
    sqlx::query("UPDATE analysis_jobs SET status = 'failed', current_stage = 'failed', error_message = $2, completed_at = NOW() WHERE id = $1")
        .bind(job_id)
        .bind(err_msg)
        .execute(pool)
        .await?;
    Ok(())
}

async fn persist_findings(
    pool: &PgPool,
    investigation_id: Uuid,
    evidence_id: Uuid,
    findings: &[IndicatorFinding],
) -> Result<(), sqlx::Error> {
    for f in findings {
        let ti_id = upsert_threat_intel(
            pool,
            f.indicator_type,
            &f.normalized_value,
            f.confidence,
            &f.severity,
            json!({ "source": f.source, "investigation_id": investigation_id }),
        )
        .await?;

        sqlx::query(
            r#"
            INSERT INTO extracted_indicators (
                investigation_id, evidence_id, threat_intel_id, indicator_type,
                raw_value, normalized_value, source, confidence, severity, is_verified, metadata
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
            "#,
        )
        .bind(investigation_id)
        .bind(evidence_id)
        .bind(ti_id)
        .bind(f.indicator_type.as_str())
        .bind(&f.raw_value)
        .bind(&f.normalized_value)
        .bind(&f.source)
        .bind(f.confidence)
        .bind(&f.severity)
        .bind(f.is_verified)
        .bind(&f.metadata)
        .execute(pool)
        .await?;
    }
    Ok(())
}

#[allow(clippy::too_many_arguments)]
async fn persist_analysis_result(
    pool: &PgPool,
    job_id: Uuid,
    investigation_id: Uuid,
    evidence_id: Option<Uuid>,
    analysis_type: &str,
    summary: &str,
    risk_level: &str,
    confidence: f64,
    findings: serde_json::Value,
    category_scores: serde_json::Value,
    recommended_actions: serde_json::Value,
    limitations: serde_json::Value,
) -> Result<Uuid, sqlx::Error> {
    let row = sqlx::query(
        r#"
        INSERT INTO analysis_results (
            job_id, investigation_id, evidence_id, analysis_type, summary,
            risk_level, confidence, findings, category_scores, recommended_actions, limitations
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        RETURNING id
        "#,
    )
    .bind(job_id)
    .bind(investigation_id)
    .bind(evidence_id)
    .bind(analysis_type)
    .bind(summary)
    .bind(risk_level)
    .bind(confidence)
    .bind(findings)
    .bind(category_scores)
    .bind(recommended_actions)
    .bind(limitations)
    .fetch_one(pool)
    .await?;
    Ok(row.get("id"))
}

pub async fn finalize_investigation_pipeline(
    pool: &PgPool,
    investigation_id: Uuid,
    job_id: Uuid,
) -> Result<(), Box<dyn std::error::Error + Send + Sync>> {
    let _ = update_job_stage(pool, job_id, 85, "correlating_attack_chain").await;
    let graph = rebuild_correlation_graph(pool, investigation_id).await.map_err(|e| e.to_string())?;

    let evidence_count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM evidence WHERE investigation_id = $1")
        .bind(investigation_id)
        .fetch_one(pool)
        .await?;

    let msg_signals: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM extracted_indicators WHERE investigation_id = $1 AND indicator_type = 'message_pattern'",
    )
    .bind(investigation_id)
    .fetch_one(pool)
    .await?;

    let critical_msg: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM extracted_indicators WHERE investigation_id = $1 AND indicator_type = 'message_pattern' AND severity = 'critical'",
    )
    .bind(investigation_id)
    .fetch_one(pool)
    .await?;

    let brands: i64 = sqlx::query_scalar(
        "SELECT COUNT(DISTINCT normalized_value) FROM extracted_indicators WHERE investigation_id = $1 AND indicator_type = 'brand'",
    )
    .bind(investigation_id)
    .fetch_one(pool)
    .await?;

    let payments: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM extracted_indicators WHERE investigation_id = $1 AND indicator_type = 'payment_uri'",
    )
    .bind(investigation_id)
    .fetch_one(pool)
    .await?;

    let provider_rows = sqlx::query(
        r#"
        SELECT pr.availability_status, pr.verdict
        FROM provider_results pr
        INNER JOIN analysis_results ar ON ar.id = pr.analysis_result_id
        WHERE ar.investigation_id = $1
        "#,
    )
    .bind(investigation_id)
    .fetch_all(pool)
    .await?;

    let mut live_count = 0usize;
    let mut unavail_count = 0usize;
    let mut threat_hits = 0usize;
    for pr in provider_rows {
        let av: String = pr.get("availability_status");
        let verdict: Option<String> = pr.get("verdict");
        if av == ProviderAvailability::Live.as_str() || av == ProviderAvailability::Cached.as_str() {
            live_count += 1;
        } else {
            unavail_count += 1;
        }
        if matches!(verdict.as_deref(), Some("threat_match") | Some("malicious")) {
            threat_hits += 1;
        }
    }

    let risk = evaluate_investigation_risk(
        &RiskInputs {
            evidence_count: evidence_count as usize,
            live_provider_count: live_count,
            unavailable_provider_count: unavail_count,
            threat_intel_hits: threat_hits,
            domain_age_days: None,
            has_tls_failure_or_http: false,
            has_punycode_or_ip_url: false,
            message_signal_count: msg_signals as usize,
            critical_message_signals: critical_msg as usize,
            impersonated_brands: brands as usize,
            payment_requests: payments as usize,
            correlation_edge_count: graph.edges.len(),
        },
        &graph,
    );

    let new_status = if matches!(
        risk.overall_risk_level,
        crate::models::RiskLevel::High | crate::models::RiskLevel::Critical
    ) {
        "requires_review"
    } else {
        "completed"
    };

    sqlx::query(
        r#"
        UPDATE investigations
        SET status = $2,
            overall_risk_level = $3,
            overall_risk_score = $4,
            confidence_level = $5,
            risk_summary = $6,
            updated_at = NOW()
        WHERE id = $1
        "#,
    )
    .bind(investigation_id)
    .bind(new_status)
    .bind(risk.overall_risk_level.as_str())
    .bind(risk.overall_risk_score)
    .bind(risk.confidence_level)
    .bind(serde_json::to_value(&risk)?)
    .execute(pool)
    .await?;

    sqlx::query(
        "INSERT INTO investigation_timeline (investigation_id, event_type, title, description, provenance) VALUES ($1, 'analysis_completed', 'Analysis & Correlation Updated', $2, 'system')",
    )
    .bind(investigation_id)
    .bind(&risk.explanation)
    .execute(pool)
    .await?;

    sqlx::query(
        "UPDATE analysis_jobs SET status = 'completed', progress_percent = 100, current_stage = 'completed', completed_at = NOW() WHERE id = $1",
    )
    .bind(job_id)
    .execute(pool)
    .await?;

    Ok(())
}
