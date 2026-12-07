use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use utoipa::ToSchema;
use uuid::Uuid;
use validator::Validate;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "snake_case")]
pub enum UserRole {
    User,
    Investigator,
    Admin,
}

impl UserRole {
    pub fn as_str(&self) -> &'static str {
        match self {
            UserRole::User => "user",
            UserRole::Investigator => "investigator",
            UserRole::Admin => "admin",
        }
    }

    pub fn from_db(value: &str) -> Self {
        match value {
            "admin" => UserRole::Admin,
            "investigator" => UserRole::Investigator,
            _ => UserRole::User,
        }
    }

    pub fn can_access_all_investigations(&self) -> bool {
        matches!(self, UserRole::Investigator | UserRole::Admin)
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, ToSchema)]
pub struct UserPublic {
    pub id: Uuid,
    pub email: String,
    pub display_name: String,
    pub role: UserRole,
    pub email_verified: bool,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Deserialize, Validate, ToSchema)]
pub struct RegisterRequest {
    #[validate(email(message = "Valid email address is required"))]
    pub email: String,
    #[validate(length(min = 2, max = 80, message = "Display name must be 2 to 80 characters"))]
    pub display_name: String,
    #[validate(length(min = 10, max = 128, message = "Password must be at least 10 characters"))]
    pub password: String,
}

#[derive(Debug, Deserialize, Validate, ToSchema)]
pub struct LoginRequest {
    #[validate(email(message = "Valid email address is required"))]
    pub email: String,
    #[validate(length(min = 1, max = 128))]
    pub password: String,
}

#[derive(Debug, Serialize, ToSchema)]
pub struct AuthSessionResponse {
    pub user: UserPublic,
    pub csrf_token: String,
    pub expires_at: DateTime<Utc>,
}

#[derive(Debug, Deserialize, Validate, ToSchema)]
pub struct UpdateProfileRequest {
    #[validate(length(min = 2, max = 80))]
    pub display_name: Option<String>,
    pub default_retention_days: Option<i32>,
    pub enable_ai_semantic_analysis: Option<bool>,
    pub preferred_theme: Option<String>,
}

#[derive(Debug, Deserialize, Validate, ToSchema)]
pub struct PasswordResetRequest {
    #[validate(email)]
    pub email: String,
}

#[derive(Debug, Deserialize, Validate, ToSchema)]
pub struct PasswordResetConfirm {
    pub token: String,
    #[validate(length(min = 10, max = 128))]
    pub new_password: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "snake_case")]
pub enum InvestigationStatus {
    New,
    Processing,
    Completed,
    RequiresReview,
    Archived,
}

impl InvestigationStatus {
    pub fn as_str(&self) -> &'static str {
        match self {
            Self::New => "new",
            Self::Processing => "processing",
            Self::Completed => "completed",
            Self::RequiresReview => "requires_review",
            Self::Archived => "archived",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "snake_case")]
pub enum RiskLevel {
    Low,
    Moderate,
    High,
    Critical,
    InsufficientEvidence,
}

impl RiskLevel {
    pub fn as_str(&self) -> &'static str {
        match self {
            Self::Low => "low",
            Self::Moderate => "moderate",
            Self::High => "high",
            Self::Critical => "critical",
            Self::InsufficientEvidence => "insufficient_evidence",
        }
    }

    pub fn from_score(score: f64, evidence_count: usize) -> Self {
        if evidence_count == 0 {
            return Self::InsufficientEvidence;
        }
        if score >= 80.0 {
            Self::Critical
        } else if score >= 55.0 {
            Self::High
        } else if score >= 30.0 {
            Self::Moderate
        } else {
            Self::Low
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "snake_case")]
pub enum EvidenceType {
    Url,
    Message,
    Email,
    Screenshot,
    Document,
    QrCode,
    PaymentRequest,
}

impl EvidenceType {
    pub fn as_str(&self) -> &'static str {
        match self {
            Self::Url => "url",
            Self::Message => "message",
            Self::Email => "email",
            Self::Screenshot => "screenshot",
            Self::Document => "document",
            Self::QrCode => "qr_code",
            Self::PaymentRequest => "payment_request",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "snake_case")]
pub enum IndicatorType {
    Domain,
    Url,
    IpAddress,
    Email,
    PhoneNumber,
    FileHash,
    Certificate,
    Brand,
    PaymentUri,
    MessagePattern,
}

impl IndicatorType {
    pub fn as_str(&self) -> &'static str {
        match self {
            Self::Domain => "domain",
            Self::Url => "url",
            Self::IpAddress => "ip_address",
            Self::Email => "email",
            Self::PhoneNumber => "phone_number",
            Self::FileHash => "file_hash",
            Self::Certificate => "certificate",
            Self::Brand => "brand",
            Self::PaymentUri => "payment_uri",
            Self::MessagePattern => "message_pattern",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum RelationshipType {
    ContainsLink,
    Impersonates,
    RedirectsTo,
    References,
    SharesDomain,
    SharesIndicator,
    RequestsPayment,
    PossiblyConnectedTo,
}

impl RelationshipType {
    pub fn as_str(&self) -> &'static str {
        match self {
            Self::ContainsLink => "CONTAINS_LINK",
            Self::Impersonates => "IMPERSONATES",
            Self::RedirectsTo => "REDIRECTS_TO",
            Self::References => "REFERENCES",
            Self::SharesDomain => "SHARES_DOMAIN",
            Self::SharesIndicator => "SHARES_INDICATOR",
            Self::RequestsPayment => "REQUESTS_PAYMENT",
            Self::PossiblyConnectedTo => "POSSIBLY_CONNECTED_TO",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "snake_case")]
pub enum ProviderAvailability {
    Live,
    Cached,
    Unavailable,
    Error,
}

impl ProviderAvailability {
    pub fn as_str(&self) -> &'static str {
        match self {
            Self::Live => "live",
            Self::Cached => "cached",
            Self::Unavailable => "unavailable",
            Self::Error => "error",
        }
    }
}

#[derive(Debug, Deserialize, Validate, ToSchema)]
pub struct CreateInvestigationRequest {
    #[validate(length(min = 3, max = 160, message = "Title must be 3 to 160 characters"))]
    pub title: String,
    #[validate(length(max = 4000))]
    pub description: Option<String>,
    pub tags: Option<Vec<String>>,
}

#[derive(Debug, Deserialize, Validate, ToSchema)]
pub struct UpdateInvestigationRequest {
    #[validate(length(min = 3, max = 160))]
    pub title: Option<String>,
    #[validate(length(max = 4000))]
    pub description: Option<String>,
    pub status: Option<InvestigationStatus>,
    pub tags: Option<Vec<String>>,
}

#[derive(Debug, Deserialize, Validate, ToSchema)]
pub struct AddEvidenceRequest {
    pub evidence_type: EvidenceType,
    #[validate(length(max = 160))]
    pub source_label: Option<String>,
    #[validate(length(min = 1, max = 100000))]
    pub content: String,
}

#[derive(Debug, Deserialize, Validate, ToSchema)]
pub struct AnalyzeUrlRequest {
    pub investigation_id: Option<Uuid>,
    #[validate(url(message = "Valid HTTP or HTTPS URL required"))]
    pub url: String,
    pub source_label: Option<String>,
}

#[derive(Debug, Deserialize, Validate, ToSchema)]
pub struct AnalyzeMessageRequest {
    pub investigation_id: Option<Uuid>,
    #[validate(length(min = 1, max = 100000))]
    pub content: String,
    pub channel: Option<String>,
    pub headers: Option<String>,
    pub source_label: Option<String>,
}

#[derive(Debug, Deserialize, Validate, ToSchema)]
pub struct AddNoteRequest {
    #[validate(length(min = 1, max = 8000))]
    pub content: String,
}

#[derive(Debug, Serialize, Deserialize, ToSchema)]
pub struct InvestigationSummary {
    pub id: Uuid,
    pub owner_id: Uuid,
    pub title: String,
    pub description: String,
    pub status: String,
    pub overall_risk_level: String,
    pub overall_risk_score: f64,
    pub confidence_level: f64,
    pub risk_summary: serde_json::Value,
    pub tags: Vec<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Serialize, Deserialize, ToSchema)]
pub struct EvidenceRecord {
    pub id: Uuid,
    pub investigation_id: Uuid,
    pub submitted_by: Uuid,
    pub evidence_type: String,
    pub source_label: String,
    pub raw_content: Option<String>,
    pub file_name: Option<String>,
    pub verified_mime_type: Option<String>,
    pub file_size_bytes: Option<i64>,
    pub file_sha256: Option<String>,
    pub provenance: String,
    pub metadata: serde_json::Value,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Serialize, Deserialize, ToSchema)]
pub struct AnalysisJobResponse {
    pub job_id: Uuid,
    pub investigation_id: Uuid,
    pub evidence_id: Option<Uuid>,
    pub job_type: String,
    pub status: String,
    pub progress_percent: i32,
    pub current_stage: String,
    pub error_message: Option<String>,
    pub created_at: DateTime<Utc>,
    pub completed_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Serialize, Deserialize, ToSchema)]
pub struct IndicatorFinding {
    pub indicator_type: IndicatorType,
    pub raw_value: String,
    pub normalized_value: String,
    pub source: String,
    pub confidence: f64,
    pub severity: String,
    pub is_verified: bool,
    pub metadata: serde_json::Value,
}

#[derive(Debug, Serialize, Deserialize, ToSchema)]
pub struct ProviderCheckResult {
    pub provider_name: String,
    pub availability: ProviderAvailability,
    pub verdict: Option<String>,
    pub summary: serde_json::Value,
    pub retrieved_at: DateTime<Utc>,
}

#[derive(Debug, Serialize, Deserialize, ToSchema)]
pub struct RiskCategoryScore {
    pub category: String,
    pub score: f64,
    pub weight: f64,
    pub status: String,
    pub explanation: String,
}

#[derive(Debug, Serialize, Deserialize, ToSchema)]
pub struct RiskAssessmentReport {
    pub overall_risk_level: RiskLevel,
    pub overall_risk_score: f64,
    pub confidence_level: f64,
    pub categories: Vec<RiskCategoryScore>,
    pub positive_indicators: Vec<String>,
    pub negative_indicators: Vec<String>,
    pub missing_evidence: Vec<String>,
    pub explanation: String,
}

#[derive(Debug, Serialize, Deserialize, ToSchema)]
pub struct PaginationQuery {
    pub page: Option<i64>,
    pub per_page: Option<i64>,
    pub status: Option<String>,
}
