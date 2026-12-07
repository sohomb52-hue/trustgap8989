-- TRUSTGAP Initial Relational & Graph Schema
-- Enforces UUID primary keys, foreign-key integrity, and indexed IOC lookups.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Users & Authentication
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT NOT NULL UNIQUE,
    display_name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'investigator', 'admin')),
    email_verified BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    failed_login_attempts INTEGER NOT NULL DEFAULT 0,
    locked_until TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_users_email ON users (LOWER(email));

CREATE TABLE user_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    csrf_token_hash TEXT NOT NULL,
    ip_address TEXT,
    user_agent TEXT,
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_user_sessions_user_id ON user_sessions (user_id);
CREATE INDEX idx_user_sessions_token_hash ON user_sessions (token_hash);
CREATE INDEX idx_user_sessions_expires_at ON user_sessions (expires_at);

CREATE TABLE auth_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    purpose TEXT NOT NULL CHECK (purpose IN ('email_verification', 'password_reset')),
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    consumed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_auth_tokens_hash ON auth_tokens (token_hash);

-- 2. User Settings
CREATE TABLE user_settings (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    default_retention_days INTEGER NOT NULL DEFAULT 90,
    enable_ai_semantic_analysis BOOLEAN NOT NULL DEFAULT TRUE,
    preferred_theme TEXT NOT NULL DEFAULT 'dark' CHECK (preferred_theme IN ('dark', 'light')),
    webhook_notifications_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Investigations
CREATE TABLE investigations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'processing', 'completed', 'requires_review', 'archived')),
    overall_risk_level TEXT NOT NULL DEFAULT 'insufficient_evidence' CHECK (
        overall_risk_level IN ('low', 'moderate', 'high', 'critical', 'insufficient_evidence')
    ),
    overall_risk_score DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    confidence_level DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    risk_summary JSONB NOT NULL DEFAULT '{}'::jsonb,
    tags TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    retention_expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_investigations_owner_status ON investigations (owner_id, status, updated_at DESC);

-- 4. Evidence Artifacts
CREATE TABLE evidence (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    investigation_id UUID NOT NULL REFERENCES investigations(id) ON DELETE CASCADE,
    submitted_by UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    evidence_type TEXT NOT NULL CHECK (
        evidence_type IN ('url', 'message', 'email', 'screenshot', 'document', 'qr_code', 'payment_request')
    ),
    source_label TEXT NOT NULL DEFAULT '',
    raw_content TEXT,
    normalized_content TEXT,
    file_name TEXT,
    declared_mime_type TEXT,
    verified_mime_type TEXT,
    file_size_bytes BIGINT,
    file_sha256 TEXT,
    storage_key TEXT,
    provenance TEXT NOT NULL DEFAULT 'user_provided' CHECK (provenance IN ('user_provided', 'verified', 'inferred')),
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    retention_expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_evidence_investigation ON evidence (investigation_id, created_at ASC);
CREATE INDEX idx_evidence_sha256 ON evidence (file_sha256) WHERE file_sha256 IS NOT NULL;

-- 5. Unified Threat Intelligence & Extracted Indicators
CREATE TABLE threat_intelligence (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    indicator_type TEXT NOT NULL CHECK (
        indicator_type IN (
            'domain', 'url', 'ip_address', 'email', 'phone_number',
            'file_hash', 'certificate', 'brand', 'payment_uri', 'message_pattern'
        )
    ),
    normalized_value TEXT NOT NULL,
    first_seen TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_seen TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    confidence DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    severity TEXT NOT NULL DEFAULT 'info' CHECK (severity IN ('info', 'low', 'moderate', 'high', 'critical')),
    provider_references JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (indicator_type, normalized_value)
);

CREATE INDEX idx_threat_intel_lookup ON threat_intelligence (indicator_type, normalized_value);

CREATE TABLE extracted_indicators (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    investigation_id UUID NOT NULL REFERENCES investigations(id) ON DELETE CASCADE,
    evidence_id UUID NOT NULL REFERENCES evidence(id) ON DELETE CASCADE,
    threat_intel_id UUID REFERENCES threat_intelligence(id) ON DELETE SET NULL,
    indicator_type TEXT NOT NULL CHECK (
        indicator_type IN (
            'domain', 'url', 'ip_address', 'email', 'phone_number',
            'file_hash', 'certificate', 'brand', 'payment_uri', 'message_pattern'
        )
    ),
    raw_value TEXT NOT NULL,
    normalized_value TEXT NOT NULL,
    source TEXT NOT NULL,
    confidence DOUBLE PRECISION NOT NULL DEFAULT 0.5,
    severity TEXT NOT NULL DEFAULT 'info' CHECK (severity IN ('info', 'low', 'moderate', 'high', 'critical')),
    is_verified BOOLEAN NOT NULL DEFAULT FALSE,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    first_seen TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_seen TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_extracted_indicators_investigation ON extracted_indicators (investigation_id);
CREATE INDEX idx_extracted_indicators_normalized ON extracted_indicators (indicator_type, normalized_value);

-- 6. Attack Chain Correlation Graph Edges (PostgreSQL Relational Graph)
CREATE TABLE indicator_relationships (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    investigation_id UUID NOT NULL REFERENCES investigations(id) ON DELETE CASCADE,
    source_node_type TEXT NOT NULL,
    source_node_id UUID NOT NULL,
    source_label TEXT NOT NULL,
    target_node_type TEXT NOT NULL,
    target_node_id UUID NOT NULL,
    target_label TEXT NOT NULL,
    relationship_type TEXT NOT NULL CHECK (
        relationship_type IN (
            'CONTAINS_LINK', 'IMPERSONATES', 'REDIRECTS_TO', 'REFERENCES',
            'SHARES_DOMAIN', 'SHARES_INDICATOR', 'REQUESTS_PAYMENT', 'POSSIBLY_CONNECTED_TO'
        )
    ),
    is_inferred BOOLEAN NOT NULL DEFAULT TRUE,
    confidence DOUBLE PRECISION NOT NULL DEFAULT 0.5,
    source_evidence_id UUID REFERENCES evidence(id) ON DELETE SET NULL,
    rationale TEXT NOT NULL,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (investigation_id, source_node_id, target_node_id, relationship_type)
);

CREATE INDEX idx_indicator_rel_investigation ON indicator_relationships (investigation_id);

-- 7. Async Analysis Jobs & Results
CREATE TABLE analysis_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    investigation_id UUID NOT NULL REFERENCES investigations(id) ON DELETE CASCADE,
    evidence_id UUID REFERENCES evidence(id) ON DELETE CASCADE,
    requested_by UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    job_type TEXT NOT NULL CHECK (job_type IN ('url', 'message', 'file', 'qr', 'correlation', 'report')),
    status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'running', 'completed', 'failed')),
    progress_percent INTEGER NOT NULL DEFAULT 0 CHECK (progress_percent >= 0 AND progress_percent <= 100),
    current_stage TEXT NOT NULL DEFAULT 'queued',
    error_message TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ
);

CREATE INDEX idx_analysis_jobs_investigation ON analysis_jobs (investigation_id, created_at DESC);
CREATE INDEX idx_analysis_jobs_status ON analysis_jobs (status);

CREATE TABLE analysis_results (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    job_id UUID NOT NULL UNIQUE REFERENCES analysis_jobs(id) ON DELETE CASCADE,
    investigation_id UUID NOT NULL REFERENCES investigations(id) ON DELETE CASCADE,
    evidence_id UUID REFERENCES evidence(id) ON DELETE CASCADE,
    analysis_type TEXT NOT NULL,
    summary TEXT NOT NULL,
    risk_level TEXT NOT NULL CHECK (risk_level IN ('low', 'moderate', 'high', 'critical', 'insufficient_evidence')),
    confidence DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    findings JSONB NOT NULL DEFAULT '[]'::jsonb,
    category_scores JSONB NOT NULL DEFAULT '{}'::jsonb,
    recommended_actions JSONB NOT NULL DEFAULT '[]'::jsonb,
    limitations JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_analysis_results_investigation ON analysis_results (investigation_id, created_at DESC);

-- 8. External Provider Provenance & Caching
CREATE TABLE provider_results (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    analysis_result_id UUID REFERENCES analysis_results(id) ON DELETE CASCADE,
    indicator_type TEXT NOT NULL,
    normalized_value TEXT NOT NULL,
    provider_name TEXT NOT NULL,
    availability_status TEXT NOT NULL CHECK (availability_status IN ('live', 'cached', 'unavailable', 'error')),
    verdict TEXT,
    raw_summary JSONB NOT NULL DEFAULT '{}'::jsonb,
    retrieved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX idx_provider_results_cache ON provider_results (provider_name, indicator_type, normalized_value, expires_at DESC);

-- 9. Investigation Timeline, Notes & Reports
CREATE TABLE investigation_timeline (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    investigation_id UUID NOT NULL REFERENCES investigations(id) ON DELETE CASCADE,
    actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
    event_type TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    provenance TEXT NOT NULL DEFAULT 'system' CHECK (provenance IN ('user_provided', 'verified', 'inferred', 'system')),
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_timeline_investigation ON investigation_timeline (investigation_id, occurred_at ASC);

CREATE TABLE investigation_notes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    investigation_id UUID NOT NULL REFERENCES investigations(id) ON DELETE CASCADE,
    author_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE investigation_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    investigation_id UUID NOT NULL REFERENCES investigations(id) ON DELETE CASCADE,
    generated_by UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    format TEXT NOT NULL CHECK (format IN ('json', 'pdf')),
    report_json JSONB,
    pdf_bytes BYTEA,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Audit Logs & API Usage
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
    action TEXT NOT NULL,
    resource_type TEXT NOT NULL,
    resource_id UUID,
    outcome TEXT NOT NULL CHECK (outcome IN ('success', 'denied', 'failure')),
    ip_address TEXT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_logs_actor ON audit_logs (actor_id, created_at DESC);

CREATE TABLE api_usage (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    provider_name TEXT NOT NULL,
    endpoint TEXT NOT NULL,
    status_code INTEGER,
    duration_ms INTEGER,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
