use crate::errors::{AppError, AppResult};
use hickory_resolver::TokioAsyncResolver;
use sqlx::PgPool;
use std::collections::HashMap;
use std::net::{IpAddr, Ipv4Addr, Ipv6Addr, SocketAddr};
use std::sync::Mutex;
use std::time::{Duration, Instant};
use url::Url;
use uuid::Uuid;

#[derive(Debug, Clone)]
pub struct ValidatedUrlTarget {
    pub parsed: Url,
    pub host: String,
    pub port: u16,
    pub resolved_addrs: Vec<SocketAddr>,
}

pub fn validate_http_url_syntax(raw: &str) -> AppResult<Url> {
    let trimmed = raw.trim();
    if trimmed.is_empty() || trimmed.len() > 2048 {
        return Err(AppError::Validation(
            "URL must be between 1 and 2048 characters".to_string(),
        ));
    }
    let parsed = Url::parse(trimmed)
        .map_err(|_| AppError::Validation("Malformed URL syntax".to_string()))?;

    match parsed.scheme() {
        "http" | "https" => {}
        other => {
            return Err(AppError::SsrfBlocked(format!(
                "Unsupported URL scheme '{other}'. Only http and https are allowed."
            )));
        }
    }

    if !parsed.username().is_empty() || parsed.password().is_some() {
        return Err(AppError::SsrfBlocked(
            "Embedded credentials in URLs are prohibited".to_string(),
        ));
    }

    let host = parsed
        .host_str()
        .ok_or_else(|| AppError::Validation("URL must contain a valid host".to_string()))?;

    let lower_host = host.to_ascii_lowercase();
    if lower_host == "localhost"
        || lower_host.ends_with(".localhost")
        || lower_host.ends_with(".local")
        || lower_host.ends_with(".internal")
        || lower_host == "metadata.google.internal"
    {
        return Err(AppError::SsrfBlocked(format!(
            "Target host '{host}' is prohibited by SSRF policy"
        )));
    }

    if let Ok(ip) = host.trim_start_matches('[').trim_end_matches(']').parse::<IpAddr>() {
        if is_prohibited_ip(&ip) {
            return Err(AppError::SsrfBlocked(format!(
                "Target IP address '{ip}' belongs to a restricted network range"
            )));
        }
    }

    Ok(parsed)
}

pub fn is_prohibited_ip(ip: &IpAddr) -> bool {
    match ip {
        IpAddr::V4(v4) => is_prohibited_ipv4(v4),
        IpAddr::V6(v6) => is_prohibited_ipv6(v6),
    }
}

fn is_prohibited_ipv4(ip: &Ipv4Addr) -> bool {
    let octets = ip.octets();
    ip.is_loopback()
        || ip.is_private()
        || ip.is_link_local()
        || ip.is_multicast()
        || ip.is_broadcast()
        || ip.is_unspecified()
        || ip.is_documentation()
        // 0.0.0.0/8 ("This network")
        || octets[0] == 0
        // 100.64.0.0/10 (Carrier-grade NAT / Shared Address Space)
        || (octets[0] == 100 && (octets[1] & 0b1100_0000) == 64)
        // 192.0.0.0/24 (IETF Protocol Assignments)
        || (octets[0] == 192 && octets[1] == 0 && octets[2] == 0)
        // 198.18.0.0/15 (Benchmarking)
        || (octets[0] == 198 && (octets[1] == 18 || octets[1] == 19))
        // 240.0.0.0/4 (Reserved for future use)
        || octets[0] >= 240
}

fn is_prohibited_ipv6(ip: &Ipv6Addr) -> bool {
    if let Some(mapped_v4) = ip.to_ipv4_mapped() {
        return is_prohibited_ipv4(&mapped_v4);
    }
    let segs = ip.segments();
    ip.is_loopback()
        || ip.is_unspecified()
        || ip.is_multicast()
        // Unique local address fc00::/7
        || (segs[0] & 0xfe00) == 0xfc00
        // Link-local unicast fe80::/10
        || (segs[0] & 0xffc0) == 0xfe80
        // Documentation 2001:db8::/32
        || (segs[0] == 0x2001 && segs[1] == 0x0db8)
}

pub async fn resolve_and_validate_url(raw: &str) -> AppResult<ValidatedUrlTarget> {
    let parsed = validate_http_url_syntax(raw)?;
    let host = parsed
        .host_str()
        .ok_or_else(|| AppError::Validation("Missing URL host".to_string()))?
        .to_string();
    let port = parsed
        .port_or_known_default()
        .ok_or_else(|| AppError::Validation("Unsupported URL port".to_string()))?;

    if let Ok(ip) = host.trim_start_matches('[').trim_end_matches(']').parse::<IpAddr>() {
        if is_prohibited_ip(&ip) {
            return Err(AppError::SsrfBlocked(format!(
                "IP address '{ip}' is prohibited"
            )));
        }
        return Ok(ValidatedUrlTarget {
            parsed,
            host,
            port,
            resolved_addrs: vec![SocketAddr::new(ip, port)],
        });
    }

    let resolver = TokioAsyncResolver::tokio_from_system_conf()
        .map_err(|e| AppError::Internal(format!("DNS resolver initialization failed: {e}")))?;

    let lookup = tokio::time::timeout(Duration::from_secs(5), resolver.lookup_ip(host.as_str()))
        .await
        .map_err(|_| AppError::BadRequest(format!("DNS resolution timed out for '{host}'")))?
        .map_err(|e| AppError::BadRequest(format!("DNS lookup failed for '{host}': {e}")))?;

    let mut addrs = Vec::new();
    for ip in lookup.iter() {
        if is_prohibited_ip(&ip) {
            return Err(AppError::SsrfBlocked(format!(
                "Host '{host}' resolved to prohibited IP '{ip}'"
            )));
        }
        addrs.push(SocketAddr::new(ip, port));
    }

    if addrs.is_empty() {
        return Err(AppError::BadRequest(format!(
            "Host '{host}' did not resolve to any public IP address"
        )));
    }

    Ok(ValidatedUrlTarget {
        parsed,
        host,
        port,
        resolved_addrs: addrs,
    })
}

/// Validates uploaded evidence bytes using magic numbers rather than trusting file extensions.
pub fn verify_upload_magic_bytes(
    file_name: &str,
    declared_mime: Option<&str>,
    bytes: &[u8],
) -> AppResult<String> {
    if bytes.is_empty() {
        return Err(AppError::Validation("Uploaded file cannot be empty".to_string()));
    }

    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if bytes.starts_with(&[0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]) {
        return Ok("image/png".to_string());
    }

    // JPEG: FF D8 FF
    if bytes.starts_with(&[0xFF, 0xD8, 0xFF]) {
        return Ok("image/jpeg".to_string());
    }

    // WEBP: RIFF....WEBP
    if bytes.len() >= 12 && &bytes[0..4] == b"RIFF" && &bytes[8..12] == b"WEBP" {
        return Ok("image/webp".to_string());
    }

    // PDF: %PDF-
    if bytes.starts_with(b"%PDF-") {
        return Ok("application/pdf".to_string());
    }

    // Text / EML: must be valid UTF-8 without null-byte binary payload
    let lower_name = file_name.to_ascii_lowercase();
    if std::str::from_utf8(bytes).is_ok() && !bytes.contains(&0x00) {
        if lower_name.ends_with(".eml")
            || declared_mime.map(|m| m.contains("rfc822")).unwrap_or(false)
        {
            return Ok("message/rfc822".to_string());
        }
        if lower_name.ends_with(".txt")
            || lower_name.ends_with(".eml")
            || declared_mime.map(|m| m.starts_with("text/")).unwrap_or(false)
        {
            return Ok("text/plain".to_string());
        }
    }

    Err(AppError::Validation(
        "Unsupported or mismatched file signature. Allowed formats: PNG, JPEG, WEBP, PDF, TXT, EML."
            .to_string(),
    ))
}

pub fn sanitize_filename(name: &str) -> String {
    let base = name.rsplit(['/', '\\']).next().unwrap_or("artifact");
    let cleaned: String = base
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || c == '.' || c == '-' || c == '_' {
                c
            } else {
                '_'
            }
        })
        .take(120)
        .collect();
    if cleaned.is_empty() || cleaned.starts_with('.') {
        "evidence_artifact".to_string()
    } else {
        cleaned
    }
}

pub struct InMemoryRateLimiter {
    buckets: Mutex<HashMap<String, Vec<Instant>>>,
    max_requests: u32,
    window: Duration,
}

impl InMemoryRateLimiter {
    pub fn new(max_requests: u32, window_secs: u64) -> Self {
        Self {
            buckets: Mutex::new(HashMap::new()),
            max_requests,
            window: Duration::from_secs(window_secs.max(1)),
        }
    }

    pub fn check_and_record(&self, key: &str) -> bool {
        let now = Instant::now();
        let mut guard = self.buckets.lock().unwrap_or_else(|e| e.into_inner());
        let entry = guard.entry(key.to_string()).or_default();
        entry.retain(|ts| now.duration_since(*ts) < self.window);
        if entry.len() >= self.max_requests as usize {
            return false;
        }
        entry.push(now);
        true
    }
}

pub async fn write_audit_log(
    pool: &PgPool,
    actor_id: Option<Uuid>,
    action: &str,
    resource_type: &str,
    resource_id: Option<Uuid>,
    outcome: &str,
    ip_address: Option<&str>,
    metadata: serde_json::Value,
) {
    let res = sqlx::query(
        r#"
        INSERT INTO audit_logs (actor_id, action, resource_type, resource_id, outcome, ip_address, metadata)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        "#,
    )
    .bind(actor_id)
    .bind(action)
    .bind(resource_type)
    .bind(resource_id)
    .bind(outcome)
    .bind(ip_address)
    .bind(metadata)
    .execute(pool)
    .await;

    if let Err(err) = res {
        tracing::warn!(error = ?err, action, "Failed to persist audit log entry");
    }
}
