use crate::config::AppConfig;
use crate::models::{IndicatorType, ProviderAvailability, ProviderCheckResult};
use crate::utils::sha256_hex;
use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use chrono::{DateTime, Duration, Utc};
use hickory_resolver::TokioAsyncResolver;
use rustls::{ClientConfig, RootCertStore};
use serde_json::json;
use sqlx::{PgPool, Row};
use std::net::SocketAddr;
use std::sync::Arc;
use tokio::net::TcpStream;
use tokio_rustls::TlsConnector;
use x509_parser::prelude::*;

pub async fn upsert_threat_intel(
    pool: &PgPool,
    indicator_type: IndicatorType,
    normalized_value: &str,
    confidence: f64,
    severity: &str,
    provider_ref: serde_json::Value,
) -> Result<uuid::Uuid, sqlx::Error> {
    let row = sqlx::query(
        r#"
        INSERT INTO threat_intelligence (
            indicator_type, normalized_value, confidence, severity, provider_references
        )
        VALUES ($1, $2, $3, $4, jsonb_build_array($5::jsonb))
        ON CONFLICT (indicator_type, normalized_value)
        DO UPDATE SET
            last_seen = NOW(),
            confidence = GREATEST(threat_intelligence.confidence, EXCLUDED.confidence),
            severity = CASE
                WHEN EXCLUDED.severity IN ('critical', 'high') THEN EXCLUDED.severity
                ELSE threat_intelligence.severity
            END,
            provider_references = threat_intelligence.provider_references || jsonb_build_array($5::jsonb),
            updated_at = NOW()
        RETURNING id
        "#,
    )
    .bind(indicator_type.as_str())
    .bind(normalized_value)
    .bind(confidence)
    .bind(severity)
    .bind(provider_ref)
    .fetch_one(pool)
    .await?;

    Ok(row.get("id"))
}

pub async fn get_cached_provider_result(
    pool: &PgPool,
    provider_name: &str,
    indicator_type: &str,
    normalized_value: &str,
) -> Option<ProviderCheckResult> {
    let row = sqlx::query(
        r#"
        SELECT verdict, raw_summary, retrieved_at
        FROM provider_results
        WHERE provider_name = $1
          AND indicator_type = $2
          AND normalized_value = $3
          AND availability_status IN ('live', 'cached')
          AND expires_at > NOW()
        ORDER BY retrieved_at DESC
        LIMIT 1
        "#,
    )
    .bind(provider_name)
    .bind(indicator_type)
    .bind(normalized_value)
    .fetch_optional(pool)
    .await
    .ok()??;

    Some(ProviderCheckResult {
        provider_name: provider_name.to_string(),
        availability: ProviderAvailability::Cached,
        verdict: row.get("verdict"),
        summary: row.get("raw_summary"),
        retrieved_at: row.get("retrieved_at"),
    })
}

pub async fn persist_provider_result(
    pool: &PgPool,
    analysis_result_id: Option<uuid::Uuid>,
    indicator_type: &str,
    normalized_value: &str,
    result: &ProviderCheckResult,
    ttl_hours: i64,
) {
    let expires_at = Utc::now() + Duration::hours(ttl_hours.max(1));
    let _ = sqlx::query(
        r#"
        INSERT INTO provider_results (
            analysis_result_id, indicator_type, normalized_value,
            provider_name, availability_status, verdict, raw_summary, retrieved_at, expires_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        "#,
    )
    .bind(analysis_result_id)
    .bind(indicator_type)
    .bind(normalized_value)
    .bind(&result.provider_name)
    .bind(result.availability.as_str())
    .bind(&result.verdict)
    .bind(&result.summary)
    .bind(result.retrieved_at)
    .bind(expires_at)
    .execute(pool)
    .await;
}

pub async fn query_dns_records(domain: &str) -> ProviderCheckResult {
    let now = Utc::now();
    let Ok(resolver) = TokioAsyncResolver::tokio_from_system_conf() else {
        return ProviderCheckResult {
            provider_name: "dns_resolver".to_string(),
            availability: ProviderAvailability::Error,
            verdict: None,
            summary: json!({ "error": "DNS resolver configuration unavailable" }),
            retrieved_at: now,
        };
    };

    let mut ips = Vec::new();
    if let Ok(Ok(lookup)) = tokio::time::timeout(
        std::time::Duration::from_secs(4),
        resolver.lookup_ip(domain),
    )
    .await
    {
        for ip in lookup.iter() {
            ips.push(ip.to_string());
        }
    }

    let mut mx_hosts = Vec::new();
    if let Ok(Ok(mx)) = tokio::time::timeout(
        std::time::Duration::from_secs(4),
        resolver.mx_lookup(domain),
    )
    .await
    {
        for rec in mx.iter() {
            mx_hosts.push(rec.exchange().to_utf8());
        }
    }

    let mut txt_records = Vec::new();
    if let Ok(Ok(txt)) = tokio::time::timeout(
        std::time::Duration::from_secs(4),
        resolver.txt_lookup(domain),
    )
    .await
    {
        for rec in txt.iter() {
            txt_records.push(rec.to_string());
        }
    }

    let has_spf = txt_records.iter().any(|t| t.to_ascii_lowercase().contains("v=spf1"));
    let availability = if ips.is_empty() && mx_hosts.is_empty() && txt_records.is_empty() {
        ProviderAvailability::Unavailable
    } else {
        ProviderAvailability::Live
    };

    ProviderCheckResult {
        provider_name: "dns_resolver".to_string(),
        availability,
        verdict: Some(if ips.is_empty() { "no_a_record" } else { "resolved" }.to_string()),
        summary: json!({
            "ips": ips,
            "mx": mx_hosts,
            "has_spf": has_spf,
            "txt_count": txt_records.len(),
        }),
        retrieved_at: now,
    }
}

pub async fn inspect_tls_certificate(host: &str, addr: SocketAddr) -> ProviderCheckResult {
    let now = Utc::now();
    let mut root_store = RootCertStore::empty();
    root_store.extend(webpki_roots::TLS_SERVER_ROOTS.iter().cloned());

    let tls_cfg = ClientConfig::builder()
        .with_root_certificates(root_store)
        .with_no_client_auth();
    let connector = TlsConnector::from(Arc::new(tls_cfg));

    let Ok(server_name) = rustls::pki_types::ServerName::try_from(host.to_string()) else {
        return ProviderCheckResult {
            provider_name: "tls_inspector".to_string(),
            availability: ProviderAvailability::Unavailable,
            verdict: Some("invalid_sni_host".to_string()),
            summary: json!({ "note": "Host cannot be used as TLS SNI name" }),
            retrieved_at: now,
        };
    };

    let tcp_res = tokio::time::timeout(
        std::time::Duration::from_secs(5),
        TcpStream::connect(addr),
    )
    .await;

    let Ok(Ok(stream)) = tcp_res else {
        return ProviderCheckResult {
            provider_name: "tls_inspector".to_string(),
            availability: ProviderAvailability::Unavailable,
            verdict: Some("tcp_connect_failed".to_string()),
            summary: json!({ "note": "Could not establish TLS TCP socket to validated IP" }),
            retrieved_at: now,
        };
    };

    let tls_res = tokio::time::timeout(
        std::time::Duration::from_secs(5),
        connector.connect(server_name, stream),
    )
    .await;

    let Ok(Ok(tls_stream)) = tls_res else {
        return ProviderCheckResult {
            provider_name: "tls_inspector".to_string(),
            availability: ProviderAvailability::Live,
            verdict: Some("tls_handshake_failed".to_string()),
            summary: json!({
                "valid_chain": false,
                "note": "TLS handshake or certificate validation failed"
            }),
            retrieved_at: now,
        };
    };

    let (_, conn) = tls_stream.get_ref();
    let Some(certs) = conn.peer_certificates() else {
        return ProviderCheckResult {
            provider_name: "tls_inspector".to_string(),
            availability: ProviderAvailability::Live,
            verdict: Some("no_certificate".to_string()),
            summary: json!({ "valid_chain": false }),
            retrieved_at: now,
        };
    };

    let Some(leaf) = certs.first() else {
        return ProviderCheckResult {
            provider_name: "tls_inspector".to_string(),
            availability: ProviderAvailability::Unavailable,
            verdict: None,
            summary: json!({}),
            retrieved_at: now,
        };
    };

    let cert_sha256 = sha256_hex(leaf.as_ref());
    if let Ok((_, parsed)) = X509Certificate::from_der(leaf.as_ref()) {
        let not_before = parsed.validity().not_before.to_datetime();
        let not_after = parsed.validity().not_after.to_datetime();
        let days_remaining = (not_after.unix_timestamp() - now.timestamp()) / 86400;
        let issuer = parsed.issuer().to_string();
        let subject = parsed.subject().to_string();
        ProviderCheckResult {
            provider_name: "tls_inspector".to_string(),
            availability: ProviderAvailability::Live,
            verdict: Some(if days_remaining < 0 { "expired" } else { "valid_transport_tls" }.to_string()),
            summary: json!({
                "valid_chain": days_remaining >= 0,
                "subject": subject,
                "issuer": issuer,
                "not_before": not_before.to_string(),
                "not_after": not_after.to_string(),
                "days_remaining": days_remaining,
                "cert_sha256": cert_sha256,
                "trust_disclaimer": "A valid TLS certificate confirms encrypted transport only and does not prove site legitimacy."
            }),
            retrieved_at: now,
        }
    } else {
        ProviderCheckResult {
            provider_name: "tls_inspector".to_string(),
            availability: ProviderAvailability::Live,
            verdict: Some("unparseable_x509".to_string()),
            summary: json!({ "cert_sha256": cert_sha256 }),
            retrieved_at: now,
        }
    }
}

pub async fn query_rdap(
    pool: &PgPool,
    client: &reqwest::Client,
    domain: &str,
) -> ProviderCheckResult {
    if let Some(cached) = get_cached_provider_result(pool, "rdap", "domain", domain).await {
        return cached;
    }

    let now = Utc::now();
    let url = format!("https://rdap.org/domain/{domain}");
    let resp = client
        .get(&url)
        .timeout(std::time::Duration::from_secs(6))
        .send()
        .await;

    let result = match resp {
        Ok(r) if r.status().is_success() => {
            if let Ok(body) = r.json::<serde_json::Value>().await {
                let mut registered_at: Option<String> = None;
                let mut domain_age_days: Option<i64> = None;
                if let Some(events) = body.get("events").and_then(|e| e.as_array()) {
                    for ev in events {
                        if ev.get("eventAction").and_then(|v| v.as_str()) == Some("registration") {
                            if let Some(date_str) = ev.get("eventDate").and_then(|v| v.as_str()) {
                                registered_at = Some(date_str.to_string());
                                if let Ok(dt) = DateTime::parse_from_rfc3339(date_str) {
                                    domain_age_days = Some((now - dt.with_timezone(&Utc)).num_days());
                                }
                            }
                        }
                    }
                }
                let handle = body.get("handle").and_then(|v| v.as_str()).map(|s| s.to_string());
                ProviderCheckResult {
                    provider_name: "rdap".to_string(),
                    availability: ProviderAvailability::Live,
                    verdict: Some(match domain_age_days {
                        Some(d) if d < 30 => "newly_registered",
                        Some(d) if d < 180 => "young_domain",
                        Some(_) => "established_domain",
                        None => "registration_date_unknown",
                    }.to_string()),
                    summary: json!({
                        "handle": handle,
                        "registered_at": registered_at,
                        "domain_age_days": domain_age_days,
                    }),
                    retrieved_at: now,
                }
            } else {
                ProviderCheckResult {
                    provider_name: "rdap".to_string(),
                    availability: ProviderAvailability::Error,
                    verdict: None,
                    summary: json!({ "error": "Invalid RDAP JSON payload" }),
                    retrieved_at: now,
                }
            }
        }
        Ok(r) => ProviderCheckResult {
            provider_name: "rdap".to_string(),
            availability: ProviderAvailability::Unavailable,
            verdict: None,
            summary: json!({ "status": r.status().as_u16() }),
            retrieved_at: now,
        },
        Err(err) => ProviderCheckResult {
            provider_name: "rdap".to_string(),
            availability: ProviderAvailability::Unavailable,
            verdict: None,
            summary: json!({ "reason": format!("RDAP request failed: {err}") }),
            retrieved_at: now,
        },
    };

    persist_provider_result(pool, None, "domain", domain, &result, 24).await;
    result
}

pub async fn query_google_safe_browsing(
    pool: &PgPool,
    config: &AppConfig,
    client: &reqwest::Client,
    url: &str,
) -> ProviderCheckResult {
    let now = Utc::now();
    let Some(api_key) = config.google_safe_browsing_api_key.as_deref() else {
        return ProviderCheckResult {
            provider_name: "google_safe_browsing".to_string(),
            availability: ProviderAvailability::Unavailable,
            verdict: None,
            summary: json!({ "reason": "GOOGLE_SAFE_BROWSING_API_KEY not configured" }),
            retrieved_at: now,
        };
    };

    if let Some(cached) = get_cached_provider_result(pool, "google_safe_browsing", "url", url).await {
        return cached;
    }

    let endpoint = format!(
        "https://safebrowsing.googleapis.com/v4/threatMatches:find?key={api_key}"
    );
    let payload = json!({
        "client": { "clientId": "trustgap", "clientVersion": "0.1.0" },
        "threatInfo": {
            "threatTypes": ["MALWARE", "SOCIAL_ENGINEERING", "UNWANTED_SOFTWARE", "POTENTIALLY_HARMFUL_APPLICATION"],
            "platformTypes": ["ANY_PLATFORM"],
            "threatEntryTypes": ["URL"],
            "threatEntries": [{ "url": url }]
        }
    });

    let result = match client
        .post(&endpoint)
        .json(&payload)
        .timeout(std::time::Duration::from_secs(6))
        .send()
        .await
    {
        Ok(resp) if resp.status().is_success() => {
            let body = resp.json::<serde_json::Value>().await.unwrap_or_else(|_| json!({}));
            let matches = body.get("matches").and_then(|m| m.as_array()).cloned().unwrap_or_default();
            ProviderCheckResult {
                provider_name: "google_safe_browsing".to_string(),
                availability: ProviderAvailability::Live,
                verdict: Some(if matches.is_empty() { "no_matches" } else { "threat_match" }.to_string()),
                summary: json!({ "match_count": matches.len(), "matches": matches }),
                retrieved_at: now,
            }
        }
        Ok(resp) => ProviderCheckResult {
            provider_name: "google_safe_browsing".to_string(),
            availability: ProviderAvailability::Error,
            verdict: None,
            summary: json!({ "http_status": resp.status().as_u16() }),
            retrieved_at: now,
        },
        Err(err) => ProviderCheckResult {
            provider_name: "google_safe_browsing".to_string(),
            availability: ProviderAvailability::Unavailable,
            verdict: None,
            summary: json!({ "error": err.to_string() }),
            retrieved_at: now,
        },
    };

    persist_provider_result(pool, None, "url", url, &result, 4).await;
    result
}

pub async fn query_virustotal_url(
    pool: &PgPool,
    config: &AppConfig,
    client: &reqwest::Client,
    url: &str,
) -> ProviderCheckResult {
    let now = Utc::now();
    let Some(api_key) = config.virustotal_api_key.as_deref() else {
        return ProviderCheckResult {
            provider_name: "virustotal".to_string(),
            availability: ProviderAvailability::Unavailable,
            verdict: None,
            summary: json!({ "reason": "VIRUSTOTAL_API_KEY not configured" }),
            retrieved_at: now,
        };
    };

    if let Some(cached) = get_cached_provider_result(pool, "virustotal", "url", url).await {
        return cached;
    }

    let url_id = URL_SAFE_NO_PAD.encode(url.as_bytes());
    let endpoint = format!("https://www.virustotal.com/api/v3/urls/{url_id}");

    let result = match client
        .get(&endpoint)
        .header("x-apikey", api_key)
        .timeout(std::time::Duration::from_secs(6))
        .send()
        .await
    {
        Ok(resp) if resp.status().is_success() => {
            let body = resp.json::<serde_json::Value>().await.unwrap_or_else(|_| json!({}));
            let stats = body
                .pointer("/data/attributes/last_analysis_stats")
                .cloned()
                .unwrap_or_else(|| json!({}));
            let malicious = stats.get("malicious").and_then(|v| v.as_i64()).unwrap_or(0);
            let suspicious = stats.get("suspicious").and_then(|v| v.as_i64()).unwrap_or(0);
            ProviderCheckResult {
                provider_name: "virustotal".to_string(),
                availability: ProviderAvailability::Live,
                verdict: Some(if malicious > 0 {
                    "malicious"
                } else if suspicious > 0 {
                    "suspicious"
                } else {
                    "clean_or_undetected"
                }.to_string()),
                summary: json!({ "stats": stats }),
                retrieved_at: now,
            }
        }
        Ok(resp) => ProviderCheckResult {
            provider_name: "virustotal".to_string(),
            availability: ProviderAvailability::Unavailable,
            verdict: None,
            summary: json!({ "http_status": resp.status().as_u16() }),
            retrieved_at: now,
        },
        Err(err) => ProviderCheckResult {
            provider_name: "virustotal".to_string(),
            availability: ProviderAvailability::Unavailable,
            verdict: None,
            summary: json!({ "error": err.to_string() }),
            retrieved_at: now,
        },
    };

    persist_provider_result(pool, None, "url", url, &result, 6).await;
    result
}

pub async fn query_urlhaus(
    pool: &PgPool,
    config: &AppConfig,
    client: &reqwest::Client,
    url: &str,
) -> ProviderCheckResult {
    let now = Utc::now();
    let Some(auth_key) = config.urlhaus_auth_key.as_deref() else {
        return ProviderCheckResult {
            provider_name: "urlhaus".to_string(),
            availability: ProviderAvailability::Unavailable,
            verdict: None,
            summary: json!({ "reason": "URLHAUS_AUTH_KEY not configured" }),
            retrieved_at: now,
        };
    };

    if let Some(cached) = get_cached_provider_result(pool, "urlhaus", "url", url).await {
        return cached;
    }

    let result = match client
        .post("https://urlhaus-api.abuse.ch/v1/url/")
        .header("Auth-Key", auth_key)
        .form(&[("url", url)])
        .timeout(std::time::Duration::from_secs(6))
        .send()
        .await
    {
        Ok(resp) if resp.status().is_success() => {
            let body = resp.json::<serde_json::Value>().await.unwrap_or_else(|_| json!({}));
            let query_status = body.get("query_status").and_then(|v| v.as_str()).unwrap_or("unknown");
            ProviderCheckResult {
                provider_name: "urlhaus".to_string(),
                availability: ProviderAvailability::Live,
                verdict: Some(query_status.to_string()),
                summary: body,
                retrieved_at: now,
            }
        }
        Ok(resp) => ProviderCheckResult {
            provider_name: "urlhaus".to_string(),
            availability: ProviderAvailability::Error,
            verdict: None,
            summary: json!({ "http_status": resp.status().as_u16() }),
            retrieved_at: now,
        },
        Err(err) => ProviderCheckResult {
            provider_name: "urlhaus".to_string(),
            availability: ProviderAvailability::Unavailable,
            verdict: None,
            summary: json!({ "error": err.to_string() }),
            retrieved_at: now,
        },
    };

    persist_provider_result(pool, None, "url", url, &result, 6).await;
    result
}
