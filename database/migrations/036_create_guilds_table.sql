-- Migration: Create guilds table
-- Description: Stores guild data including name, tag, leader, settings, and requirements

CREATE TABLE IF NOT EXISTS guilds (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    tag VARCHAR(10) NOT NULL UNIQUE,
    description TEXT DEFAULT NULL,
    leader_character_id INT UNSIGNED NOT NULL,
    level INT UNSIGNED NOT NULL DEFAULT 1,
    experience INT UNSIGNED NOT NULL DEFAULT 0,
    max_members INT UNSIGNED NOT NULL DEFAULT 100,
    bank_capacity INT UNSIGNED NOT NULL DEFAULT 50,
    requirements_json JSON DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    INDEX idx_guilds_name (name),
    INDEX idx_guilds_tag (tag),
    INDEX idx_guilds_leader (leader_character_id),

    CONSTRAINT fk_guilds_leader FOREIGN KEY (leader_character_id) REFERENCES characters(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
