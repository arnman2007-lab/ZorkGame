-- Special Connections Table
-- Stores non-standard exits between locations (e.g., "enter cave", "climb ladder", "open door")
-- These differ from regular exits which use compass directions (n, s, e, w, etc.)
-- and from portals which are bidirectional named locations

CREATE TABLE IF NOT EXISTS special_connections (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    location_id INT UNSIGNED NOT NULL,
    target_location_id INT UNSIGNED NOT NULL,
    command VARCHAR(50) NOT NULL,           -- The command trigger (e.g., "enter", "climb", "open")
    keyword VARCHAR(100) NOT NULL,          -- The keyword/object (e.g., "cave", "ladder", "door")
    display_name VARCHAR(200) NOT NULL,     -- How exit is shown to player (e.g., "Enter the dark cave")
    description TEXT,                       -- Optional description when using the connection
    is_hidden BOOLEAN NOT NULL DEFAULT FALSE, -- Hidden connections require discovery
    is_one_way BOOLEAN NOT NULL DEFAULT TRUE, -- One-way by default (unlike regular exits)
    requires_item_id INT UNSIGNED DEFAULT NULL, -- Item required to use connection
    requires_skill VARCHAR(100) DEFAULT NULL,   -- Skill required (e.g., "climbing", "lockpicking")
    requires_skill_level INT UNSIGNED DEFAULT NULL, -- Minimum skill level required
    requires_quest_id INT UNSIGNED DEFAULT NULL,    -- Quest that must be completed
    success_message TEXT,                   -- Message shown on successful use
    failure_message TEXT,                   -- Message shown when requirements not met
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (location_id) REFERENCES locations(id) ON DELETE CASCADE,
    FOREIGN KEY (target_location_id) REFERENCES locations(id) ON DELETE CASCADE,
    FOREIGN KEY (requires_item_id) REFERENCES items(id) ON DELETE SET NULL,
    FOREIGN KEY (requires_quest_id) REFERENCES quests(id) ON DELETE SET NULL,

    -- Unique constraint: one command+keyword combination per location
    UNIQUE KEY unique_connection (location_id, command, keyword),

    -- Indexes for common queries
    INDEX idx_location_id (location_id),
    INDEX idx_target_location_id (target_location_id),
    INDEX idx_command (command),
    INDEX idx_hidden (is_hidden)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
