-- Migration: Add performance indexes on frequently queried columns
-- Description: Adds composite indexes for common query patterns involving
--              user_id, character_id, and location_id to improve JOIN performance

-- Composite index: inventory by character + equipped status (for loading equipped items)
CREATE INDEX idx_inventory_character_equipped ON inventory(character_id, equipped);

-- Composite index: character_quests by character + status (for finding active quests)
CREATE INDEX idx_character_quests_character_status ON character_quests(character_id, status);

-- Composite index: chat_log by location + timestamp (for chat history by location)
CREATE INDEX idx_chat_log_location_timestamp ON chat_log(location_id, timestamp);

-- Composite index: location_items by location + expires_at (for unexpired items in room)
CREATE INDEX idx_location_items_location_expires ON location_items(location_id, expires_at);

-- Composite index: auction_listings by status + expires_at (for browsing active auctions)
CREATE INDEX idx_auction_status_expires ON auction_listings(status, expires_at);

-- Composite index: skills by character + skill_name (for fast skill lookup per character)
CREATE INDEX idx_skills_character_name ON skills(character_id, skill_name);

-- Composite index: characters by user_id + id (for listing a user's characters efficiently)
CREATE INDEX idx_characters_user_id_id ON characters(user_id, id);
