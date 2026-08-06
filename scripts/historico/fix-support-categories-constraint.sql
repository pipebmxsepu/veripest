-- Script para arreglar el constraint de categorías en PRODUCCIÓN
-- Ejecutar en Supabase SQL Editor

-- =====================================================
-- 1. VERIFICAR ESTADO ACTUAL
-- =====================================================

SELECT '=== VERIFICANDO CONSTRAINT ACTUAL ===' as info;

-- Mostrar constraint actual
SELECT 
    tc.constraint_name,
    cc.check_clause
FROM information_schema.table_constraints tc
JOIN information_schema.check_constraints cc ON tc.constraint_name = cc.constraint_name
WHERE tc.table_name = 'support_tickets' 
AND tc.constraint_type = 'CHECK'
AND tc.constraint_name LIKE '%category%';

-- =====================================================
-- 2. ELIMINAR CONSTRAINT EXISTENTE
-- =====================================================

SELECT '=== ELIMINANDO CONSTRAINT ANTIGUO ===' as info;

-- Eliminar constraint existente (puede tener diferentes nombres)
DO $$
DECLARE
    constraint_name TEXT;
BEGIN
    -- Buscar el nombre del constraint de categoría
    SELECT tc.constraint_name INTO constraint_name
    FROM information_schema.table_constraints tc
    JOIN information_schema.check_constraints cc ON tc.constraint_name = cc.constraint_name
    WHERE tc.table_name = 'support_tickets' 
    AND tc.constraint_type = 'CHECK'
    AND cc.check_clause LIKE '%category%'
    LIMIT 1;
    
    IF constraint_name IS NOT NULL THEN
        EXECUTE 'ALTER TABLE support_tickets DROP CONSTRAINT ' || constraint_name;
        RAISE NOTICE '✅ Constraint eliminado: %', constraint_name;
    ELSE
        RAISE NOTICE '⚠️ No se encontró constraint de categoría existente';
    END IF;
END $$;

-- =====================================================
-- 3. CREAR NUEVO CONSTRAINT CON TODAS LAS CATEGORÍAS
-- =====================================================

SELECT '=== CREANDO NUEVO CONSTRAINT ===' as info;

-- Crear nuevo constraint con todas las categorías necesarias
ALTER TABLE support_tickets ADD CONSTRAINT support_tickets_category_check 
CHECK (category IN (
    'technical',           -- Técnico
    'billing',            -- Facturación  
    'general',            -- General
    'feature_request',    -- Solicitud de función
    'bug_report',         -- Reporte de bug
    'account',            -- Cuenta
    'integration',        -- Integración
    'performance',        -- Rendimiento
    'security',           -- Seguridad
    'training',           -- Capacitación
    'notifications',      -- Notificaciones
    'backup',             -- Respaldo
    'permissions',        -- Permisos
    'export'              -- Exportación
));

-- =====================================================
-- 4. VERIFICAR NUEVO CONSTRAINT
-- =====================================================

SELECT '=== VERIFICANDO NUEVO CONSTRAINT ===' as info;

-- Mostrar el nuevo constraint
SELECT 
    tc.constraint_name,
    cc.check_clause,
    '✅ Constraint actualizado correctamente' as status
FROM information_schema.table_constraints tc
JOIN information_schema.check_constraints cc ON tc.constraint_name = cc.constraint_name
WHERE tc.table_name = 'support_tickets' 
AND tc.constraint_type = 'CHECK'
AND tc.constraint_name = 'support_tickets_category_check';

-- =====================================================
-- 5. PROBAR EL NUEVO CONSTRAINT
-- =====================================================

SELECT '=== PROBANDO CONSTRAINT ===' as info;

-- Probar que las categorías funcionan
DO $$
BEGIN
    -- Intentar insertar un registro de prueba con cada categoría
    DECLARE
        categories TEXT[] := ARRAY[
            'technical', 'billing', 'general', 'feature_request', 'bug_report',
            'account', 'integration', 'performance', 'security', 'training',
            'notifications', 'backup', 'permissions', 'export'
        ];
        cat TEXT;
        test_id UUID;
    BEGIN
        FOREACH cat IN ARRAY categories
        LOOP
            -- Generar ID único para la prueba
            test_id := gen_random_uuid();
            
            -- Intentar insertar (luego eliminar)
            INSERT INTO support_tickets (
                id, subject, description, priority, status, category,
                user_name, user_email, company_name
            ) VALUES (
                test_id, 'Test ' || cat, 'Prueba de categoría', 'low', 'open', cat,
                'Test User', 'test@test.com', 'Test Company'
            );
            
            -- Eliminar inmediatamente
            DELETE FROM support_tickets WHERE id = test_id;
            
            RAISE NOTICE '✅ Categoría % funciona correctamente', cat;
        END LOOP;
        
        RAISE NOTICE '';
        RAISE NOTICE '🎉 TODAS LAS CATEGORÍAS FUNCIONAN CORRECTAMENTE';
        
    EXCEPTION
        WHEN OTHERS THEN
            RAISE NOTICE '❌ Error probando categorías: %', SQLERRM;
    END;
END $$;

-- =====================================================
-- 6. MENSAJE FINAL
-- =====================================================

DO $$
BEGIN
    RAISE NOTICE '';
    RAISE NOTICE '✅ CONSTRAINT DE CATEGORÍAS ACTUALIZADO EXITOSAMENTE';
    RAISE NOTICE '';
    RAISE NOTICE '📋 CATEGORÍAS DISPONIBLES:';
    RAISE NOTICE '- technical (Técnico)';
    RAISE NOTICE '- billing (Facturación)';
    RAISE NOTICE '- general (General)';
    RAISE NOTICE '- feature_request (Solicitud de función)';
    RAISE NOTICE '- bug_report (Reporte de bug)';
    RAISE NOTICE '- account (Cuenta)';
    RAISE NOTICE '- integration (Integración)';
    RAISE NOTICE '- performance (Rendimiento)';
    RAISE NOTICE '- security (Seguridad)';
    RAISE NOTICE '- training (Capacitación)';
    RAISE NOTICE '- notifications (Notificaciones)';
    RAISE NOTICE '- backup (Respaldo)';
    RAISE NOTICE '- permissions (Permisos)';
    RAISE NOTICE '- export (Exportación)';
    RAISE NOTICE '';
    RAISE NOTICE '🔄 PRÓXIMO PASO: Ejecutar script de datos de prueba';
END $$;
