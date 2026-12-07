use std::env;

#[derive(Clone, Debug)]
pub struct AppConfig {
    pub host: String,
    pub port: u16,
    pub environment: String,
    pub database_url: String,
    pub database_max_connections: u32,
    pub redis_url: Option<String>,
    pub session_ttl_hours: i64,
    pub cookie_secure: bool,
    pub cookie_samesite: String,
    pub allowed_origins: Vec<String>,
    pub max_upload_bytes: usize,
    pub evidence_retention_days: i64,
    pub login_rate_limit_max: u32,
    pub login_rate_limit_window_secs: u64,
    pub google_safe_browsing_api_key: Option<String>,
    pub virustotal_api_key: Option<String>,
    pub urlhaus_auth_key: Option<String>,
    pub gemini_api_key: Option<String>,
    pub gemini_model: String,
    pub tesseract_cmd: String,
    pub storage_dir: String,
}

impl AppConfig {
    pub fn from_env() -> Result<Self, String> {
        let _ = dotenvy::dotenv();

        let host = env::var("HOST").unwrap_or_else(|_| "0.0.0.0".to_string());
        let port = env::var("PORT")
            .unwrap_or_else(|_| "8080".to_string())
            .parse::<u16>()
            .map_err(|e| format!("Invalid PORT: {e}"))?;
        let environment = env::var("ENVIRONMENT").unwrap_or_else(|_| "development".to_string());

        let database_url = env::var("DATABASE_URL")
            .map_err(|_| "DATABASE_URL environment variable is required".to_string())?;
        let database_max_connections = env::var("DATABASE_MAX_CONNECTIONS")
            .unwrap_or_else(|_| "20".to_string())
            .parse::<u32>()
            .map_err(|e| format!("Invalid DATABASE_MAX_CONNECTIONS: {e}"))?;

        let redis_url = env::var("REDIS_URL")
            .ok()
            .map(|v| v.trim().to_string())
            .filter(|v| !v.is_empty());

        let session_ttl_hours = env::var("SESSION_TTL_HOURS")
            .unwrap_or_else(|_| "24".to_string())
            .parse::<i64>()
            .unwrap_or(24)
            .max(1);

        let cookie_secure = env::var("COOKIE_SECURE")
            .map(|v| v.eq_ignore_ascii_case("true"))
            .unwrap_or_else(|_| environment == "production");

        let cookie_samesite = env::var("COOKIE_SAMESITE").unwrap_or_else(|_| "Lax".to_string());

        let allowed_origins = env::var("ALLOWED_ORIGINS")
            .unwrap_or_else(|_| "http://localhost:3000,http://127.0.0.1:3000".to_string())
            .split(',')
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty())
            .collect();

        let max_upload_bytes = env::var("MAX_UPLOAD_BYTES")
            .unwrap_or_else(|_| "10485760".to_string())
            .parse::<usize>()
            .unwrap_or(10 * 1024 * 1024);

        let evidence_retention_days = env::var("EVIDENCE_RETENTION_DAYS")
            .unwrap_or_else(|_| "90".to_string())
            .parse::<i64>()
            .unwrap_or(90)
            .max(1);

        let login_rate_limit_max = env::var("LOGIN_RATE_LIMIT_MAX")
            .unwrap_or_else(|_| "10".to_string())
            .parse::<u32>()
            .unwrap_or(10);

        let login_rate_limit_window_secs = env::var("LOGIN_RATE_LIMIT_WINDOW_SECS")
            .unwrap_or_else(|_| "300".to_string())
            .parse::<u64>()
            .unwrap_or(300);

        Ok(Self {
            host,
            port,
            environment,
            database_url,
            database_max_connections,
            redis_url,
            session_ttl_hours,
            cookie_secure,
            cookie_samesite,
            allowed_origins,
            max_upload_bytes,
            evidence_retention_days,
            login_rate_limit_max,
            login_rate_limit_window_secs,
            google_safe_browsing_api_key: optional_non_empty("GOOGLE_SAFE_BROWSING_API_KEY"),
            virustotal_api_key: optional_non_empty("VIRUSTOTAL_API_KEY"),
            urlhaus_auth_key: optional_non_empty("URLHAUS_AUTH_KEY"),
            gemini_api_key: optional_non_empty("GEMINI_API_KEY"),
            gemini_model: env::var("GEMINI_MODEL")
                .unwrap_or_else(|_| "gemini-4-hydrogen".to_string()),
            tesseract_cmd: env::var("TESSERACT_CMD").unwrap_or_else(|_| "tesseract".to_string()),
            storage_dir: env::var("STORAGE_DIR").unwrap_or_else(|_| "./data/evidence".to_string()),
        })
    }
}

fn optional_non_empty(key: &str) -> Option<String> {
    env::var(key)
        .ok()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty() && !s.starts_with("MY_"))
}
