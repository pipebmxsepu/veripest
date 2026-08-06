-- FIX: Stock duplication caused by trigger + code both updating technician_warehouse_stock
-- The DB trigger (trigger_process_warehouse_transfer) already handles stock upsert on INSERT.
-- The code was ALSO doing the upsert manually, causing double-counting.

-- 1. Remove duplicate stock entries (keep only what the transfer records indicate)
UPDATE technician_warehouse_stock tws
SET current_stock = (
  SELECT COALESCE(SUM(wt.quantity), 0)
  FROM warehouse_transfers wt
  WHERE wt.to_warehouse_id = tws.warehouse_id
    AND wt.product_id = tws.product_id
    AND wt.transfer_type = 'main_to_technician'
),
last_updated = now()
WHERE EXISTS (
  SELECT 1 FROM warehouse_transfers wt
  WHERE wt.to_warehouse_id = tws.warehouse_id
    AND wt.product_id = tws.product_id
);

-- 2. Verify the fix
SELECT
  p.name AS product_name,
  p.storage_unit,
  tws.current_stock,
  tw.warehouse_name,
  t.full_name AS technician_name
FROM technician_warehouse_stock tws
JOIN inventory_products p ON p.id = tws.product_id
JOIN technician_warehouses tw ON tw.id = tws.warehouse_id
JOIN technicians t ON t.id = tw.technician_id;
