-- Migration: 046_create_world_events_table.sql
-- Description: Create world_event_templates and world_events tables
--              for the random world events system.
--              Templates define the pool of possible random events;
--              instances record active and historical occurrences.
-- Created: 2026-03-14

-- World event templates: the pool of random events that can be triggered
CREATE TABLE IF NOT EXISTS world_event_templates (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    event_type VARCHAR(50) NOT NULL COMMENT 'Type: invasion, weather, double_xp, festival, raid_boss, merchant, plague, blessing, custom',
    name VARCHAR(100) NOT NULL,
    description TEXT NOT NULL,
    duration_ms BIGINT UNSIGNED NOT NULL DEFAULT 3600000 COMMENT 'Default duration in milliseconds (1 hour)',
    effects_json JSON NULL COMMENT 'Gameplay effects: xpMultiplier, dropRateModifier, goldModifier, etc.',
    affected_regions_json JSON NULL COMMENT 'Array of region IDs, NULL = global event',
    metadata_json JSON NULL COMMENT 'Extra event-specific configuration',
    trigger_weight INT UNSIGNED NOT NULL DEFAULT 10 COMMENT 'Relative probability weight for random selection (higher = more likely)',
    min_player_count INT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Minimum online players needed to trigger',
    max_concurrent INT UNSIGNED NOT NULL DEFAULT 1 COMMENT 'Max simultaneous active instances of this template',
    cooldown_ms BIGINT UNSIGNED NOT NULL DEFAULT 86400000 COMMENT 'Minimum ms between activations (default: 24 hours)',
    is_seasonal BOOLEAN NOT NULL DEFAULT FALSE COMMENT 'True if only available during a specific season',
    season VARCHAR(20) NULL COMMENT 'Season name (spring, summer, autumn, winter) when is_seasonal = true',
    is_active BOOLEAN NOT NULL DEFAULT TRUE COMMENT 'Whether this template is enabled for random selection',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (id),
    INDEX idx_template_type (event_type),
    INDEX idx_template_weight (trigger_weight),
    INDEX idx_template_seasonal (is_seasonal, season),
    INDEX idx_template_active (is_active),
    INDEX idx_template_min_players (min_player_count)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
COMMENT='Templates defining the pool of possible random world events';

-- World event instances: active and historical event occurrences
CREATE TABLE IF NOT EXISTS world_events (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    template_id INT UNSIGNED NULL COMMENT 'Source template ID, NULL for manually created events',
    event_type VARCHAR(50) NOT NULL COMMENT 'Type: invasion, weather, double_xp, festival, etc.',
    name VARCHAR(100) NOT NULL,
    description TEXT NOT NULL,
    state VARCHAR(20) NOT NULL DEFAULT 'scheduled' COMMENT 'State: scheduled, active, ending, completed, cancelled',
    start_time BIGINT UNSIGNED NOT NULL COMMENT 'Unix timestamp (ms) when event starts',
    end_time BIGINT UNSIGNED NOT NULL COMMENT 'Unix timestamp (ms) when event ends',
    duration_ms BIGINT UNSIGNED NOT NULL COMMENT 'Total duration in milliseconds',
    effects_json JSON NULL COMMENT 'Gameplay effects applied while event is active',
    affected_regions_json JSON NULL COMMENT 'Array of affected region IDs, NULL = global',
    metadata_json JSON NULL COMMENT 'Extra event data (boss id, merchant items, etc.)',
    cancel_reason VARCHAR(255) NULL COMMENT 'Reason for cancellation if state = cancelled',
    completed_at BIGINT UNSIGNED NULL COMMENT 'Unix timestamp (ms) when event was completed',
    cancelled_at BIGINT UNSIGNED NULL COMMENT 'Unix timestamp (ms) when event was cancelled',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (id),
    FOREIGN KEY (template_id) REFERENCES world_event_templates(id) ON DELETE SET NULL,
    INDEX idx_event_type (event_type),
    INDEX idx_event_state (state),
    INDEX idx_event_start (start_time),
    INDEX idx_event_end (end_time),
    INDEX idx_event_active (state, end_time),
    INDEX idx_event_template (template_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
COMMENT='Active and historical world event instances';
