-- Migration: Add Case Files functionality
-- This allows grouping multiple investigations into case files

-- Create cases table
CREATE TABLE IF NOT EXISTS cases (
    id VARCHAR PRIMARY KEY,
    case_number VARCHAR UNIQUE NOT NULL,
    title VARCHAR NOT NULL,
    description TEXT,
    primary_subject VARCHAR NOT NULL,
    status VARCHAR DEFAULT 'OPEN',
    created_by INTEGER REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create junction table linking cases to investigations
CREATE TABLE IF NOT EXISTS case_investigations (
    id SERIAL PRIMARY KEY,
    case_id VARCHAR REFERENCES cases(id) ON DELETE CASCADE,
    investigation_id VARCHAR REFERENCES investigations(id) ON DELETE CASCADE,
    added_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    notes TEXT,
    UNIQUE(case_id, investigation_id)
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_cases_created_by ON cases(created_by);
CREATE INDEX IF NOT EXISTS idx_cases_status ON cases(status);
CREATE INDEX IF NOT EXISTS idx_case_investigations_case_id ON case_investigations(case_id);
CREATE INDEX IF NOT EXISTS idx_case_investigations_investigation_id ON case_investigations(investigation_id);

-- Add comment for documentation
COMMENT ON TABLE cases IS 'Case files that group multiple investigations together';
COMMENT ON TABLE case_investigations IS 'Junction table linking cases with their investigations';
