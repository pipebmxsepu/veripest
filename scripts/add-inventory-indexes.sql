-- =====================================================
-- INVENTARIO: Índices + Vista Materializada
-- Ejecutar en Supabase SQL Editor
-- =====================================================

-- ═══════════════════════════════════════════════════════
-- ÍNDICES
-- ═══════════════════════════════════════════════════════

CREATE INDEX IF NOT EXISTS idx_inventory_products_service_category 
  ON inventory_products(service_category) 
  WHERE service_category IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_inventory_products_is_active 
  ON inventory_products(is_active) 
  WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_inventory_movements_product_date 
  ON inventory_movements(product_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_inventory_movements_type 
  ON inventory_movements(movement_type, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_service_product_usage_date 
  ON service_product_usage(applied_at DESC);

CREATE INDEX IF NOT EXISTS idx_service_product_usage_technician 
  ON service_product_usage(warehouse_id, applied_at DESC);

CREATE INDEX IF NOT EXISTS idx_warehouse_transfers_date 
  ON warehouse_transfers(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_inventory_alerts_pending 
  ON inventory_alerts(is_resolved, created_at DESC) 
  WHERE is_resolved = false;

CREATE INDEX IF NOT EXISTS idx_technician_stock_product 
  ON technician_warehouse_stock(product_id, current_stock);

CREATE INDEX IF NOT EXISTS idx_stock_requests_pending 
  ON stock_requests(company_id, status, created_at DESC) 
  WHERE status = 'pending';

-- ═══════════════════════════════════════════════════════
-- VISTA MATERIALIZADA: Stock consolidado por producto
-- ═══════════════════════════════════════════════════════

DROP MATERIALIZED VIEW IF EXISTS mv_product_stock_consolidated;

CREATE MATERIALIZED VIEW mv_product_stock_consolidated AS
SELECT
  ip.id AS product_id,
  ip.name AS product_name,
  ip.internal_code,
  ip.brand,
  ip.service_category,
  ip.storage_unit,
  ip.main_warehouse_stock,
  ip.minimum_stock,
  ip.average_cost_per_unit,
  ip.toxicity_level,
  COALESCE(tws_summary.total_technician_stock, 0) AS total_technician_stock,
  COALESCE(tws_summary.technician_count, 0) AS technician_count,
  ip.main_warehouse_stock + COALESCE(tws_summary.total_technician_stock, 0) AS total_stock_all_warehouses,
  (ip.main_warehouse_stock + COALESCE(tws_summary.total_technician_stock, 0)) * ip.average_cost_per_unit AS total_value_all_warehouses,
  CASE
    WHEN ip.main_warehouse_stock = 0 THEN 'out_of_stock'
    WHEN ip.main_warehouse_stock <= ip.minimum_stock THEN 'low_stock'
    ELSE 'normal'
  END AS stock_status
FROM inventory_products ip
LEFT JOIN (
  SELECT
    tws.product_id,
    SUM(tws.current_stock) AS total_technician_stock,
    COUNT(DISTINCT tws.warehouse_id) AS technician_count
  FROM technician_warehouse_stock tws
  JOIN technician_warehouses tw ON tw.id = tws.warehouse_id AND tw.is_active = true
  GROUP BY tws.product_id
) tws_summary ON tws_summary.product_id = ip.id
WHERE ip.is_active = true;

-- Índice único para poder refrescar
CREATE UNIQUE INDEX IF NOT EXISTS idx_mv_product_stock_id ON mv_product_stock_consolidated(product_id);

-- ═══════════════════════════════════════════════════════
-- FUNCIÓN: Refrescar vista materializada
-- ═══════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION refresh_product_stock_view()
RETURNS void AS $$
BEGIN
  REFRESH MATERIALIZED VIEW CONCURRENTLY mv_product_stock_consolidated;
END;
$$ LANGUAGE plpgsql;

-- ═══════════════════════════════════════════════════════
-- TRIGGER: Auto-refrescar vista al cambiar stock
-- ═══════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION trigger_refresh_stock_view()
RETURNS TRIGGER AS $$
BEGIN
  PERFORM refresh_product_stock_view();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Refrescar cuando cambia el stock principal
DROP TRIGGER IF EXISTS trigger_refresh_on_stock_change ON inventory_products;
CREATE TRIGGER trigger_refresh_on_stock_change
  AFTER UPDATE OF main_warehouse_stock ON inventory_products
  FOR EACH ROW
  WHEN (OLD.main_warehouse_stock IS DISTINCT FROM NEW.main_warehouse_stock)
  EXECUTE FUNCTION trigger_refresh_stock_view();

-- Refrescar cuando cambia stock de técnico
DROP TRIGGER IF EXISTS trigger_refresh_on_tech_stock_change ON technician_warehouse_stock;
CREATE TRIGGER trigger_refresh_on_tech_stock_change
  AFTER INSERT OR UPDATE OR DELETE ON technician_warehouse_stock
  FOR EACH ROW
  EXECUTE FUNCTION trigger_refresh_stock_view();

-- ═══════════════════════════════════════════════════════
-- VISTA: Top productos consumidos (últimos 30 días)
-- ═══════════════════════════════════════════════════════

CREATE OR REPLACE VIEW v_top_consumed_products AS
SELECT
  ip.id AS product_id,
  ip.name AS product_name,
  ip.service_category,
  ip.storage_unit,
  SUM(spu.quantity_used) AS total_consumed,
  COUNT(DISTINCT spu.service_execution_id) AS service_count,
  COUNT(DISTINCT se.technician_id) AS technician_count,
  SUM(COALESCE(spu.total_cost, 0)) AS total_cost
FROM service_product_usage spu
JOIN inventory_products ip ON ip.id = spu.product_id
JOIN service_executions se ON se.id = spu.service_execution_id
WHERE spu.applied_at >= NOW() - INTERVAL '30 days'
GROUP BY ip.id, ip.name, ip.service_category, ip.storage_unit
ORDER BY total_consumed DESC;

-- ═══════════════════════════════════════════════════════
-- VISTA: Gasto por técnico (últimos 30 días)
-- ═══════════════════════════════════════════════════════

CREATE OR REPLACE VIEW v_technician_spending_30d AS
SELECT
  se.technician_id,
  up.full_name AS technician_name,
  SUM(COALESCE(spu.total_cost, 0)) AS total_spent,
  COUNT(DISTINCT spu.product_id) AS product_count,
  COUNT(DISTINCT spu.service_execution_id) AS service_count
FROM service_product_usage spu
JOIN service_executions se ON se.id = spu.service_execution_id
JOIN user_profiles up ON up.id = se.technician_id
WHERE spu.applied_at >= NOW() - INTERVAL '30 days'
GROUP BY se.technician_id, up.full_name
ORDER BY total_spent DESC;

-- ═══════════════════════════════════════════════════════
-- VISTA: Movimientos de inventario recientes con detalle
-- ═══════════════════════════════════════════════════════

CREATE OR REPLACE VIEW v_recent_inventory_movements AS
SELECT
  im.id,
  im.movement_type,
  im.quantity,
  im.unit_cost,
  im.stock_after,
  im.notes,
  im.created_at,
  ip.name AS product_name,
  ip.storage_unit,
  ip.internal_code,
  up.full_name AS performed_by_name
FROM inventory_movements im
JOIN inventory_products ip ON ip.id = im.product_id
LEFT JOIN user_profiles up ON up.id = im.performed_by
ORDER BY im.created_at DESC
LIMIT 100;

-- ═══════════════════════════════════════════════════════
-- CONSULTAS ÚTILES
-- ═══════════════════════════════════════════════════════

-- Productos sin movimiento en 30 días (candidatos a eliminación)
-- SELECT * FROM mv_product_stock_consolidated
-- WHERE product_id NOT IN (
--   SELECT DISTINCT product_id FROM inventory_movements
--   WHERE created_at >= NOW() - INTERVAL '30 days'
-- );

-- Total del inventario por categoría
-- SELECT service_category, COUNT(*) as products, SUM(main_warehouse_stock) as total_stock
-- FROM inventory_products WHERE is_active = true
-- GROUP BY service_category ORDER BY total_stock DESC;

-- Productos con stock en técnicos pero sin stock en bodega principal
-- SELECT * FROM mv_product_stock_consolidated
-- WHERE main_warehouse_stock = 0 AND total_technician_stock > 0;

-- Refrescar la vista manualmente:
-- SELECT refresh_product_stock_view();
