-- ========================================
-- SCRIPT DE VERIFICACIÓN: Location Services
-- ========================================

-- 1. Verificar que la tabla existe
SELECT 
    'client_location_services table exists' as check_name,
    CASE WHEN EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_name = 'client_location_services'
    ) THEN '✓ PASS' ELSE '✗ FAIL' END as status;

-- 2. Verificar estructura de la tabla
SELECT 
    column_name,
    data_type,
    is_nullable
FROM information_schema.columns
WHERE table_name = 'client_location_services'
ORDER BY ordinal_position;

-- 3. Verificar que RLS está activo
SELECT 
    'RLS enabled on client_location_services' as check_name,
    CASE WHEN relrowsecurity THEN '✓ PASS' ELSE '✗ FAIL' END as status
FROM pg_class
WHERE relname = 'client_location_services';

-- 4. Verificar políticas RLS existentes
SELECT 
    policyname as policy_name,
    cmd as command,
    qual as using_expression
FROM pg_policies
WHERE tablename = 'client_location_services';

-- 5. Contar ubicaciones y sus servicios configurados
SELECT 
    'Total locations with services configured' as metric,
    COUNT(DISTINCT location_id) as count
FROM client_location_services;

-- 6. Ver distribución de servicios por categoría
SELECT 
    service_category,
    COUNT(*) as location_count,
    COUNT(*) * 100.0 / SUM(COUNT(*)) OVER () as percentage
FROM client_location_services
WHERE is_active = true
GROUP BY service_category
ORDER BY location_count DESC;

-- Simplified query without joining clients table since it might not exist or have different name
-- 7. Ver algunas ubicaciones con sus servicios (primeras 10)
SELECT 
    cl.id,
    cl.name as location_name,
    cl.client_id,
    STRING_AGG(cls.service_category, ', ') as services_configured,
    COUNT(cls.id) as service_count
FROM client_locations cl
LEFT JOIN client_location_services cls ON cl.id = cls.location_id AND cls.is_active = true
GROUP BY cl.id, cl.name, cl.client_id
ORDER BY service_count DESC
LIMIT 10;

-- 8. Identificar ubicaciones sin servicios configurados
SELECT 
    'Locations without services configured' as metric,
    COUNT(*) as count
FROM client_locations cl
WHERE NOT EXISTS (
    SELECT 1 FROM client_location_services cls 
    WHERE cls.location_id = cl.id AND cls.is_active = true
);

-- 9. Ver índices creados
SELECT 
    indexname as index_name,
    indexdef as definition
FROM pg_indexes
WHERE tablename = 'client_location_services';

-- ========================================
-- RESULTADO ESPERADO:
-- ========================================
-- ✓ Tabla existe
-- ✓ RLS activo
-- ✓ 3 políticas creadas
-- ✓ Índices en location_id e is_active
-- ✓ Columnas: id, location_id, service_category, is_active, created_at, updated_at
-- ========================================
