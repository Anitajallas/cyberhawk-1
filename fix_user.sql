INSERT INTO users (email, hashed_password, role) 
VALUES ('anitajallas+24@gmail.com', '$2b$12$3ZolVualGhAgCdfyfAh5euGjnMaTppnwCyA5a8kgnR7jD0QCoqS8G', 'admin') 
ON CONFLICT (email) DO UPDATE SET hashed_password = EXCLUDED.hashed_password;
