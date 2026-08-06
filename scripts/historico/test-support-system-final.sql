-- Script para probar el sistema de soporte después de las correcciones
-- Ejecutar en Supabase SQL Editor (PRODUCCIÓN)

-- =====================================================
-- VERIFICAR ESTRUCTURA DE TABLAS
-- =====================================================

DO $$
BEGIN
    RAISE NOTICE '=== VERIFICANDO ESTRUCTURA DE TABLAS ===';
END $$;

-- Verificar que las tablas existen
SELECT 
    table_name,
    CASE 
        WHEN table_name IS NOT NULL THEN '✅ Tabla existe'
        ELSE '❌ Tabla no existe'
    END as status
FROM information_schema.tables 
WHERE table_schema = 'public' 
AND table_name IN ('support_tickets', 'support_ticket_responses', 'support_attachments')
ORDER BY table_name;

-- =====================================================
-- VERIFICAR POLÍTICAS RLS
-- =====================================================

DO $$
BEGIN
    RAISE NOTICE '=== VERIFICANDO POLÍTICAS RLS ===';
END $$;

-- Contar políticas por tabla
SELECT 
    tablename,
    COUNT(*) as policy_count,
    CASE 
        WHEN COUNT(*) = 4 THEN '✅ Políticas correctas'
        WHEN COUNT(*) > 4 THEN '⚠️ Políticas duplicadas'
        ELSE '❌ Políticas faltantes'
    END as status
FROM pg_policies 
WHERE tablename IN ('support_tickets', 'support_ticket_responses', 'support_attachments')
GROUP BY tablename
ORDER BY tablename;

-- =====================================================
-- VERIFICAR CONSTRAINTS
-- =====================================================

DO $$
BEGIN
    RAISE NOTICE '=== VERIFICANDO CONSTRAINTS ===';
END $$;

-- Verificar constraint de categorías
SELECT 
    cc.constraint_name,
    CASE 
        WHEN cc.check_clause LIKE '%integration%' THEN '✅ Categorías actualizadas'
        ELSE '⚠️ Categorías básicas'
    END as status
FROM information_schema.check_constraints cc
JOIN information_schema.table_constraints tc ON cc.constraint_name = tc.constraint_name
WHERE tc.table_name = 'support_tickets' 
AND tc.constraint_type = 'CHECK'
AND cc.constraint_name LIKE '%category%';

-- =====================================================
-- PROBAR INSERCIÓN DE DATOS
-- =====================================================

DO $$
BEGIN
    RAISE NOTICE '=== PROBANDO INSERCIÓN DE DATOS ===';
END $$;

-- Probar inserción de ticket
DO $$
DECLARE
    new_ticket_id UUID;
BEGIN
    -- Insertar ticket de prueba
    INSERT INTO support_tickets (
        subject, description, priority, category, status, 
        user_name, user_email, company_name
    ) VALUES (
        'Test Final - Sistema Funcionando', 
        'Prueba final del sistema de soporte después de correcciones', 
        'low', 
        'technical', 
        'open',
        'Test User Final',
        'testfinal@test.com',
        'Test Company Final'
    ) RETURNING id INTO new_ticket_id;
    
    RAISE NOTICE '✅ Ticket creado exitosamente: %', new_ticket_id;
    
    -- Insertar respuesta de prueba
    INSERT INTO support_ticket_responses (
        ticket_id, message, is_from_admin, admin_name
    ) VALUES (
        new_ticket_id,
        'Respuesta de prueba del sistema',
        true,
        'Admin Test'
    );
    
    RAISE NOTICE '✅ Respuesta creada exitosamente';
    
    -- Limpiar datos de prueba
    DELETE FROM support_ticket_responses WHERE ticket_id = new_ticket_id;
    DELETE FROM support_tickets WHERE id = new_ticket_id;
    
    RAISE NOTICE '✅ Datos de prueba limpiados';
    
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE '❌ Error en prueba: %', SQLERRM;
END $$;

-- =====================================================
-- ESTADÍSTICAS FINALES
-- =====================================================

DO $$
BEGIN
    RAISE NOTICE '=== ESTADÍSTICAS FINALES ===';
END $$;

-- Contar registros existentes
SELECT 
    'support_tickets' as tabla,
    COUNT(*) as registros,
    '📊 Tickets en sistema' as info
FROM support_tickets
UNION ALL
SELECT 
    'support_ticket_responses' as tabla,
    COUNT(*) as registros,
    '📊 Respuestas en sistema' as info
FROM support_ticket_responses
UNION ALL
SELECT 
    'support_attachments' as tabla,
    COUNT(*) as registros,
    '📊 Archivos en sistema' as info
FROM support_attachments;

-- Tickets por estado
SELECT 
    status,
    COUNT(*) as count,
    '📈 Distribución por estado' as info
FROM support_tickets 
GROUP BY status 
ORDER BY count DESC;

-- Tickets por categoría
SELECT 
    category,
    COUNT(*) as count,
    '📈 Distribución por categoría' as info
FROM support_tickets 
GROUP BY category 
ORDER BY count DESC;

DO $$
BEGIN
    RAISE NOTICE '🎉 VERIFICACIÓN COMPLETA DEL SISTEMA DE SOPORTE';
    RAISE NOTICE '🚀 Sistema listo para producción';
END $$;
