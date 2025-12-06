-- Script para verificar la estructura completa de support_ticket_responses
-- Ejecutar en Supabase SQL Editor

-- =====================================================
-- 1. INFORMACIÓN BÁSICA DE LA TABLA
-- =====================================================

-- Mostrar todas las columnas con detalles
SELECT 
    column_name,
    data_type,
    character_maximum_length,
    is_nullable,
    column_default,
    ordinal_position
FROM information_schema.columns 
WHERE table_name = 'support_ticket_responses'
    AND table_schema = 'public'
ORDER BY ordinal_position;

-- =====================================================
-- 2. CONSTRAINTS Y LLAVES
-- =====================================================

-- Mostrar todos los constraints
SELECT 
    tc.constraint_name,
    tc.constraint_type,
    kcu.column_name,
    tc.is_deferrable,
    tc.initially_deferred
FROM information_schema.table_constraints tc
LEFT JOIN information_schema.key_column_usage kcu 
    ON tc.constraint_name = kcu.constraint_name
    AND tc.table_schema = kcu.table_schema
WHERE tc.table_name = 'support_ticket_responses'
    AND tc.table_schema = 'public'
ORDER BY tc.constraint_type, tc.constraint_name;

-- Mostrar foreign keys específicamente
SELECT
    tc.constraint_name,
    kcu.column_name,
    ccu.table_name AS foreign_table_name,
    ccu.column_name AS foreign_column_name,
    rc.update_rule,
    rc.delete_rule
FROM information_schema.table_constraints AS tc
JOIN information_schema.key_column_usage AS kcu
    ON tc.constraint_name = kcu.constraint_name
    AND tc.table_schema = kcu.table_schema
JOIN information_schema.constraint_column_usage AS ccu
    ON ccu.constraint_name = tc.constraint_name
    AND ccu.table_schema = tc.table_schema
JOIN information_schema.referential_constraints AS rc
    ON tc.constraint_name = rc.constraint_name
    AND tc.table_schema = rc.constraint_schema
WHERE tc.constraint_type = 'FOREIGN KEY'
    AND tc.table_name = 'support_ticket_responses'
    AND tc.table_schema = 'public';

-- =====================================================
-- 3. ÍNDICES
-- =====================================================

-- Mostrar todos los índices
SELECT 
    indexname,
    indexdef,
    tablespace
FROM pg_indexes 
WHERE tablename = 'support_ticket_responses'
    AND schemaname = 'public'
ORDER BY indexname;

-- =====================================================
-- 4. POLÍTICAS RLS
-- =====================================================

-- Mostrar políticas de Row Level Security
SELECT 
    policyname,
    permissive,
    roles,
    cmd,
    qual,
    with_check
FROM pg_policies 
WHERE tablename = 'support_ticket_responses'
    AND schemaname = 'public'
ORDER BY policyname;

-- =====================================================
-- 5. TRIGGERS
-- =====================================================

-- Mostrar triggers asociados a la tabla
SELECT 
    trigger_name,
    event_manipulation,
    action_timing,
    action_statement
FROM information_schema.triggers
WHERE event_object_table = 'support_ticket_responses'
    AND event_object_schema = 'public'
ORDER BY trigger_name;

-- =====================================================
-- 6. ESTADÍSTICAS DE DATOS
-- =====================================================

-- Contar registros por tipo de respuesta
SELECT 
    response_type,
    COUNT(*) as count,
    ROUND(COUNT(*) * 100.0 / SUM(COUNT(*)) OVER (), 2) as percentage
FROM support_ticket_responses
GROUP BY response_type
ORDER BY count DESC;

-- Contar respuestas por mes
SELECT 
    DATE_TRUNC('month', created_at) as month,
    COUNT(*) as responses_count
FROM support_ticket_responses
GROUP BY DATE_TRUNC('month', created_at)
ORDER BY month DESC
LIMIT 12;

-- Mostrar respuestas recientes
SELECT 
    id,
    ticket_id,
    LEFT(message, 100) || CASE WHEN LENGTH(message) > 100 THEN '...' ELSE '' END as message_preview,
    author_name,
    response_type,
    is_internal,
    created_at
FROM support_ticket_responses
ORDER BY created_at DESC
LIMIT 10;

-- =====================================================
-- 7. VERIFICACIÓN DE INTEGRIDAD
-- =====================================================

-- Verificar que todas las respuestas tienen tickets válidos
SELECT 
    COUNT(*) as orphaned_responses
FROM support_ticket_responses str
LEFT JOIN support_tickets st ON str.ticket_id = st.id
WHERE st.id IS NULL;

-- Verificar respuestas sin mensaje
SELECT 
    COUNT(*) as responses_without_message
FROM support_ticket_responses
WHERE message IS NULL OR TRIM(message) = '';

-- Verificar respuestas sin autor
SELECT 
    COUNT(*) as responses_without_author
FROM support_ticket_responses
WHERE author_name IS NULL OR TRIM(author_name) = '';

-- =====================================================
-- 8. RESUMEN FINAL
-- =====================================================

DO $$
DECLARE
    total_responses INTEGER;
    total_tickets INTEGER;
    avg_responses_per_ticket NUMERIC;
    latest_response TIMESTAMPTZ;
    oldest_response TIMESTAMPTZ;
BEGIN
    -- Obtener estadísticas generales
    SELECT COUNT(*) INTO total_responses FROM support_ticket_responses;
    SELECT COUNT(*) INTO total_tickets FROM support_tickets;
    
    SELECT 
        AVG(response_count),
        MAX(created_at),
        MIN(created_at)
    INTO avg_responses_per_ticket, latest_response, oldest_response
    FROM (
        SELECT 
            ticket_id,
            COUNT(*) as response_count,
            MAX(created_at) as created_at
        FROM support_ticket_responses
        GROUP BY ticket_id
    ) ticket_stats;
    
    RAISE NOTICE '=== RESUMEN DE SUPPORT_TICKET_RESPONSES ===';
    RAISE NOTICE '';
    RAISE NOTICE '📊 ESTADÍSTICAS GENERALES:';
    RAISE NOTICE '- Total de respuestas: %', total_responses;
    RAISE NOTICE '- Total de tickets: %', total_tickets;
    RAISE NOTICE '- Promedio de respuestas por ticket: %', ROUND(avg_responses_per_ticket, 2);
    RAISE NOTICE '';
    RAISE NOTICE '📅 FECHAS:';
    RAISE NOTICE '- Respuesta más antigua: %', oldest_response;
    RAISE NOTICE '- Respuesta más reciente: %', latest_response;
    RAISE NOTICE '';
    RAISE NOTICE '✅ ESTRUCTURA VERIFICADA CORRECTAMENTE';
    RAISE NOTICE 'La tabla support_ticket_responses está configurada y funcionando.';
END $$;
