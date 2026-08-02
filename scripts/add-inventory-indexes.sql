-- =====================================================
-- INVENTARIO: Índices para mejorar rendimiento
-- Ejecutar en Supabase SQL Editor
-- =====================================================

-- Índice para filtrar productos por categoría de servicio
CREATE INDEX IF NOT EXISTS idx_inventory_products_service_category 
  ON inventory_products(service_category) 
  WHERE service_category IS NOT NULL;

-- Índice para filtrar productos activos
CREATE INDEX IF NOT EXISTS idx_inventory_products_is_active 
  ON inventory_products(is_active) 
  WHERE is_active = true;

-- Índice para movimientos de inventario por producto y fecha
CREATE INDEX IF NOT EXISTS idx_inventory_movements_product_date 
  ON inventory_movements(product_id, created_at DESC);

-- Índice para movimientos por tipo
CREATE INDEX IF NOT EXISTS idx_inventory_movements_type 
  ON inventory_movements(movement_type, created_at DESC);

-- Índice para uso de productos en servicios por fecha
CREATE INDEX IF NOT EXISTS idx_service_product_usage_date 
  ON service_product_usage(applied_at DESC);

-- Índice para uso de productos por técnico
CREATE INDEX IF NOT EXISTS idx_service_product_usage_technician 
  ON service_product_usage(warehouse_id, applied_at DESC);

-- Índice para transferencias por producto
CREATE INDEX IF NOT EXISTS idx_warehouse_transfers_date 
  ON warehouse_transfers(created_at DESC);

-- Índice para alertas pendientes
CREATE INDEX IF NOT EXISTS idx_inventory_alerts_pending 
  ON inventory_alerts(is_resolved, created_at DESC) 
  WHERE is_resolved = false;

-- Índice para stock de bodegas por producto
CREATE INDEX IF NOT EXISTS idx_technician_stock_product 
  ON technician_warehouse_stock(product_id, current_stock);

-- Índice para solicitudes de stock por estado
CREATE INDEX IF NOT EXISTS idx_stock_requests_pending 
  ON stock_requests(company_id, status, created_at DESC) 
  WHERE status = 'pending';
