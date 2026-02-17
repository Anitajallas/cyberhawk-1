-- Add case assignment functionality
-- This migration adds assigned_to column to support case assignment

-- Add assigned_to column (nullable for backward compatibility)
ALTER TABLE cases 
ADD COLUMN IF NOT EXISTS assigned_to INTEGER REFERENCES users(id) ON DELETE SET NULL;

-- Create index for performance
CREATE INDEX IF NOT EXISTS idx_cases_assigned_to ON cases(assigned_to);

-- Add comments for documentation
COMMENT ON COLUMN cases.assigned_to IS 'User ID of analyst assigned to this case. NULL if unassigned or self-assigned to creator.';
