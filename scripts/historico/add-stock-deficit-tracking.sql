-- =====================================================
-- Stock Deficit Tracking
-- Permite registrar uso de productos aunque no haya stock
-- y marca automáticamente cuando hay déficit
-- =====================================================

-- 1. Add stock_deficit flag to service_product_usage
ALTER TABLE service_product_usage
  ADD COLUMN IF NOT EXISTS stock_deficit BOOLEAN DEFAULT false;

-- 2. Create a view for admin to see all services with deficit products
CREATE OR REPLACE VIEW v_stock_deficit_services AS
SELECT
  spu.id AS usage_id,
  spu.service_execution_id,
  spu.product_id,
  ip.name AS product_name,
  spu.quantity_used,
  spu.quantity_unit,
  COALESCE(tws.current_stock, 0) AS current_stock,
  spu.quantity_used - COALESCE(tws.current_stock, 0) AS deficit_quantity,
  spu.stock_deficit,
  spu.applied_at,
  se.scheduled_service_id,
  se.technician_id,
  se.execution_status,
  ss.status AS service_status,
  ss.scheduled_date,
  c.client_name,
  cl.location_name
FROM service_product_usage spu
JOIN inventory_products ip ON ip.id = spu.product_id
LEFT JOIN technician_warehouse_stock tws ON tws.warehouse_id = spu.warehouse_id AND tws.product_id = spu.product_id
JOIN service_executions se ON se.id = spu.service_execution_id
JOIN scheduled_services ss ON ss.id = se.scheduled_service_id
JOIN clients c ON c.id = ss.client_id
JOIN client_locations cl ON cl.id = ss.location_id
WHERE spu.stock_deficit = true
  AND se.execution_status = 'completed';

COMMENT ON VIEW v_stock_deficit_services IS 'Servicios con productos que tuvieron déficit de stock al momento de la aplicación';
