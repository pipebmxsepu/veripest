-- =====================================================
-- SCRIPT DE LIMPIEZA DEL SISTEMA OPERATIVO
-- Elimina todas las tablas operativas en orden correcto
-- =====================================================

-- Deshabilitar temporalmente las foreign key checks
SET session_replication_role = 'replica';

-- =====================================================
-- MÓDULO 5: EJECUCIÓN DE SERVICIOS
-- =====================================================

DROP TABLE IF EXISTS service_product_usage CASCADE;
DROP TABLE IF EXISTS device_inspections CASCADE;
DROP TABLE IF EXISTS service_executions CASCADE;

-- =====================================================
-- MÓDULO 4: SERVICIOS Y CALENDARIO
-- =====================================================

DROP TABLE IF EXISTS service_recurrence_config CASCADE;
DROP TABLE IF EXISTS scheduled_services CASCADE;
DROP TABLE IF EXISTS service_types CASCADE;

-- =====================================================
-- MÓDULO 3: CLIENTES Y SEDES
-- =====================================================

DROP TABLE IF EXISTS client_documents CASCADE;
DROP TABLE IF EXISTS client_service_agreements CASCADE;
DROP TABLE IF EXISTS client_location_contacts CASCADE;
DROP TABLE IF EXISTS client_location_devices CASCADE;
DROP TABLE IF EXISTS client_locations CASCADE;
DROP TABLE IF EXISTS clients CASCADE;

-- =====================================================
-- MÓDULO 2: CATÁLOGO DE DISPOSITIVOS
-- =====================================================

DROP TABLE IF EXISTS device_type_custom_fields CASCADE;
DROP TABLE IF EXISTS device_types CASCADE;

-- =====================================================
-- MÓDULO 1: INVENTARIO Y BODEGAS
-- =====================================================

DROP TABLE IF EXISTS inventory_alerts CASCADE;
DROP TABLE IF EXISTS inventory_movements CASCADE;
DROP TABLE IF EXISTS product_purchases CASCADE;
DROP TABLE IF EXISTS warehouse_transfers CASCADE;
DROP TABLE IF EXISTS technician_warehouse_stock CASCADE;
DROP TABLE IF EXISTS technician_warehouses CASCADE;
DROP TABLE IF EXISTS inventory_products CASCADE;
DROP TABLE IF EXISTS expenses CASCADE;
DROP TABLE IF EXISTS expense_categories CASCADE;

-- =====================================================
-- FUNCIONES Y TRIGGERS
-- =====================================================

DROP FUNCTION IF EXISTS handle_purchase_stock_update() CASCADE;
DROP FUNCTION IF EXISTS handle_transfer_stock_update() CASCADE;
DROP FUNCTION IF EXISTS handle_product_usage_stock_update() CASCADE;
DROP FUNCTION IF EXISTS check_low_stock() CASCADE;
DROP FUNCTION IF EXISTS create_technician_warehouse() CASCADE;

-- Rehabilitar foreign key checks
SET session_replication_role = 'origin';

-- =====================================================
-- VERIFICACIÓN FINAL
-- =====================================================

SELECT 'Tablas operativas eliminadas correctamente' as status;

-- Verificar que no queden tablas operativas
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public' 
AND table_name IN (
    'clients', 'client_locations', 'client_location_devices',
    'client_location_contacts', 'client_service_agreements', 'client_documents',
    'device_types', 'device_type_custom_fields',
    'inventory_products', 'technician_warehouses', 'technician_warehouse_stock',
    'warehouse_transfers', 'product_purchases', 'inventory_movements', 'inventory_alerts',
    'expense_categories', 'expenses',
    'service_types', 'scheduled_services', 'service_recurrence_config',
    'service_executions', 'device_inspections', 'service_product_usage'
)
ORDER BY table_name;

-- Si esta consulta no devuelve filas, significa que todas las tablas fueron eliminadas correctamente
