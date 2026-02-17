ALTER TABLE users ADD COLUMN role VARCHAR(50) DEFAULT 'ANALYST';
-- Update existing user(s) to be SENIOR_ANALYST so they can test features
UPDATE users SET role = 'SENIOR_ANALYST';
