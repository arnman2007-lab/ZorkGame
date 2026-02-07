-- Migration: Add fee columns to auction_listings table
-- Description: Adds columns to track listing fees and sales fees (commissions)
-- listing_fee_copper: Fee paid upfront when creating listing
-- sales_fee_copper: Commission deducted from final sale price

ALTER TABLE auction_listings
    ADD COLUMN listing_fee_copper INT UNSIGNED DEFAULT 0 AFTER buyout_price_copper,
    ADD COLUMN sales_fee_copper INT UNSIGNED DEFAULT NULL AFTER listing_fee_copper;
