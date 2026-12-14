-- Dish order inside a category (follows the printed menu card).
-- Keep in sync with ../postgres/0004_menu_item_order.sql.
ALTER TABLE menu_items ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0;
