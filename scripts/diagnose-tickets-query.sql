-- Diagnóstico completo del sistema de tickets de soporte
-- Este script verifica la estructura, permisos y datos

DO $$
DECLARE
    table_record RECORD;
    user_info RECORD;
    ticket_count INTEGER;
    policy_count INTEGER;
BEGIN
    -- Información del usuario actual
    SELECT current_user as username, current_database() as database INTO user_info;
    RAISE NOTICE '=== DIAGNÓSTICO DEL SISTEMA DE SOPORTE ===';
    RAISE NOTICE 'Usuario actual: %', user_info.username;
    RAISE NOTICE 'Base de datos: %', user_info.database;
    RAISE NOTICE '';

    -- Verificar estructura de tablas
    RAISE NOTICE '=== ESTRUCTURA DE TABLAS ===';
    FOR table_record IN 
        SELECT 
            schemaname, 
            tablename, 
            CASE WHEN relrowsecurity THEN 'Habilitado' ELSE 'Deshabilitado' END as rls_status
        FROM pg_tables pt
        JOIN pg_class pc ON pc.relname = pt.tablename
        WHERE tablename IN ('support_tickets', 'support_ticket_responses', 'support_attachments')
        AND schemaname = 'public'
    LOOP
        RAISE NOTICE 'Tabla: % - RLS: %', table_record.tablename, table_record.rls_status;
    END LOOP;
    RAISE NOTICE '';

    -- Contar tickets
    SELECT COUNT(*) INTO ticket_count FROM support_tickets;
    RAISE NOTICE '=== DATOS ===';
    RAISE NOTICE 'Total de tickets: %', ticket_count;

    -- Mostrar algunos tickets de ejemplo
    IF ticket_count > 0 THEN
        RAISE NOTICE 'Primeros 3 tickets:';
        FOR table_record IN 
            SELECT ticket_number, subject, status, created_at
            FROM support_tickets 
            ORDER BY created_at DESC 
            LIMIT 3
        LOOP
            RAISE NOTICE '  - %: % [%] (%)', 
                table_record.ticket_number, 
                table_record.subject, 
                table_record.status,
                table_record.created_at::date;
        END LOOP;
    END IF;
    RAISE NOTICE '';

    -- Verificar políticas RLS
    SELECT COUNT(*) INTO policy_count 
    FROM pg_policies 
    WHERE tablename IN ('support_tickets', 'support_ticket_responses', 'support_attachments');
    
    RAISE NOTICE '=== POLÍTICAS RLS ===';
    RAISE NOTICE 'Total de políticas: %', policy_count;
    
    FOR table_record IN 
        SELECT tablename, policyname, cmd, qual
        FROM pg_policies 
        WHERE tablename IN ('support_tickets', 'support_ticket_responses', 'support_attachments')
        ORDER BY tablename, policyname
    LOOP
        RAISE NOTICE 'Tabla: % - Política: % - Comando: %', 
            table_record.tablename, 
            table_record.policyname, 
            table_record.cmd;
    END LOOP;

    RAISE NOTICE '';
    RAISE NOTICE '=== DIAGNÓSTICO COMPLETADO ===';
END $$;
