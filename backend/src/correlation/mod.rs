use crate::errors::AppResult;
use crate::models::RelationshipType;
use serde::{Deserialize, Serialize};
use serde_json::json;
use sqlx::{PgPool, Row};
use std::collections::{HashMap, HashSet};
use uuid::Uuid;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GraphNode {
    pub id: Uuid,
    pub node_type: String,
    pub label: String,
    pub severity: String,
    pub is_verified: bool,
    pub metadata: serde_json::Value,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GraphEdge {
    pub id: Uuid,
    pub source_id: Uuid,
    pub target_id: Uuid,
    pub relationship_type: String,
    pub is_inferred: bool,
    pub confidence: f64,
    pub rationale: String,
    pub source_evidence_id: Option<Uuid>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AttackChainGraph {
    pub investigation_id: Uuid,
    pub nodes: Vec<GraphNode>,
    pub edges: Vec<GraphEdge>,
    pub reconstructed_sequences: Vec<Vec<String>>,
}

#[derive(Debug, Clone)]
struct IndicatorRow {
    id: Uuid,
    evidence_id: Uuid,
    indicator_type: String,
    normalized_value: String,
    severity: String,
    is_verified: bool,
    metadata: serde_json::Value,
}

pub async fn rebuild_correlation_graph(
    pool: &PgPool,
    investigation_id: Uuid,
) -> AppResult<AttackChainGraph> {
    let evidence_rows = sqlx::query(
        r#"
        SELECT id, evidence_type, source_label, provenance
        FROM evidence
        WHERE investigation_id = $1
        ORDER BY created_at ASC
        "#,
    )
    .bind(investigation_id)
    .fetch_all(pool)
    .await?;

    let indicator_rows_raw = sqlx::query(
        r#"
        SELECT id, evidence_id, indicator_type, normalized_value, severity, is_verified, metadata
        FROM extracted_indicators
        WHERE investigation_id = $1
        ORDER BY first_seen ASC
        "#,
    )
    .bind(investigation_id)
    .fetch_all(pool)
    .await?;

    let indicators: Vec<IndicatorRow> = indicator_rows_raw
        .into_iter()
        .map(|r| IndicatorRow {
            id: r.get("id"),
            evidence_id: r.get("evidence_id"),
            indicator_type: r.get("indicator_type"),
            normalized_value: r.get("normalized_value"),
            severity: r.get("severity"),
            is_verified: r.get("is_verified"),
            metadata: r.get("metadata"),
        })
        .collect();

    // Clear previous inferred/computed relationships for clean deterministic rebuild
    sqlx::query("DELETE FROM indicator_relationships WHERE investigation_id = $1")
        .bind(investigation_id)
        .execute(pool)
        .await?;

    let mut ev_label_map: HashMap<Uuid, (String, String)> = HashMap::new();
    for er in &evidence_rows {
        let id: Uuid = er.get("id");
        let etype: String = er.get("evidence_type");
        let slabel: String = er.get("source_label");
        let label = if slabel.is_empty() {
            format!("{etype} artifact")
        } else {
            slabel
        };
        ev_label_map.insert(id, (etype, label));
    }

    // 1. Evidence -> Indicator edges (confirmed extraction)
    for ind in &indicators {
        let Some((ev_type, ev_label)) = ev_label_map.get(&ind.evidence_id) else {
            continue;
        };
        let (rel_type, is_inferred, conf, rationale) = match ind.indicator_type.as_str() {
            "url" => (
                RelationshipType::ContainsLink,
                false,
                0.98,
                format!("URL '{}' was extracted directly from {ev_type} evidence.", ind.normalized_value),
            ),
            "payment_uri" => (
                RelationshipType::RequestsPayment,
                false,
                0.96,
                format!("Payment URI '{}' was directly present in {ev_type} evidence.", ind.normalized_value),
            ),
            "brand" => (
                RelationshipType::Impersonates,
                true,
                0.72,
                format!(
                    "Artifact references brand '{}'; impersonation is inferred pending official verification.",
                    ind.normalized_value
                ),
            ),
            _ => (
                RelationshipType::References,
                false,
                0.92,
                format!(
                    "Indicator ({}: {}) extracted from {ev_type} evidence.",
                    ind.indicator_type, ind.normalized_value
                ),
            ),
        };

        insert_edge(
            pool,
            investigation_id,
            ev_type,
            ind.evidence_id,
            ev_label,
            &ind.indicator_type,
            ind.id,
            &ind.normalized_value,
            rel_type,
            is_inferred,
            conf,
            Some(ind.evidence_id),
            &rationale,
        )
        .await?;
    }

    // 2. Exact indicator matches across different evidence items (SHARES_INDICATOR / SHARES_DOMAIN)
    let mut by_key: HashMap<(String, String), Vec<&IndicatorRow>> = HashMap::new();
    for ind in &indicators {
        by_key
            .entry((ind.indicator_type.clone(), ind.normalized_value.clone()))
            .or_default()
            .push(ind);
    }

    for ((ind_type, norm_val), group) in &by_key {
        if group.len() < 2 {
            continue;
        }
        for pair in group.windows(2) {
            let a = pair[0];
            let b = pair[1];
            if a.evidence_id == b.evidence_id {
                continue;
            }
            if ind_type == "ip_address" {
                // Shared IP hosting is inferred, never treated as proof of common ownership
                insert_edge(
                    pool,
                    investigation_id,
                    "ip_address",
                    a.id,
                    norm_val,
                    "ip_address",
                    b.id,
                    norm_val,
                    RelationshipType::PossiblyConnectedTo,
                    true,
                    0.45,
                    Some(b.evidence_id),
                    "Artifacts resolve to the same IP address. Shared hosting alone does not prove common ownership.",
                )
                .await?;
            } else {
                let rel = if ind_type == "domain" {
                    RelationshipType::SharesDomain
                } else {
                    RelationshipType::SharesIndicator
                };
                insert_edge(
                    pool,
                    investigation_id,
                    ind_type,
                    a.id,
                    norm_val,
                    ind_type,
                    b.id,
                    norm_val,
                    rel,
                    false,
                    0.95,
                    Some(b.evidence_id),
                    &format!("Multiple evidence submissions reference exact {ind_type} '{norm_val}'."),
                )
                .await?;
            }
        }
    }

    // 3. Domain-to-URL linkage within the investigation
    let domains: Vec<&IndicatorRow> = indicators
        .iter()
        .filter(|i| i.indicator_type == "domain")
        .collect();
    let urls: Vec<&IndicatorRow> = indicators
        .iter()
        .filter(|i| i.indicator_type == "url")
        .collect();

    for u in &urls {
        if let Ok(parsed) = url::Url::parse(&u.normalized_value) {
            if let Some(host) = parsed.host_str() {
                let host_norm = host.to_ascii_lowercase();
                for d in &domains {
                    if d.normalized_value == host_norm {
                        insert_edge(
                            pool,
                            investigation_id,
                            "url",
                            u.id,
                            &u.normalized_value,
                            "domain",
                            d.id,
                            &d.normalized_value,
                            RelationshipType::SharesDomain,
                            false,
                            0.99,
                            Some(u.evidence_id),
                            &format!("URL '{}' resolves under domain '{}'.", u.normalized_value, d.normalized_value),
                        )
                        .await?;
                    }
                }
            }
        }
    }

    load_correlation_graph(pool, investigation_id).await
}

pub async fn load_correlation_graph(
    pool: &PgPool,
    investigation_id: Uuid,
) -> AppResult<AttackChainGraph> {
    let mut nodes = Vec::new();
    let mut seen_nodes = HashSet::new();

    let ev_rows = sqlx::query(
        "SELECT id, evidence_type, source_label, provenance FROM evidence WHERE investigation_id = $1 ORDER BY created_at ASC",
    )
    .bind(investigation_id)
    .fetch_all(pool)
    .await?;

    for r in ev_rows {
        let id: Uuid = r.get("id");
        let etype: String = r.get("evidence_type");
        let label: String = r.get("source_label");
        let provenance: String = r.get("provenance");
        if seen_nodes.insert(id) {
            nodes.push(GraphNode {
                id,
                node_type: etype.clone(),
                label: if label.is_empty() { format!("{etype} evidence") } else { label },
                severity: "info".to_string(),
                is_verified: provenance == "verified",
                metadata: json!({ "kind": "evidence", "provenance": provenance }),
            });
        }
    }

    let ind_rows = sqlx::query(
        "SELECT id, indicator_type, normalized_value, severity, is_verified, metadata FROM extracted_indicators WHERE investigation_id = $1 ORDER BY first_seen ASC",
    )
    .bind(investigation_id)
    .fetch_all(pool)
    .await?;

    for r in ind_rows {
        let id: Uuid = r.get("id");
        if seen_nodes.insert(id) {
            nodes.push(GraphNode {
                id,
                node_type: r.get("indicator_type"),
                label: r.get("normalized_value"),
                severity: r.get("severity"),
                is_verified: r.get("is_verified"),
                metadata: r.get("metadata"),
            });
        }
    }

    let edge_rows = sqlx::query(
        r#"
        SELECT id, source_node_id, target_node_id, relationship_type, is_inferred, confidence, rationale, source_evidence_id
        FROM indicator_relationships
        WHERE investigation_id = $1
        ORDER BY created_at ASC
        "#,
    )
    .bind(investigation_id)
    .fetch_all(pool)
    .await?;

    let mut edges = Vec::new();
    let mut node_labels: HashMap<Uuid, String> = nodes.iter().map(|n| (n.id, n.label.clone())).collect();

    for r in edge_rows {
        let source_id: Uuid = r.get("source_node_id");
        let target_id: Uuid = r.get("target_node_id");
        node_labels.entry(source_id).or_insert_with(|| source_id.to_string());
        node_labels.entry(target_id).or_insert_with(|| target_id.to_string());
        edges.push(GraphEdge {
            id: r.get("id"),
            source_id,
            target_id,
            relationship_type: r.get("relationship_type"),
            is_inferred: r.get("is_inferred"),
            confidence: r.get("confidence"),
            rationale: r.get("rationale"),
            source_evidence_id: r.get("source_evidence_id"),
        });
    }

    // Build readable attack chain sequence summaries from edges
    let mut sequences = Vec::new();
    for e in &edges {
        if let (Some(src), Some(dst)) = (node_labels.get(&e.source_id), node_labels.get(&e.target_id)) {
            let qualifier = if e.is_inferred { "inferred" } else { "verified" };
            sequences.push(vec![
                src.clone(),
                format!("{} ({qualifier}, {:.0}%)", e.relationship_type, e.confidence * 100.0),
                dst.clone(),
            ]);
        }
    }

    Ok(AttackChainGraph {
        investigation_id,
        nodes,
        edges,
        reconstructed_sequences: sequences,
    })
}

#[allow(clippy::too_many_arguments)]
async fn insert_edge(
    pool: &PgPool,
    investigation_id: Uuid,
    source_node_type: &str,
    source_node_id: Uuid,
    source_label: &str,
    target_node_type: &str,
    target_node_id: Uuid,
    target_label: &str,
    relationship_type: RelationshipType,
    is_inferred: bool,
    confidence: f64,
    source_evidence_id: Option<Uuid>,
    rationale: &str,
) -> AppResult<()> {
    sqlx::query(
        r#"
        INSERT INTO indicator_relationships (
            investigation_id, source_node_type, source_node_id, source_label,
            target_node_type, target_node_id, target_label,
            relationship_type, is_inferred, confidence, source_evidence_id, rationale
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
        ON CONFLICT (investigation_id, source_node_id, target_node_id, relationship_type)
        DO UPDATE SET
            confidence = GREATEST(indicator_relationships.confidence, EXCLUDED.confidence),
            rationale = EXCLUDED.rationale
        "#,
    )
    .bind(investigation_id)
    .bind(source_node_type)
    .bind(source_node_id)
    .bind(source_label)
    .bind(target_node_type)
    .bind(target_node_id)
    .bind(target_label)
    .bind(relationship_type.as_str())
    .bind(is_inferred)
    .bind(confidence)
    .bind(source_evidence_id)
    .bind(rationale)
    .execute(pool)
    .await?;
    Ok(())
}
