use crate::correlation::load_correlation_graph;
use crate::errors::{AppError, AppResult};
use chrono::Utc;
use printpdf::{BuiltinFont, Mm, PdfDocument};
use serde_json::json;
use sqlx::{PgPool, Row};
use std::io::BufWriter;
use uuid::Uuid;

pub async fn build_investigation_json_report(
    pool: &PgPool,
    investigation_id: Uuid,
) -> AppResult<serde_json::Value> {
    let inv = sqlx::query(
        r#"
        SELECT id, title, description, status, overall_risk_level, overall_risk_score,
               confidence_level, risk_summary, tags, created_at, updated_at
        FROM investigations
        WHERE id = $1
        "#,
    )
    .bind(investigation_id)
    .fetch_optional(pool)
    .await?
    .ok_or_else(|| AppError::NotFound("Investigation not found".to_string()))?;

    let evidence = sqlx::query(
        r#"
        SELECT id, evidence_type, source_label, file_name, verified_mime_type, file_sha256, provenance, created_at
        FROM evidence
        WHERE investigation_id = $1
        ORDER BY created_at ASC
        "#,
    )
    .bind(investigation_id)
    .fetch_all(pool)
    .await?;

    let indicators = sqlx::query(
        r#"
        SELECT id, indicator_type, raw_value, normalized_value, source, confidence, severity, is_verified, first_seen
        FROM extracted_indicators
        WHERE investigation_id = $1
        ORDER BY first_seen ASC
        "#,
    )
    .bind(investigation_id)
    .fetch_all(pool)
    .await?;

    let provider_sources = sqlx::query(
        r#"
        SELECT pr.provider_name, pr.availability_status, pr.verdict, pr.retrieved_at, pr.normalized_value
        FROM provider_results pr
        INNER JOIN analysis_results ar ON ar.id = pr.analysis_result_id
        WHERE ar.investigation_id = $1
        ORDER BY pr.retrieved_at DESC
        "#,
    )
    .bind(investigation_id)
    .fetch_all(pool)
    .await?;

    let timeline = sqlx::query(
        r#"
        SELECT event_type, title, description, provenance, occurred_at
        FROM investigation_timeline
        WHERE investigation_id = $1
        ORDER BY occurred_at ASC
        "#,
    )
    .bind(investigation_id)
    .fetch_all(pool)
    .await?;

    let analysis_rows = sqlx::query(
        r#"
        SELECT recommended_actions, limitations
        FROM analysis_results
        WHERE investigation_id = $1
        "#,
    )
    .bind(investigation_id)
    .fetch_all(pool)
    .await?;

    let mut recommended_actions = Vec::new();
    let mut limitations = Vec::new();
    for ar in analysis_rows {
        if let Some(arr) = ar.get::<serde_json::Value, _>("recommended_actions").as_array() {
            for item in arr {
                if let Some(s) = item.as_str() {
                    if !recommended_actions.contains(&s.to_string()) {
                        recommended_actions.push(s.to_string());
                    }
                }
            }
        }
        if let Some(arr) = ar.get::<serde_json::Value, _>("limitations").as_array() {
            for item in arr {
                if let Some(s) = item.as_str() {
                    if !limitations.contains(&s.to_string()) {
                        limitations.push(s.to_string());
                    }
                }
            }
        }
    }

    let graph = load_correlation_graph(pool, investigation_id).await?;

    Ok(json!({
        "generated_at": Utc::now(),
        "investigation_summary": {
            "id": inv.get::<Uuid, _>("id"),
            "title": inv.get::<String, _>("title"),
            "description": inv.get::<String, _>("description"),
            "status": inv.get::<String, _>("status"),
            "tags": inv.get::<Vec<String>, _>("tags"),
            "created_at": inv.get::<chrono::DateTime<Utc>, _>("created_at"),
            "updated_at": inv.get::<chrono::DateTime<Utc>, _>("updated_at"),
        },
        "submitted_evidence": evidence.into_iter().map(|r| json!({
            "id": r.get::<Uuid, _>("id"),
            "evidence_type": r.get::<String, _>("evidence_type"),
            "source_label": r.get::<String, _>("source_label"),
            "file_name": r.get::<Option<String>, _>("file_name"),
            "verified_mime_type": r.get::<Option<String>, _>("verified_mime_type"),
            "file_sha256": r.get::<Option<String>, _>("file_sha256"),
            "provenance": r.get::<String, _>("provenance"),
            "created_at": r.get::<chrono::DateTime<Utc>, _>("created_at"),
        })).collect::<Vec<_>>(),
        "detected_indicators": indicators.into_iter().map(|r| json!({
            "id": r.get::<Uuid, _>("id"),
            "indicator_type": r.get::<String, _>("indicator_type"),
            "normalized_value": r.get::<String, _>("normalized_value"),
            "source": r.get::<String, _>("source"),
            "confidence": r.get::<f64, _>("confidence"),
            "severity": r.get::<String, _>("severity"),
            "provenance": if r.get::<bool, _>("is_verified") { "verified" } else { "inferred" },
        })).collect::<Vec<_>>(),
        "threat_intelligence_sources": provider_sources.into_iter().map(|r| json!({
            "provider_name": r.get::<String, _>("provider_name"),
            "availability": r.get::<String, _>("availability_status"),
            "verdict": r.get::<Option<String>, _>("verdict"),
            "indicator": r.get::<String, _>("normalized_value"),
            "retrieved_at": r.get::<chrono::DateTime<Utc>, _>("retrieved_at"),
        })).collect::<Vec<_>>(),
        "attack_chain_graph": graph,
        "risk_assessment": inv.get::<serde_json::Value, _>("risk_summary"),
        "confidence_level": inv.get::<f64, _>("confidence_level"),
        "recommended_actions": recommended_actions,
        "investigation_timeline": timeline.into_iter().map(|r| json!({
            "event_type": r.get::<String, _>("event_type"),
            "title": r.get::<String, _>("title"),
            "description": r.get::<String, _>("description"),
            "provenance": r.get::<String, _>("provenance"),
            "occurred_at": r.get::<chrono::DateTime<Utc>, _>("occurred_at"),
        })).collect::<Vec<_>>(),
        "limitations_and_unavailable_checks": limitations,
    }))
}

pub fn render_pdf_report(report_json: &serde_json::Value) -> AppResult<Vec<u8>> {
    let title = report_json
        .pointer("/investigation_summary/title")
        .and_then(|v| v.as_str())
        .unwrap_or("TRUSTGAP Investigation Report");

    let (doc, page1, layer1) = PdfDocument::new(
        format!("TRUSTGAP Report - {title}"),
        Mm(210.0),
        Mm(297.0),
        "Report",
    );
    let current_layer = doc.get_page(page1).get_layer(layer1);
    let font_bold = doc
        .add_builtin_font(BuiltinFont::HelveticaBold)
        .map_err(|e| AppError::Internal(format!("PDF font error: {e}")))?;
    let font_reg = doc
        .add_builtin_font(BuiltinFont::Helvetica)
        .map_err(|e| AppError::Internal(format!("PDF font error: {e}")))?;

    let mut y = 278.0_f32;
    let write_line = |layer: &printpdf::PdfLayerReference, font: &printpdf::IndirectFontRef, size: f32, text: &str, y_pos: &mut f32| {
        if *y_pos < 20.0 {
            return;
        }
        layer.use_text(text, size, Mm(16.0), Mm(*y_pos), font);
        *y_pos -= (size * 0.5) + 2.5;
    };

    write_line(&current_layer, &font_bold, 16.0, "TRUSTGAP Investigation Report", &mut y);
    write_line(&current_layer, &font_reg, 10.0, &format!("Case: {title}"), &mut y);

    let risk_level = report_json
        .pointer("/risk_assessment/overall_risk_level")
        .and_then(|v| v.as_str())
        .unwrap_or("insufficient_evidence");
    let risk_score = report_json
        .pointer("/risk_assessment/overall_risk_score")
        .and_then(|v| v.as_f64())
        .unwrap_or(0.0);
    let confidence = report_json
        .pointer("/confidence_level")
        .and_then(|v| v.as_f64())
        .unwrap_or(0.0);

    write_line(
        &current_layer,
        &font_bold,
        11.0,
        &format!(
            "Risk Assessment: {} ({:.1}/100) | Confidence: {:.0}%",
            risk_level.to_uppercase(),
            risk_score,
            confidence * 100.0
        ),
        &mut y,
    );

    if let Some(evidence) = report_json.get("submitted_evidence").and_then(|v| v.as_array()) {
        y -= 3.0;
        write_line(&current_layer, &font_bold, 11.0, &format!("Submitted Evidence ({})", evidence.len()), &mut y);
        for item in evidence.iter().take(8) {
            let et = item.get("evidence_type").and_then(|v| v.as_str()).unwrap_or("artifact");
            let prov = item.get("provenance").and_then(|v| v.as_str()).unwrap_or("user_provided");
            let label = item.get("source_label").and_then(|v| v.as_str()).unwrap_or("");
            write_line(&current_layer, &font_reg, 9.0, &format!("- [{et}] {label} (provenance: {prov})"), &mut y);
        }
    }

    if let Some(sequences) = report_json
        .pointer("/attack_chain_graph/reconstructed_sequences")
        .and_then(|v| v.as_array())
    {
        y -= 3.0;
        write_line(&current_layer, &font_bold, 11.0, &format!("Attack Chain Connections ({})", sequences.len()), &mut y);
        for seq in sequences.iter().take(10) {
            if let Some(parts) = seq.as_array() {
                let line: Vec<&str> = parts.iter().filter_map(|p| p.as_str()).collect();
                write_line(&current_layer, &font_reg, 8.5, &format!("- {}", line.join(" -> ")), &mut y);
            }
        }
    }

    if let Some(actions) = report_json.get("recommended_actions").and_then(|v| v.as_array()) {
        y -= 3.0;
        write_line(&current_layer, &font_bold, 11.0, "Recommended Actions", &mut y);
        for act in actions.iter().take(6) {
            if let Some(s) = act.as_str() {
                write_line(&current_layer, &font_reg, 9.0, &format!("- {s}"), &mut y);
            }
        }
    }

    let mut buffer = BufWriter::new(Vec::new());
    doc.save(&mut buffer)
        .map_err(|e| AppError::Internal(format!("PDF serialization failed: {e}")))?;
    buffer
        .into_inner()
        .map_err(|e| AppError::Internal(format!("PDF buffer flush failed: {e}")))
}
