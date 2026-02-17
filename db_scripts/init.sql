# Database Initialization Script
# This SQL script runs automatically when the Postgres container starts for the first time.

-- Create the 'users' table to store analyst accounts
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    hashed_password VARCHAR(255) NOT NULL,
    role VARCHAR(50) DEFAULT 'analyst',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create the 'investigations' table to log search history
CREATE TABLE IF NOT EXISTS investigations (
    id VARCHAR(50) PRIMARY KEY, -- Changed to VARCHAR for UUID
    user_id INTEGER REFERENCES users(id),
    query_type VARCHAR(50) NOT NULL,  -- e.g., 'phone', 'nin', 'nuban'
    query_value VARCHAR(255) NOT NULL, -- e.g., '08031234567'
    status VARCHAR(50) DEFAULT 'PENDING', -- PENDING, COMPLETED, FAILED
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create the 'results' table to store JSON outcome from n8n
CREATE TABLE IF NOT EXISTS results (
    id SERIAL PRIMARY KEY,
    investigation_id VARCHAR(50) REFERENCES investigations(id), -- Match UUID type
    raw_data JSONB,  -- Stores the full flexible JSON response from n8n
    risk_score INTEGER, -- 0-100
    summary TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Seed a default admin user (Password: Jallas@1234)
-- Ideally, we hash this in the application, but for initial setup we can insert a pre-hashed string.
-- This hash corresponds to 'Jallas@1234' using bcrypt
INSERT INTO users (email, hashed_password, role) 
VALUES ('anitajallas+24@gmail.com', '$2b$12$3ZolVualGhAgCdfyfAh5euGjnMaTppnwCyA5a8kgnR7jD0QCoqS8G', 'admin')
ON CONFLICT (email) DO NOTHING;
