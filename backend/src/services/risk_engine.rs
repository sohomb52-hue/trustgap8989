use crate::correlation::AttackChainGraph;
use crate::models::{RiskAssessmentReport, RiskCategoryScore, RiskLevel};

pub struct RiskInputs {
    pub evidence_count: usize,
    pub live_provider_count: usize,
    pub unavailable_provider_count: usize,
    pub threat_intel_hits: usize,
    pub domain_age_days: Option<i64>,
    pub has_tls_failure_or_http: bool,
    pub has_punycode_or_ip_url: bool,
    pub message_signal_count: usize,
    pub critical_message_signals: usize,
    pub impersonated_brands: usize,
    pub payment_requests: usize,
    pub correlation_edge_count: usize,
}

pub fn evaluate_investigation_risk(
    inputs: &RiskInputs,
    graph: &AttackChainGraph,
) -> RiskAssessmentReport {
    if inputs.evidence_count == 0 {
        return RiskAssessmentReport {
            overall_risk_level: RiskLevel::InsufficientEvidence,
            overall_risk_score: 0.0,
            confidence_level: 0.0,
            categories: vec![],
            positive_indicators: vec![],
            negative_indicators: vec![],
            missing_evidence: vec![
                "No URLs, messages, files, or QR artifacts have been submitted yet.".to_string(),
            ],
            explanation: "Insufficient evidence to calculate an investigation risk profile."
                .to_string(),
        };
    }

    let tech_score = ((inputs.threat_intel_hits as f64) * 45.0).min(100.0);

    let mut infra_score = 0.0_f64;
    if let Some(age) = inputs.domain_age_days {
        if age < 30 {
            infra_score += 40.0;
        } else if age < 180 {
            infra_score += 20.0;
        }
    }
    if inputs.has_tls_failure_or_http {
        infra_score += 25.0;
    }
    if inputs.has_punycode_or_ip_url {
        infra_score += 35.0;
    }
    infra_score = infra_score.min(100.0);

    let msg_score = ((inputs.message_signal_count as f64 * 20.0)
        + (inputs.critical_message_signals as f64 * 35.0))
        .min(100.0);

    let brand_score = ((inputs.impersonated_brands as f64) * 35.0).min(100.0);
    let financial_score = ((inputs.payment_requests as f64) * 45.0).min(100.0);
    let corr_score = if graph.edges.len() >= 4 {
        ((graph.edges.len() as f64) * 12.0).min(90.0)
    } else {
        (inputs.correlation_edge_count as f64 * 10.0).min(60.0)
    };

    let categories = vec![
        RiskCategoryScore {
            category: "Technical Reputation".to_string(),
            score: tech_score,
            weight: 0.25,
            status: label_for_score(tech_score).to_string(),
            explanation: format!(
                "{} reputation match(es) observed across available threat intelligence providers.",
                inputs.threat_intel_hits
            ),
        },
        RiskCategoryScore {
            category: "Domain & Infrastructure".to_string(),
            score: infra_score,
            weight: 0.20,
            status: label_for_score(infra_score).to_string(),
            explanation: "Evaluates domain registration age, transport TLS posture, Punycode, and raw-IP URLs.".to_string(),
        },
        RiskCategoryScore {
            category: "Message Manipulation".to_string(),
            score: msg_score,
            weight: 0.20,
            status: label_for_score(msg_score).to_string(),
            explanation: format!(
                "Detected {} deterministic social-engineering rule signal(s).",
                inputs.message_signal_count
            ),
        },
        RiskCategoryScore {
            category: "Identity Impersonation".to_string(),
            score: brand_score,
            weight: 0.15,
            status: label_for_score(brand_score).to_string(),
            explanation: format!(
                "{} brand impersonation clue(s) observed across domains or messages.",
                inputs.impersonated_brands
            ),
        },
        RiskCategoryScore {
            category: "Financial Solicitation".to_string(),
            score: financial_score,
            weight: 0.10,
            status: label_for_score(financial_score).to_string(),
            explanation: format!(
                "{} payment URI or advance-fee solicitation signal(s) detected.",
                inputs.payment_requests
            ),
        },
        RiskCategoryScore {
            category: "Evidence Correlation".to_string(),
            score: corr_score,
            weight: 0.10,
            status: label_for_score(corr_score).to_string(),
            explanation: format!(
                "{} connected relationship edge(s) reconstructed across submitted artifacts.",
                graph.edges.len()
            ),
        },
    ];

    let weighted_sum: f64 = categories.iter().map(|c| c.score * c.weight).sum();
    let max_cat: f64 = categories.iter().map(|c| c.score).fold(0.0, f64::max);
    // Blend weighted average with peak severe indicator so single critical threats aren't diluted
    let overall_risk_score = ((weighted_sum * 0.6) + (max_cat * 0.4)).clamp(0.0, 100.0);

    let total_providers = inputs.live_provider_count + inputs.unavailable_provider_count;
    let provider_ratio = if total_providers > 0 {
        inputs.live_provider_count as f64 / total_providers as f64
    } else {
        0.5
    };
    let evidence_factor = (inputs.evidence_count as f64 / 3.0).min(1.0);
    let confidence_level = ((0.35 + 0.45 * provider_ratio + 0.20 * evidence_factor) * 100.0).round() / 100.0;

    let mut positive_indicators = Vec::new();
    let mut negative_indicators = Vec::new();
    let mut missing_evidence = Vec::new();

    if let Some(age) = inputs.domain_age_days {
        if age >= 365 {
            positive_indicators.push(format!("Observed domain has an established registration age ({age} days)."));
        } else if age < 30 {
            negative_indicators.push(format!("Newly registered domain detected via RDAP ({age} days old)."));
        }
    } else {
        missing_evidence.push("Domain registration age could not be verified via RDAP.".to_string());
    }

    if inputs.threat_intel_hits > 0 {
        negative_indicators.push("One or more external threat intelligence providers flagged submitted indicators.".to_string());
    }
    if inputs.critical_message_signals > 0 {
        negative_indicators.push("Submitted text requests sensitive credentials, OTPs, or secrets.".to_string());
    }
    if inputs.payment_requests > 0 {
        negative_indicators.push("Evidence contains direct payment URIs or advance-fee requests.".to_string());
    }
    if inputs.unavailable_provider_count > 0 {
        missing_evidence.push(format!(
            "{} external threat intelligence check(s) were unavailable; confidence reflects partial coverage.",
            inputs.unavailable_provider_count
        ));
    }

    let overall_risk_level = RiskLevel::from_score(overall_risk_score, inputs.evidence_count);
    let explanation = format!(
        "Overall risk is {} ({:.1}/100) with {:.0}% analytical confidence. Risk measures potential harm based on observed signals, while confidence reflects how much live technical telemetry and corroborating evidence were available.",
        overall_risk_level.as_str().replace('_', " "),
        overall_risk_score,
        confidence_level * 100.0
    );

    RiskAssessmentReport {
        overall_risk_level,
        overall_risk_score,
        confidence_level,
        categories,
        positive_indicators,
        negative_indicators,
        missing_evidence,
        explanation,
    }
}

fn label_for_score(score: f64) -> &'static str {
    if score >= 75.0 {
        "critical"
    } else if score >= 50.0 {
        "high"
    } else if score >= 25.0 {
        "moderate"
    } else {
        "low"
    }
}
