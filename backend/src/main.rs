use std::net::SocketAddr;
use std::sync::Arc;
use std::time::Duration;
use tokio::net::TcpListener;
use tracing_subscriber::{layer::SubscriberExt, util::SubscriberInitExt};
use trustgap_backend::{
    config::AppConfig,
    database::{init_pg_pool, init_redis_client, run_migrations},
    middleware::AppState,
    routes::build_router,
    security::InMemoryRateLimiter,
};

#[tokio::main]
async fn main() {
    tracing_subscriber::registry()
        .with(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| "trustgap_backend=info,tower_http=info".into()),
        )
        .with(tracing_subscriber::fmt::layer().json())
        .init();

    let config = AppConfig::from_env().expect("Failed to load configuration");

    let db = init_pg_pool(&config)
        .await
        .expect("Failed to connect to PostgreSQL");

    run_migrations(&db)
        .await
        .expect("Failed to run SQLx PostgreSQL migrations");

    let redis = init_redis_client(&config).await;

    let http_client = reqwest::Client::builder()
        .redirect(reqwest::redirect::Policy::none())
        .timeout(Duration::from_secs(12))
        .connect_timeout(Duration::from_secs(5))
        .user_agent("TRUSTGAP-Backend/0.1")
        .build()
        .expect("Failed to build HTTP client");

    let state = AppState {
        login_limiter: Arc::new(InMemoryRateLimiter::new(
            config.login_rate_limit_max,
            config.login_rate_limit_window_secs,
        )),
        api_limiter: Arc::new(InMemoryRateLimiter::new(120, 60)),
        config: config.clone(),
        db,
        redis,
        http_client,
    };

    let app = build_router(state);
    let addr: SocketAddr = format!("{}:{}", config.host, config.port)
        .parse()
        .expect("Invalid bind address");

    tracing::info!(%addr, "Starting TRUSTGAP Rust API server");
    let listener = TcpListener::bind(addr)
        .await
        .expect("Failed to bind TCP listener");

    axum::serve(listener, app)
        .with_graceful_shutdown(shutdown_signal())
        .await
        .expect("Server terminated with error");
}

async fn shutdown_signal() {
    let ctrl_c = async {
        let _ = tokio::signal::ctrl_c().await;
    };

    #[cfg(unix)]
    let terminate = async {
        if let Ok(mut sig) =
            tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate())
        {
            sig.recv().await;
        }
    };

    #[cfg(not(unix))]
    let terminate = std::future::pending::<()>();

    tokio::select! {
        _ = ctrl_c => {},
        _ = terminate => {},
    }
    tracing::info!("Graceful shutdown signal received");
}
