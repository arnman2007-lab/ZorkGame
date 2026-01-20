-- Migration: Create admin_users table
-- Description: Stores admin user permissions and access control
-- Tracks which users have administrative privileges

CREATE TABLE IF NOT EXISTS admin_users (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    permissions_json JSON DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    -- Foreign key to users table
    CONSTRAINT fk_admin_users_user_id FOREIGN KEY (user_id)
        REFERENCES users(id) ON DELETE CASCADE,

    -- Ensure one admin entry per user
    UNIQUE KEY unique_admin_user (user_id),

    -- Index for user lookup
    INDEX idx_admin_users_user_id (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
