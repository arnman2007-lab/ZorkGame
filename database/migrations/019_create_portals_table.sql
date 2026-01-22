-- Migration: Create portals table
-- Description: Defines portal connections between two locations (bidirectional teleportation)

CREATE TABLE IF NOT EXISTS portals (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    location1_id INT UNSIGNED NOT NULL,
    location2_id INT UNSIGNED NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    requires_item_id INT UNSIGNED DEFAULT NULL,
    requires_level INT UNSIGNED DEFAULT NULL,
    requires_quest_id INT UNSIGNED DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (location1_id) REFERENCES locations(id) ON DELETE CASCADE,
    FOREIGN KEY (location2_id) REFERENCES locations(id) ON DELETE CASCADE,
    FOREIGN KEY (requires_item_id) REFERENCES items(id) ON DELETE SET NULL,
    FOREIGN KEY (requires_quest_id) REFERENCES quests(id) ON DELETE SET NULL,
    UNIQUE KEY unique_portal_pair (location1_id, location2_id),
    INDEX idx_location1 (location1_id),
    INDEX idx_location2 (location2_id),
    INDEX idx_active (is_active),
    INDEX idx_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
