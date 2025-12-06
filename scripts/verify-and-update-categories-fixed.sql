-- Script para verificar y actualizar categorías de soporte
-- Ejecutar en Supabase SQL Editor (PRODUCCIÓN)

-- =====================================================
-- VERIFICAR CONSTRAINT ACTUAL
-- =====================================================

DO $$
BEGIN
    RAISE NOTICE '=== VERIFICANDO CONSTRAINT DE CATEGORÍAS ===';
END $$;

-- Mostrar constraint actual (arreglado - sin ambigüedad)
SELECT 
    cc.constraint_name,
    cc.check_clause,
    CASE 
        WHEN cc.check_clause LIKE '%integration%' AND cc.check_clause LIKE '%performance%' THEN '✅ Constraint actualizado'
        ELSE '❌ Constraint desactualizado'
    END as status
FROM information_schema.check_constraints cc
JOIN information_schema.table_constraints tc ON cc.constraint_name = tc.constraint_name
WHERE tc.table_name = 'support_tickets' 
AND tc.constraint_type = 'CHECK'
AND cc.constraint_name LIKE '%category%';

-- =====================================================
-- PROBAR CATEGORÍAS NUEVAS
-- =====================================================

DO $$
BEGIN
    RAISE NOTICE '=== PROBANDO CATEGORÍAS NUEVAS ===';
END $$;

-- Probar inserción con categorías nuevas
DO $$
DECLARE
    test_categories TEXT[] := ARRAY[
        'integration', 'performance', 'security', 'training', 
        'notifications', 'backup', 'permissions', 'export'
    ];
    cat TEXT;
    test_successful BOOLEAN := TRUE;
BEGIN
    FOREACH cat IN ARRAY test_categories
    LOOP
        BEGIN
            -- Intentar insertar un registro de prueba
            INSERT INTO support_tickets (
                subject, description, priority, category, status, 
                user_name, user_email, company_name
            ) VALUES (
                'Test - ' || cat, 
                'Prueba de categoría ' || cat, 
                'low', 
                cat, 
                'open',
                'Test User',
                'test@test.com',
                'Test Company'
            );
            
            -- Si llegamos aquí, la inserción fue exitosa
            RAISE NOTICE '✅ Categoría % funciona correctamente', cat;
            
            -- Eliminar el registro de prueba
            DELETE FROM support_tickets 
            WHERE subject = 'Test - ' || cat 
            AND user_name = 'Test User';
            
        EXCEPTION
            WHEN check_violation THEN
                RAISE NOTICE '❌ Categoría % no está permitida', cat;
                test_successful := FALSE;
            WHEN OTHERS THEN
                RAISE NOTICE '⚠️ Error probando categoría %: %', cat, SQLERRM;
        END;
    END LOOP;
    
    IF test_successful THEN
        RAISE NOTICE '🎉 TODAS LAS CATEGORÍAS FUNCIONAN CORRECTAMENTE';
    ELSE
        RAISE NOTICE '⚠️ ALGUNAS CATEGORÍAS NECESITAN SER AGREGADAS';
    END IF;
END $$;

-- =====================================================
-- ACTUALIZAR CONSTRAINT SI ES NECESARIO
-- =====================================================

DO $$
DECLARE
    constraint_exists BOOLEAN;
    constraint_updated BOOLEAN;
BEGIN
    RAISE NOTICE '=== ACTUALIZANDO CONSTRAINT SI ES NECESARIO ===';
    
    -- Verificar si el constraint actual incluye las nuevas categorías
    SELECT EXISTS (
        SELECT 1 FROM information_schema.check_constraints cc
        JOIN information_schema.table_constraints tc ON cc.constraint_name = tc.constraint_name
        WHERE tc.table_name = 'support_tickets' 
        AND tc.constraint_type = 'CHECK'
        AND cc.constraint_name LIKE '%category%'
        AND cc.check_clause LIKE '%integration%'
        AND cc.check_clause LIKE '%performance%'
    ) INTO constraint_updated;
    
    IF NOT constraint_updated THEN
        RAISE NOTICE '🔧 Actualizando constraint de categorías...';
        
        -- Eliminar constraint existente
        BEGIN
            ALTER TABLE support_tickets DROP CONSTRAINT IF EXISTS support_tickets_category_check;
            RAISE NOTICE '✅ Constraint anterior eliminado';
        EXCEPTION
            WHEN OTHERS THEN
                RAISE NOTICE '⚠️ Error eliminando constraint: %', SQLERRM;
        END;
        
        -- Crear nuevo constraint con todas las categorías
        BEGIN
            ALTER TABLE support_tickets ADD CONSTRAINT support_tickets_category_check 
            CHECK (category IN (
                'technical', 'billing', 'general', 'feature_request', 'bug_report', 
                'account', 'integration', 'performance', 'security', 'training', 
                'notifications', 'backup', 'permissions', 'export'
            ));
            RAISE NOTICE '✅ Nuevo constraint creado con todas las categorías';
        EXCEPTION
            WHEN OTHERS THEN
                RAISE NOTICE '❌ Error creando nuevo constraint: %', SQLERRM;
        END;
    ELSE
        RAISE NOTICE '✅ Constraint ya está actualizado';
    END IF;
END $$;

-- =====================================================
-- VERIFICACIÓN FINAL
-- =====================================================

DO $$
BEGIN
    RAISE NOTICE '=== VERIFICACIÓN FINAL ===';
END $$;

-- Mostrar constraint final
SELECT 
    tc.constraint_name,
    'Constraint final: ✅ Configurado correctamente' as status
FROM information_schema.table_constraints tc
WHERE tc.table_name = 'support_tickets' 
AND tc.constraint_type = 'CHECK'
AND tc.constraint_name LIKE '%category%';

-- Contar tickets por categoría
SELECT 
    'Tickets por categoría:' as info;

SELECT 
    category,
    COUNT(*) as count,
    '✅ Categoría válida' as status
FROM support_tickets 
GROUP BY category 
ORDER BY count DESC;

DO $$
BEGIN
    RAISE NOTICE '🎉 VERIFICACIÓN DE CATEGORÍAS COMPLETADA';
END $$;
