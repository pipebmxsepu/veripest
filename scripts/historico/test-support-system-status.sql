-- Script de verificación del estado del sistema de soporte
-- Ejecutar en Supabase SQL Editor

-- =====================================================
-- 1. VERIFICAR ESTRUCTURA DE TABLAS
-- =====================================================

DO $$
DECLARE
    tickets_table_exists BOOLEAN;
    responses_table_exists BOOLEAN;
    attachments_table_exists BOOLEAN;
    bucket_exists BOOLEAN;
    total_tickets INTEGER;
    total_responses INTEGER;
    functions_count INTEGER;
    policies_count INTEGER;
    storage_policies_count INTEGER;
BEGIN
    -- Verificar existencia de tablas
    SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'public' AND table_name = 'support_tickets'
    ) INTO tickets_table_exists;
    
    SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'public' AND table_name = 'support_ticket_responses'
    ) INTO responses_table_exists;
    
    SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'public' AND table_name = 'support_attachments'
    ) INTO attachments_table_exists;
    
    -- Verificar bucket de storage
    SELECT EXISTS (
        SELECT FROM storage.buckets WHERE id = 'support-attachments'
    ) INTO bucket_exists;
    
    -- Contar registros
    IF tickets_table_exists THEN
        SELECT COUNT(*) INTO total_tickets FROM support_tickets;
    ELSE
        total_tickets := 0;
    END IF;
    
    IF responses_table_exists THEN
        SELECT COUNT(*) INTO total_responses FROM support_ticket_responses;
    ELSE
        total_responses := 0;
    END IF;
    
    -- Contar funciones
    SELECT COUNT(*) INTO functions_count 
    FROM pg_proc p
    JOIN pg_namespace n ON p.pronamespace = n.oid
    WHERE n.nspname = 'public' 
    AND p.proname IN ('generate_ticket_number', 'get_support_statistics', 'set_ticket_number_and_title');
    
    -- Contar políticas de tablas
    SELECT COUNT(*) INTO policies_count
    FROM pg_policies 
    WHERE tablename IN ('support_tickets', 'support_ticket_responses', 'support_attachments');
    
    -- Contar políticas de storage
    SELECT COUNT(*) INTO storage_policies_count
    FROM pg_policies 
    WHERE tablename = 'objects' AND schemaname = 'storage'
    AND policyname LIKE '%support%';
    
    -- Mostrar resultados
    RAISE NOTICE '=== ESTADO DEL SISTEMA DE SOPORTE ===';
    RAISE NOTICE '';
    RAISE NOTICE '📋 TABLAS:';
    RAISE NOTICE '- support_tickets: %', CASE WHEN tickets_table_exists THEN '✅ Existe' ELSE '❌ No existe' END;
    RAISE NOTICE '- support_ticket_responses: %', CASE WHEN responses_table_exists THEN '✅ Existe' ELSE '❌ No existe' END;
    RAISE NOTICE '- support_attachments: %', CASE WHEN attachments_table_exists THEN '✅ Existe' ELSE '❌ No existe' END;
    RAISE NOTICE '';
    RAISE NOTICE '📦 STORAGE:';
    RAISE NOTICE '- Bucket support-attachments: %', CASE WHEN bucket_exists THEN '✅ Existe' ELSE '❌ No existe' END;
    RAISE NOTICE '- Políticas de storage: %', storage_policies_count;
    RAISE NOTICE '';
    RAISE NOTICE '📊 DATOS:';
    RAISE NOTICE '- Total tickets: %', total_tickets;
    RAISE NOTICE '- Total respuestas: %', total_responses;
    RAISE NOTICE '';
    RAISE NOTICE '⚙️ FUNCIONES Y POLÍTICAS:';
    RAISE NOTICE '- Funciones: %', functions_count;
    RAISE NOTICE '- Políticas de tablas: %', policies_count;
    RAISE NOTICE '';
    
    -- Verificar estado general
    IF tickets_table_exists AND responses_table_exists AND attachments_table_exists 
       AND bucket_exists AND functions_count >= 3 AND policies_count >= 6 THEN
        RAISE NOTICE '✅ SISTEMA LISTO PARA PRUEBAS';
        RAISE NOTICE '';
        RAISE NOTICE '🧪 PRÓXIMOS PASOS:';
        RAISE NOTICE '1. Navegar a /admin/support';
        RAISE NOTICE '2. Verificar que el dashboard carga';
        RAISE NOTICE '3. Crear un ticket de prueba';
        RAISE NOTICE '4. Probar upload de archivos';
        RAISE NOTICE '5. Verificar filtros y búsqueda';
    ELSE
        RAISE NOTICE '❌ SISTEMA NO ESTÁ COMPLETO';
        RAISE NOTICE 'Revisa la configuración antes de continuar';
    END IF;
END $$;

-- =====================================================
-- 2. PROBAR FUNCIÓN DE ESTADÍSTICAS
-- =====================================================

SELECT 'Probando función de estadísticas...' as test_step;
SELECT get_support_statistics() as statistics;

-- =====================================================
-- 3. PROBAR FUNCIÓN DE NUMERACIÓN
-- =====================================================

SELECT 'Probando función de numeración...' as test_step;
SELECT generate_ticket_number() as sample_ticket_number;

-- =====================================================
-- 4. MOSTRAR TICKETS EXISTENTES
-- =====================================================

SELECT 'Tickets existentes:' as info;
SELECT 
    ticket_number,
    subject,
    status,
    priority,
    category,
    user_name,
    user_email,
    created_at
FROM support_tickets 
ORDER BY created_at DESC 
LIMIT 10;
