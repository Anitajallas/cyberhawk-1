-- Create Evidence Table
CREATE TABLE IF NOT EXISTS evidence (
    id VARCHAR(50) PRIMARY KEY,
    case_id VARCHAR(50) NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
    investigation_id VARCHAR(50) REFERENCES investigations(id) ON DELETE SET NULL, -- Optional link to specific investigation
    created_by INTEGER REFERENCES users(id),
    title VARCHAR(255) NOT NULL,
    type VARCHAR(50) DEFAULT 'general', -- 'document', 'image', 'link', 'note', 'device'
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Add evidence_count to case_ai_analyses if it doesn't exist
ALTER TABLE case_ai_analyses ADD COLUMN IF NOT EXISTS evidence_count INTEGER DEFAULT 0;
