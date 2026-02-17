-- Ensure Default User Always Exists
-- Email: anitajallas+24@gmail.com
-- Password: Jallas@1234
-- This is idempotent and safe to run multiple times

INSERT INTO users (email, hashed_password, role, created_at)
VALUES (
    'anitajallas+24@gmail.com',
    '$2b$12$3ZolVualGhAgCdfyfAh5euGjnMaTppnwCyA5a8kgnR7jD0QCoqS8G',
    'admin',
    NOW()
)
ON CONFLICT (email) DO NOTHING;

SELECT 'User created/verified: ' || email || ' (Role: ' || role || ')' as status 
FROM users 
WHERE email = 'anitajallas+24@gmail.com';
