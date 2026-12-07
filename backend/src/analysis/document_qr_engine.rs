use crate::analysis::url_engine::extract_urls_from_text;
use crate::config::AppConfig;
use crate::models::{IndicatorFinding, IndicatorType};
use serde::{Deserialize, Serialize};
use serde_json::json;
use std::process::Command;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct QrDecodeOutput {
    pub decoded_payloads: Vec<String>,
    pub payment_uris: Vec<String>,
    pub extracted_urls: Vec<String>,
    pub findings: Vec<IndicatorFinding>,
    pub limitations: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DocumentExtractionOutput {
    pub extracted_text: String,
    pub qr_payloads: Vec<String>,
    pub findings: Vec<IndicatorFinding>,
    pub limitations: Vec<String>,
}

pub fn decode_qr_from_image_bytes(bytes: &[u8]) -> QrDecodeOutput {
    let mut decoded_payloads = Vec::new();
    let mut payment_uris = Vec::new();
    let mut extracted_urls = Vec::new();
    let mut findings = Vec::new();
    let mut limitations = Vec::new();

    let Ok(dyn_img) = image::load_from_memory(bytes) else {
        limitations.push("Image bytes could not be decoded for QR inspection.".to_string());
        return QrDecodeOutput {
            decoded_payloads,
            payment_uris,
            extracted_urls,
            findings,
            limitations,
        };
    };

    let luma = dyn_img.to_luma8();
    let mut prepared = rqrr::PreparedImage::prepare(luma);
    let grids = prepared.detect_grids();

    for grid in grids {
        if let Ok((_meta, content)) = grid.decode() {
            if !decoded_payloads.contains(&content) {
                decoded_payloads.push(content.clone());
            }
        }
    }

    if decoded_payloads.is_empty() {
        limitations.push("No readable QR code matrix detected in the uploaded image.".to_string());
    }

    for payload in &decoded_payloads {
        let lower = payload.to_ascii_lowercase();
        if lower.starts_with("upi://")
            || lower.starts_with("bitcoin:")
            || lower.starts_with("ethereum:")
            || lower.starts_with("solana:")
        {
            payment_uris.push(payload.clone());
            findings.push(IndicatorFinding {
                indicator_type: IndicatorType::PaymentUri,
                raw_value: payload.clone(),
                normalized_value: lower,
                source: "qr_decoder".to_string(),
                confidence: 0.98,
                severity: "high".to_string(),
                is_verified: true,
                metadata: json!({ "origin": "qr_code" }),
            });
        } else {
            for u in extract_urls_from_text(payload) {
                extracted_urls.push(u.clone());
                findings.push(IndicatorFinding {
                    indicator_type: IndicatorType::Url,
                    raw_value: u.clone(),
                    normalized_value: u,
                    source: "qr_decoder".to_string(),
                    confidence: 0.98,
                    severity: "info".to_string(),
                    is_verified: true,
                    metadata: json!({ "origin": "qr_code" }),
                });
            }
        }
    }

    QrDecodeOutput {
        decoded_payloads,
        payment_uris,
        extracted_urls,
        findings,
        limitations,
    }
}

pub async fn extract_document_or_screenshot(
    config: &AppConfig,
    verified_mime: &str,
    bytes: &[u8],
) -> DocumentExtractionOutput {
    let mut limitations = Vec::new();
    let mut qr_payloads = Vec::new();
    let mut findings = Vec::new();
    let mut extracted_text = String::new();

    match verified_mime {
        "text/plain" | "message/rfc822" => {
            extracted_text = String::from_utf8_lossy(bytes).to_string();
        }
        "application/pdf" => {
            match extract_pdf_text_isolated(bytes) {
                Ok(text) => extracted_text = text,
                Err(err) => limitations.push(format!("PDF text extraction limited: {err}")),
            }
        }
        "image/png" | "image/jpeg" | "image/webp" => {
            let qr = decode_qr_from_image_bytes(bytes);
            qr_payloads = qr.decoded_payloads;
            findings.extend(qr.findings);

            match run_tesseract_ocr(&config.tesseract_cmd, bytes).await {
                Ok(ocr_text) => extracted_text = ocr_text,
                Err(reason) => limitations.push(reason),
            }
        }
        _ => {
            limitations.push(format!("Unsupported MIME for text extraction: {verified_mime}"));
        }
    }

    DocumentExtractionOutput {
        extracted_text,
        qr_payloads,
        findings,
        limitations,
    }
}

fn extract_pdf_text_isolated(bytes: &[u8]) -> Result<String, String> {
    let doc = lopdf::Document::load_mem(bytes)
        .map_err(|e| format!("Malformed PDF structure: {e}"))?;
    let pages: Vec<u32> = doc.get_pages().keys().copied().take(25).collect();
    if pages.is_empty() {
        return Ok(String::new());
    }
    doc.extract_text(&pages)
        .map_err(|e| format!("Unable to extract text stream: {e}"))
}

async fn run_tesseract_ocr(tesseract_cmd: &str, bytes: &[u8]) -> Result<String, String> {
    let cmd = tesseract_cmd.to_string();
    let data = bytes.to_vec();

    tokio::task::spawn_blocking(move || {
        let dir = tempfile::Builder::new()
            .prefix("tg-ocr-")
            .tempdir()
            .map_err(|e| format!("OCR temp workspace failed: {e}"))?;
        let input_path = dir.path().join("input.img");
        std::fs::write(&input_path, &data)
            .map_err(|e| format!("Failed writing OCR buffer: {e}"))?;

        let output = Command::new(&cmd)
            .arg(&input_path)
            .arg("stdout")
            .arg("--psm")
            .arg("6")
            .output();

        match output {
            Ok(out) if out.status.success() => {
                Ok(String::from_utf8_lossy(&out.stdout).to_string())
            }
            Ok(out) => Err(format!(
                "OCR exited with status {:?}: {}",
                out.status.code(),
                String::from_utf8_lossy(&out.stderr).trim()
            )),
            Err(_) => Err(
                "OCR engine (tesseract) unavailable in runtime; image metadata and QR inspection still completed."
                    .to_string(),
            ),
        }
    })
    .await
    .map_err(|e| format!("OCR worker error: {e}"))?
}
