use crate::config::AppConfig;
use sqlx::{postgres::PgPoolOptions, PgPool};
use std::time::Duration;

pub async fn init_pg_pool(config: &AppConfig) -> Result<PgPool, sqlx::Error> {
    PgPoolOptions::new()
        .max_connections(config.database_max_connections)
        .acquire_timeout(Duration::from_secs(10))
        .idle_timeout(Duration::from_secs(300))
        .connect(&config.database_url)
        .await
}

pub async fn run_migrations(pool: &PgPool) -> Result<(), sqlx::migrate::MigrateError> {
    sqlx::migrate!("./migrations").run(pool).await
}

pub async fn check_pg_health(pool: &PgPool) -> bool {
    sqlx::query_scalar::<_, i32>("SELECT 1")
        .fetch_one(pool)
        .await
        .is_ok()
}

pub async fn init_redis_client(config: &AppConfig) -> Option<redis::Client> {
    let url = config.redis_url.as_deref()?;
    match redis::Client::open(url) {
        Ok(client) => Some(client),
        Err(err) => {
            tracing::warn!(error = %err, "Optional Redis initialization failed; continuing without Redis");
            None
        }
    }
}
