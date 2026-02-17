-- Add AI Analysis field to cases table
-- This stores the AI-generated analysis of all investigations in a case

ALTER TABLE cases 
ADD COLUMN ai_analysis JSONB DEFAULT NULL,
ADD COLUMN ai_analysis_timestamp TIMESTAMP WITH TIME ZONE DEFAULT NULL;

COMMENT ON COLUMN cases.ai_analysis IS 'AI-generated analysis of all case investigations';
COMMENT ON COLUMN cases.ai_analysis_timestamp IS 'When the AI analysis was last generated';
