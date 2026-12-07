pub mod analysis;
pub mod auth;
pub mod intelligence;
pub mod investigations;

use crate::database::check_pg_health;
use crate::middleware::AppState;
use axum::{
    extract::State,
    http::{header, HeaderValue, Method, StatusCode},
    routing::{delete, get, patch, post},
    Json, Router,
};
use serde_json::json;
use tower_http::{
    cors::CorsLayer,
    limit::RequestBodyLimitLayer,
    set_header::SetResponseHeaderLayer,
    trace::TraceLayer,
};
use utoipa::OpenApi;

#[derive(OpenApi)]
#[openapi(
    paths(
        auth::register,
        auth::login,
        auth::logout,
        auth::me,
    ),
    components(schemas(
        crate::models::RegisterRequest,
        crate::models::LoginRequest,
        crate::models::AuthSessionResponse,
        crate::models::UserPublic,
        crate::models::UserRole,
        crate::models::CreateInvestigationRequest,
        crate::models::UpdateInvestigationRequest,
        crate::models::InvestigationSummary,
        crate::models::AnalyzeUrlRequest,
        crate::models::AnalyzeMessageRequest,
        crate::models::AnalysisJobResponse,
        crate::errors::ErrorResponseBody,
        crate::errors::ErrorDetail,
    )),
    info(
        title = "TRUSTGAP API",
        version = "1.0.0",
        description = "TRUSTGAP Cybersecurity Investigation and Attack-Chain Reconstruction REST API"
    )
)]
pub struct ApiDoc;

pub async fn health_check(State(state): State<AppState>) -> (StatusCode, Json<serde_json::Value>) {
    let db_ok = check_pg_health(&state.db).await;
    let status = if db_ok {
        StatusCode::OK
    } else {
        StatusCode::SERVICE_UNAVAILABLE
    };
    (
        status,
        Json(json!({
            "service": "trustgap-backend",
            "status": if db_ok { "healthy" } else { "degraded" },
            "database": if db_ok { "connected" } else { "unreachable" }
        })),
    )
}

pub async fn openapi_spec() -> Json<utoipa::openapi::OpenApi> {
    Json(ApiDoc::openapi())
}

pub fn build_router(state: AppState) -> Router {
    let allowed_origins: Vec<HeaderValue> = state
        .config
        .allowed_origins
        .iter()
        .filter_map(|o| HeaderValue::from_str(o).ok())
        .collect();

    let cors = CorsLayer::new()
        .allow_origin(allowed_origins)
        .allow_methods([
            Method::GET,
            Method::POST,
            Method::PATCH,
            Method::DELETE,
            Method::OPTIONS,
        ])
        .allow_headers([
            header::CONTENT_TYPE,
            header::AUTHORIZATION,
            header::HeaderName::from_static("x-csrf-token"),
        ])
        .allow_credentials(true);

    let api_v1 = Router::new()
        .route("/health", get(health_check))
        .route("/openapi.json", get(openapi_spec))
        // Auth
        .route("/auth/register", post(auth::register))
        .route("/auth/login", post(auth::login))
        .route("/auth/logout", post(auth::logout))
        .route("/auth/me", get(auth::me).patch(auth::update_me))
        .route("/auth/password-reset/request", post(auth::request_password_reset))
        .route("/auth/password-reset/confirm", post(auth::confirm_password_reset))
        // Investigations
        .route(
            "/investigations",
            post(investigations::create_investigation).get(investigations::list_investigations),
        )
        .route(
            "/investigations/:id",
            get(investigations::get_investigation)
                .patch(investigations::update_investigation)
                .delete(investigations::delete_investigation),
        )
        .route(
            "/investigations/:id/evidence",
            post(investigations::add_evidence).get(investigations::list_evidence),
        )
        .route("/overview", get(investigations::get_overview))
        .route("/evidence", get(investigations::list_all_evidence))
        .route("/evidence/:id", delete(investigations::delete_evidence))
        .route("/investigations/:id/graph", get(investigations::get_investigation_graph))
        .route("/investigations/:id/timeline", get(investigations::get_investigation_timeline))
        .route("/investigations/:id/notes", post(investigations::add_note))
        .route("/investigations/:id/report", post(investigations::generate_report))
        .route("/reports", get(investigations::list_reports))
        .route("/reports/:id", get(investigations::get_report))
        // Analysis
        .route("/analyze/url", post(analysis::analyze_url))
        .route("/analyze/message", post(analysis::analyze_message))
        .route("/analyze/file", post(analysis::analyze_file))
        .route("/analyze/qr", post(analysis::analyze_qr))
        .route("/analysis/:id", get(analysis::get_analysis_result))
        .route("/analysis/:id/status", get(analysis::get_analysis_job_status))
        // Threat Intelligence
        .route("/intelligence/indicators/:id", get(intelligence::get_indicator_detail))
        .route("/intelligence/search", get(intelligence::search_indicators));

    Router::new()
        .route("/health", get(health_check))
        .nest("/api/v1", api_v1)
        .layer(RequestBodyLimitLayer::new(state.config.max_upload_bytes + 65_536))
        .layer(SetResponseHeaderLayer::if_not_present(
            header::X_CONTENT_TYPE_OPTIONS,
            HeaderValue::from_static("nosniff"),
        ))
        .layer(SetResponseHeaderLayer::if_not_present(
            header::REFERRER_POLICY,
            HeaderValue::from_static("strict-origin-when-cross-origin"),
        ))
        .layer(cors)
        .layer(TraceLayer::new_for_http())
        .with_state(state)
}
