-- Show "Available January" in place of the stock count on all stock.
-- Pre-orders keep their own label, and sold-out items stay "Sold out".
-- To undo: update public.products set stock_note = null where stock_note = 'Available January';
update public.products set stock_note = 'Available January'
where is_preorder = false and stock > 0;
