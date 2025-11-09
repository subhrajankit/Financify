-- PostgreSQL Database Setup Script for Financify
-- Run this script in PostgreSQL (using pgAdmin or psql)

-- Create database if it doesn't exist
-- Note: You cannot use IF NOT EXISTS in CREATE DATABASE in PostgreSQL
-- So if the database already exists, you'll get an error (which is fine)

-- Connect to PostgreSQL first, then run:
CREATE DATABASE financify
    WITH 
    OWNER = postgres
    ENCODING = 'UTF8'
    LC_COLLATE = 'en_US.utf8'
    LC_CTYPE = 'en_US.utf8'
    TABLESPACE = pg_default
    CONNECTION LIMIT = -1;

-- Grant privileges (optional, if using a different user)
-- GRANT ALL PRIVILEGES ON DATABASE financify TO postgres;

-- Verify database creation
-- \l (in psql) or check in pgAdmin to see if 'financify' database exists

