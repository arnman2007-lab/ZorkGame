-- Migration: Create auction_listings table
-- Description: Stores auction house listings for player-to-player item sales
-- Supports bidding, buyout prices, and expiration

CREATE TABLE IF NOT EXISTS auction_listings (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    seller_id INT UNSIGNED NOT NULL,
    item_id INT UNSIGNED NOT NULL,
    quantity INT UNSIGNED NOT NULL DEFAULT 1,
    starting_bid_copper INT UNSIGNED NOT NULL,
    current_bid_copper INT UNSIGNED DEFAULT NULL,
    buyout_price_copper INT UNSIGNED DEFAULT NULL,
    current_bidder_id INT UNSIGNED DEFAULT NULL,
    status ENUM('active', 'sold', 'expired', 'cancelled') NOT NULL DEFAULT 'active',
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    INDEX idx_seller_id (seller_id),
    INDEX idx_item_id (item_id),
    INDEX idx_current_bidder_id (current_bidder_id),
    INDEX idx_status (status),
    INDEX idx_expires_at (expires_at),
    INDEX idx_status_expires (status, expires_at),

    CONSTRAINT fk_auction_seller FOREIGN KEY (seller_id) REFERENCES characters(id) ON DELETE CASCADE,
    CONSTRAINT fk_auction_item FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE,
    CONSTRAINT fk_auction_bidder FOREIGN KEY (current_bidder_id) REFERENCES characters(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
