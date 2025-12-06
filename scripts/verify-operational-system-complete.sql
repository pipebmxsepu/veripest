-- =====================================================
-- VERIFICACIÓN COMPLETA DEL SISTEMA OPERATIVO
-- =====================================================

-- 1. Verificar todas las tablas creadas
SELECT 
    '1. TABLAS CREADAS' as verificacion,
    COUNT(*) as total
FROM information_schema.tables 
WHERE table_schema = 'public' 
AND (
    table_name LIKE 'client%' 
    OR table_name LIKE 'service%'
    OR table_name LIKE 'inventory%'
    OR table_name LIKE 'device%'
    OR table_name LIKE 'technician%'
    OR table_name IN ('expenses', 'expense_categories', 'warehouse_transfers', 'product_purchases')
);

-- 2. Verificar políticas RLS habilitadas
SELECT 
    '2. RLS HABILITADO' as verificacion,
    COUNT(*) as total_tablas_con_rls
FROM pg_tables 
WHERE schemaname = 'public' 
AND rowsecurity = true
AND (
    tablename LIKE 'client%' 
    OR tablename LIKE 'service%'
    OR tablename LIKE 'inventory%'
    OR tablename LIKE 'device%'
    OR tablename LIKE 'technician%'
);

-- 3. Verificar políticas RLS creadas
SELECT 
    '3. POLÍTICAS RLS' as verificacion,
    COUNT(*) as total_politicas
FROM pg_policies 
WHERE schemaname = 'public'
AND (
    tablename LIKE 'client%' 
    OR tablename LIKE 'service%'
    OR tablename LIKE 'inventory%'
    OR tablename LIKE 'device%'
    OR tablename LIKE 'technician%'
);

-- 4. Verificar triggers creados
SELECT 
    '4. TRIGGERS' as verificacion,
    COUNT(*) as total_triggers
FROM information_schema.triggers
WHERE trigger_schema = 'public'
AND (
    event_object_table LIKE 'product_purchases'
    OR event_object_table LIKE 'warehouse_transfers'
    OR event_object_table LIKE 'service_product_usage'
    OR event_object_table LIKE 'inventory_products'
);

-- 5. Verificar índices creados
SELECT 
    '5. ÍNDICES' as verificacion,
    COUNT(*) as total_indices
FROM pg_indexes
WHERE schemaname = 'public'
AND (
    tablename LIKE 'client%' 
    OR tablename LIKE 'service%'
    OR tablename LIKE 'inventory%'
    OR tablename LIKE 'device%'
    OR tablename LIKE 'technician%'
);

-- 6. Verificar función is_global_admin existe
SELECT 
    '6. FUNCIÓN is_global_admin()' as verificacion,
    CASE WHEN EXISTS (
        SELECT 1 FROM pg_proc 
        WHERE proname = 'is_global_admin'
    ) THEN 'EXISTE' ELSE 'NO EXISTE' END as estado;

-- 7. Detalle de tablas por módulo
SELECT 
    '7. DETALLE POR MÓDULO' as info,
    'Ver siguiente consulta' as detalle;

SELECT 
    CASE 
        WHEN table_name LIKE 'client%' THEN 'CLIENTES'
        WHEN table_name LIKE 'service%' THEN 'SERVICIOS'
        WHEN table_name LIKE 'inventory%' THEN 'INVENTARIO'
        WHEN table_name LIKE 'device%' THEN 'DISPOSITIVOS'
        WHEN table_name LIKE 'technician%' THEN 'TÉCNICOS'
        WHEN table_name IN ('expenses', 'expense_categories') THEN 'GASTOS'
        WHEN table_name IN ('warehouse_transfers', 'product_purchases') THEN 'INVENTARIO'
        ELSE 'OTROS'
    END as modulo,
    table_name as tabla
FROM information_schema.tables 
WHERE table_schema = 'public' 
AND (
    table_name LIKE 'client%' 
    OR table_name LIKE 'service%'
    OR table_name LIKE 'inventory%'
    OR table_name LIKE 'device%'
    OR table_name LIKE 'technician%'
    OR table_name IN ('expenses', 'expense_categories', 'warehouse_transfers', 'product_purchases')
)
ORDER BY modulo, table_name;

-- 8. Resumen final
SELECT 
    '✅ SISTEMA OPERATIVO LISTO' as estado,
    'Base de datos completa y lista para desarrollo frontend' as mensaje;
