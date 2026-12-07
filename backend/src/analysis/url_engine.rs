use crate::config::AppConfig;
use crate::errors::AppResult;
use crate::intelligence::{
    inspect_tls_certificate, query_dns_records, query_google_safe_browsing, query_rdap,
    query_urlhaus, query_virustotal_url,
};
use crate::models::{IndicatorFinding, IndicatorType, ProviderCheckResult};
use crate::security::{is_prohibited_ip, resolve_and_validate_url, validate_http_url_syntax};
use crate::utils::normalize_domain;
use serde::{Deserialize, Serialize};
use serde_json::json;
use sqlx::PgPool;
use std::net::IpAddr;
use std::time::Duration;
use url::Url;

const MAX_REDIRECT_HOPS: usize = 5;
const MAX_RESPONSE_BYTES: usize = 256 * 1024;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UrlAnalysisOutput {
    pub normalized_url: String,
    pub registered_domain: String,
    pub redirect_chain: Vec<String>,
    pub findings: Vec<IndicatorFinding>,
    pub provider_checks: Vec<ProviderCheckResult>,
    pub structural_signals: Vec<String>,
    pub limitations: Vec<String>,
}

const KNOWN_SHORTENERS: &[&str] = &[
    "bit.ly", "tinyurl.com", "t.co", "goo.gl", "ow.ly", "is.gd", "buff.ly", "rb.gy", "cutt.ly",
    "shorturl.at", "tiny.cc",
];

const IMPERSONATED_BRANDS: &[(&str, &[&str])] = &[
    ("paypal", &["paypal.com"]),
    ("microsoft", &["microsoft.com", "live.com", "office.com"]),
    ("google", &["google.com", "gmail.com", "accounts.google.com"]),
    ("amazon", &["amazon.com", "amazon.in", "amazon.co.uk"]),
    ("apple", &["apple.com", "icloud.com"]),
    ("dhl", &["dhl.com"]),
    ("fedex", &["fedex.com"]),
    ("stripe", &["stripe.com"]),
    ("linkedin", &["linkedin.com"]),
    ("whatsapp", &["whatsapp.com"]),
];

pub async fn analyze_url_target(
    pool: &PgPool,
    config: &AppConfig,
    http_client: &reqwest::Client,
    raw_url: &str,
) -> AppResult<UrlAnalysisOutput> {
    let target = resolve_and_validate_url(raw_url).await?;
    let host = normalize_domain(&target.host);
    let mut findings = Vec::new();
    let mut structural_signals = Vec::new();
    let mut limitations = Vec::new();

    findings.push(IndicatorFinding {
        indicator_type: IndicatorType::Url,
        raw_value: raw_url.trim().to_string(),
        normalized_value: target.parsed.as_str().to_string(),
        source: "url_engine".to_string(),
        confidence: 1.0,
        severity: "info".to_string(),
        is_verified: true,
        metadata: json!({ "scheme": target.parsed.scheme(), "port": target.port }),
    });

    findings.push(IndicatorFinding {
        indicator_type: IndicatorType::Domain,
        raw_value: target.host.clone(),
        normalized_value: host.clone(),
        source: "url_engine".to_string(),
        confidence: 1.0,
        severity: "info".to_string(),
        is_verified: true,
        metadata: json!({}),
    });

    // 1. Structural URL heuristics
    if target.parsed.scheme() == "http" {
        structural_signals.push("Uses unencrypted HTTP transport instead of HTTPS.".to_string());
    }

    if host.parse::<IpAddr>().is_ok() {
        structural_signals.push("Uses a raw public IP address instead of a domain name.".to_string());
    }

    if host.contains("xn--") {
        let (decoded, res) = idna::domain_to_unicode(&host);
        structural_signals.push(format!(
            "Contains Punycode IDN label (decoded unicode: '{decoded}', valid_idna: {}).",
            res.is_ok()
        ));
    }

    let label_count = host.split('.').count();
    if label_count >= 4 {
        structural_signals.push(format!(
            "Deeply nested subdomain structure ({label_count} labels), commonly used to mimic legitimate paths."
        ));
    }

    if KNOWN_SHORTENERS.iter().any(|s| host == *s) {
        structural_signals.push(format!(
            "Host '{host}' is a known URL shortener obscuring the true destination."
        ));
    }

    if let Some(query) = target.parsed.query() {
        let lower_q = query.to_ascii_lowercase();
        for token in ["token=", "otp=", "redirect=", "next=", "login=", "verify=", "payment="] {
            if lower_q.contains(token) {
                structural_signals.push(format!(
                    "Suspicious query parameter pattern detected ('{}').",
                    token.trim_end_matches('=')
                ));
            }
        }
    }

    // 2. Brand impersonation check (token present in domain without official suffix)
    for (brand, official_domains) in IMPERSONATED_BRANDS {
        let is_official = official_domains
            .iter()
            .any(|od| host == *od || host.ends_with(&format!(".{od}")));
        if !is_official && host.contains(brand) {
            structural_signals.push(format!(
                "Domain '{host}' contains brand keyword '{brand}' without matching an official domain."
            ));
            findings.push(IndicatorFinding {
                indicator_type: IndicatorType::Brand,
                raw_value: (*brand).to_string(),
                normalized_value: (*brand).to_string(),
                source: "url_brand_check".to_string(),
                confidence: 0.78,
                severity: "high".to_string(),
                is_verified: false,
                metadata: json!({ "observed_domain": host }),
            });
        }
    }

    // 3. SSRF-safe hop-by-hop redirect inspection (never executes JS, never forwards cookies)
    let redirect_chain = inspect_redirects_safely(raw_url).await;
    if redirect_chain.len() > 1 {
        if let Some(final_url) = redirect_chain.last() {
            findings.push(IndicatorFinding {
                indicator_type: IndicatorType::Url,
                raw_value: final_url.clone(),
                normalized_value: final_url.clone(),
                source: "redirect_inspector".to_string(),
                confidence: 0.95,
                severity: "info".to_string(),
                is_verified: true,
                metadata: json!({ "redirect_hops": redirect_chain.len() - 1 }),
            });
        }
    }

    // 4. Live DNS, TLS (when HTTPS), RDAP, and Threat Intel Adapters
    let dns_res = query_dns_records(&host).await;
    if let Some(ips) = dns_res.summary.get("ips").and_then(|v| v.as_array()) {
        for ip_val in ips {
            if let Some(ip_str) = ip_val.as_str() {
                findings.push(IndicatorFinding {
                    indicator_type: IndicatorType::IpAddress,
                    raw_value: ip_str.to_string(),
                    normalized_value: ip_str.to_string(),
                    source: "dns_resolver".to_string(),
                    confidence: 1.0,
                    severity: "info".to_string(),
                    is_verified: true,
                    metadata: json!({ "domain": host }),
                });
            }
        }
    }

    let mut provider_checks = vec![dns_res];

    if target.parsed.scheme() == "https" {
        if let Some(first_addr) = target.resolved_addrs.first().copied() {
            let tls_res = inspect_tls_certificate(&host, first_addr).await;
            if let Some(sha) = tls_res.summary.get("cert_sha256").and_then(|v| v.as_str()) {
                findings.push(IndicatorFinding {
                    indicator_type: IndicatorType::Certificate,
                    raw_value: sha.to_string(),
                    normalized_value: sha.to_string(),
                    source: "tls_inspector".to_string(),
                    confidence: 1.0,
                    severity: "info".to_string(),
                    is_verified: true,
                    metadata: tls_res.summary.clone(),
                });
            }
            provider_checks.push(tls_res);
        }
    }

    let rdap_res = query_rdap(pool, http_client, &host).await;
    if rdap_res.verdict.as_deref() == Some("newly_registered") {
        structural_signals.push("RDAP shows domain was registered less than 30 days ago.".to_string());
    }
    provider_checks.push(rdap_res);

    let gsb_res = query_google_safe_browsing(pool, config, http_client, target.parsed.as_str()).await;
    let vt_res = query_virustotal_url(pool, config, http_client, target.parsed.as_str()).await;
    let uh_res = query_urlhaus(pool, config, http_client, target.parsed.as_str()).await;

    for check in [&gsb_res, &vt_res, &uh_res] {
        if matches!(check.availability, crate::models::ProviderAvailability::Unavailable) {
            limitations.push(format!(
                "Provider '{}' unavailable: check API key or upstream connectivity.",
                check.provider_name
            ));
        }
    }
    provider_checks.push(gsb_res);
    provider_checks.push(vt_res);
    provider_checks.push(uh_res);

    Ok(UrlAnalysisOutput {
        normalized_url: target.parsed.as_str().to_string(),
        registered_domain: host,
        redirect_chain,
        findings,
        provider_checks,
        structural_signals,
        limitations,
    })
}

/// Performs manual hop-by-hop redirect tracing, re-resolving and validating every hop against SSRF rules.
async fn inspect_redirects_safely(start_url: &str) -> Vec<String> {
    let mut chain = vec![start_url.trim().to_string()];
    let mut current = start_url.trim().to_string();

    for _hop in 0..MAX_REDIRECT_HOPS {
        let Ok(validated) = resolve_and_validate_url(&current).await else {
            break;
        };
        let Some(first_addr) = validated.resolved_addrs.first().copied() else {
            break;
        };
        if is_prohibited_ip(&first_addr.ip()) {
            break;
        }

        // Pin resolved socket IP to mitigate DNS rebinding between check and request
        let client_res = reqwest::Client::builder()
            .redirect(reqwest::redirect::Policy::none())
            .resolve(&validated.host, first_addr)
            .timeout(Duration::from_secs(6))
            .user_agent("TRUSTGAP-Inspector/0.1 (Security Analysis; No-JS)")
            .build();

        let Ok(pinned_client) = client_res else {
            break;
        };

        let Ok(resp) = pinned_client.head(validated.parsed.as_str()).send().await else {
            break;
        };

        // Drain bounded body if any (HEAD normally empty)
        let _ = resp.content_length().filter(|&len| len as usize <= MAX_RESPONSE_BYTES);

        if resp.status().is_redirection() {
            let Some(location) = resp
                .headers()
                .get(reqwest::header::LOCATION)
                .and_then(|v| v.to_str().ok())
            else {
                break;
            };
            let Ok(next_url) = validated.parsed.join(location) else {
                break;
            };
            if validate_http_url_syntax(next_url.as_str()).is_err() {
                chain.push("[BLOCKED_REDIRECT_BY_SSRF_POLICY]".to_string());
                break;
            }
            let next_str = next_url.to_string();
            if chain.contains(&next_str) {
                break;
            }
            chain.push(next_str.clone());
            current = next_str;
        } else {
            break;
        }
    }

    chain
}

pub fn extract_urls_from_text(text: &str) -> Vec<String> {
    let Ok(re) = regex::Regex::new(r#"https?://[^\s<>"{}|\\^`\[\]]+"#) else {
        return Vec::new();
    };
    let mut urls = Vec::new();
    for m in re.find_iter(text) {
        let cleaned = m.as_str().trim_end_matches(['.', ',', ';', ')', ']', '!']);
        if Url::parse(cleaned).is_ok() && !urls.iter().any(|u| u == cleaned) {
            urls.push(cleaned.to_string());
        }
    }
    urls
}
