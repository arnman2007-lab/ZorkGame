-- Migration 083: Store wallet and vault as separate gold/silver/copper denominations
-- currency_copper and bank_currency_copper now mean LITERAL copper coins (not totals)
-- currency_gold/silver store gold and silver coin counts
-- Total value = gold * cpg + silver * cps + copper

SET @dbname = DATABASE();
SET @tbl = 'characters';

-- Wallet: currency_gold
SET @col = 'currency_gold';
SET @sql = IF((SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=@dbname AND TABLE_NAME=@tbl AND COLUMN_NAME=@col)=0,
  'ALTER TABLE characters ADD COLUMN currency_gold INT UNSIGNED NOT NULL DEFAULT 0',
  'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Wallet: currency_silver
SET @col = 'currency_silver';
SET @sql = IF((SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=@dbname AND TABLE_NAME=@tbl AND COLUMN_NAME=@col)=0,
  'ALTER TABLE characters ADD COLUMN currency_silver INT UNSIGNED NOT NULL DEFAULT 0',
  'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Vault: bank_currency_gold
SET @col = 'bank_currency_gold';
SET @sql = IF((SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=@dbname AND TABLE_NAME=@tbl AND COLUMN_NAME=@col)=0,
  'ALTER TABLE characters ADD COLUMN bank_currency_gold INT UNSIGNED NOT NULL DEFAULT 0',
  'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Vault: bank_currency_silver
SET @col = 'bank_currency_silver';
SET @sql = IF((SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=@dbname AND TABLE_NAME=@tbl AND COLUMN_NAME=@col)=0,
  'ALTER TABLE characters ADD COLUMN bank_currency_silver INT UNSIGNED NOT NULL DEFAULT 0',
  'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Existing players have currency_copper = total copper value (old format).
-- Migrate: distribute into gold/silver/copper denomination columns.
-- Read rates from bank_settings (default 100/100).
SELECT IFNULL(copper_per_silver, 100) INTO @cps FROM bank_settings WHERE id = 1 LIMIT 1;
SELECT IFNULL(silver_per_gold,   100) INTO @spg FROM bank_settings WHERE id = 1 LIMIT 1;
SET @cps = IFNULL(@cps, 100);
SET @spg = IFNULL(@spg, 100);

SET @cps = IFNULL(@cps, 100);
SET @spg = IFNULL(@spg, 100);
SET @cpg = @cps * @spg;

-- Only migrate rows where gold+silver = 0 (not yet migrated) but copper > 0
UPDATE characters
SET
  currency_gold   = FLOOR(currency_copper / @cpg),
  currency_silver = FLOOR((currency_copper MOD @cpg) / @cps),
  currency_copper = currency_copper MOD @cps
WHERE currency_gold = 0 AND currency_silver = 0 AND currency_copper > 0;

-- Same for bank vault
UPDATE characters
SET
  bank_currency_gold   = FLOOR(bank_currency_copper / @cpg),
  bank_currency_silver = FLOOR((bank_currency_copper MOD @cpg) / @cps),
  bank_currency_copper = bank_currency_copper MOD @cps
WHERE bank_currency_gold = 0 AND bank_currency_silver = 0 AND bank_currency_copper > 0;
