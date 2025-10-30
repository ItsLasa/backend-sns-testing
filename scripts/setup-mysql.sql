-- MySQL Database Setup for Lanka Sales Buddy
-- Run this script to create the database and user

-- Create database
CREATE DATABASE IF NOT EXISTS lanka_sales_buddy 
CHARACTER SET utf8mb4 
COLLATE utf8mb4_unicode_ci;

-- Create user (replace 'lanka_user' and 'your_password' with your preferred credentials)
CREATE USER IF NOT EXISTS 'lanka_user'@'localhost' IDENTIFIED BY 'your_password';

-- Grant privileges
GRANT ALL PRIVILEGES ON lanka_sales_buddy.* TO 'lanka_user'@'localhost';

-- Flush privileges
FLUSH PRIVILEGES;

-- Use the database
USE lanka_sales_buddy;

-- Show success message
SELECT 'Database lanka_sales_buddy created successfully!' as message;
