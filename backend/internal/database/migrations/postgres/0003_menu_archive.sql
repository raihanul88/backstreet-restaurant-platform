-- Dishes that appear on past orders are archived instead of deleted, so order history stays intact.
-- Keep in sync with ../sqlite/0003_menu_archive.sql.
ALTER TABLE menu_items ADD COLUMN archived BOOLEAN NOT NULL DEFAULT FALSE;
