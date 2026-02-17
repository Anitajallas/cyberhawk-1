-- AI Case Analysis History Table
-- Stores a complete version history of all AI analyses run on cases
-- Each analysis is immutable once created for audit trail purposes

CREATE TABLE IF NOT EXISTS case_ai_analyses (
    id SERIAL PRIMARY KEY,
    case_id VARCHAR REFERENCES cases(id) ON DELETE CASCADE,
    
    -- Analysis Content
    analysis_data JSONB NOT NULL,
    
    -- Audit Trail
    created_by INTEGER REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Investigation Snapshot (for record keeping)
    investigation_count INTEGER NOT NULL,
    investigation_ids TEXT[] NOT NULL,  -- Array of investigation IDs analyzed
    
    -- Status tracking
    status VARCHAR DEFAULT 'COMPLETED',  -- QUEUED, PROCESSING, COMPLETED, FAILED
    error_message TEXT
);

-- Index for fast lookups by case
CREATE INDEX IF NOT EXISTS idx_case_ai_analyses_case_id ON case_ai_analyses(case_id);
CREATE INDEX IF NOT EXISTS idx_case_ai_analyses_created_at ON case_ai_analyses(created_at DESC);

-- Migrate existing ai_analysis data from cases table (if any)
-- This preserves any existing analyses before the migration
INSERT INTO case_ai_analyses (case_id, analysis_data, created_at, investigation_count, investigation_ids, created_by)
SELECT 
    id as case_id,
    ai_analysis as analysis_data,
    COALESCE(ai_analysis_timestamp, NOW()) as created_at,
    0 as investigation_count,  -- Unknown for legacy data
    ARRAY[]::TEXT[] as investigation_ids,  -- Unknown for legacy data
    created_by
FROM cases
WHERE ai_analysis IS NOT NULL
ON CONFLICT DO NOTHING;

-- Note: We keep the old columns on cases table for now to avoid breaking existing queries
-- They can be dropped later after confirming the migration works
-- ALTER TABLE cases DROP COLUMN ai_analysis;
-- ALTER TABLE cases DROP COLUMN ai_analysis_timestamp;
