-- Verificación detallada de políticas RLS
DO $$
DECLARE
    policy_info RECORD;
    table_info RECORD;
BEGIN
    RAISE NOTICE '🔒 VERIFICACIÓN DETALLADA DE POLÍTICAS RLS';
    RAISE NOTICE '=============================================';
    
    -- Verificar estado RLS de las tablas usando pg_class
    FOR table_info IN 
        SELECT 
            n.nspname as schemaname,
            c.relname as tablename, 
            c.relrowsecurity as rowsecurity
        FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE c.relname IN ('support_tickets', 'support_ticket_responses', 'support_attachments')
        AND n.nspname = 'public'
        AND c.relkind = 'r'
    LOOP
        RAISE NOTICE '📋 Tabla: % - RLS habilitado: %', 
            table_info.tablename, 
            table_info.rowsecurity;
    END LOOP;
    
    RAISE NOTICE '';
    RAISE NOTICE '📜 POLÍTICAS POR TABLA:';
    RAISE NOTICE '========================';
    
    -- Mostrar políticas detalladas
    FOR policy_info IN 
        SELECT 
            tablename,
            policyname,
            permissive,
            roles,
            cmd,
            qual,
            with_check
        FROM pg_policies 
        WHERE tablename IN ('support_tickets', 'support_ticket_responses', 'support_attachments')
        ORDER BY tablename, policyname
    LOOP
        RAISE NOTICE '🎫 %:', policy_info.tablename;
        RAISE NOTICE '  📝 Política: %', policy_info.policyname;
        RAISE NOTICE '  🔧 Comando: %', policy_info.cmd;
        RAISE NOTICE '  👥 Roles: %', policy_info.roles;
        RAISE NOTICE '  ✅ Permisiva: %', policy_info.permissive;
        RAISE NOTICE '  🔍 Condición: %', COALESCE(policy_info.qual, 'Sin condición');
        RAISE NOTICE '  ✔️ With Check: %', COALESCE(policy_info.with_check, 'Sin check');
        RAISE NOTICE '';
    END LOOP;
    
    -- Probar acceso directo
    RAISE NOTICE '🧪 PRUEBAS DE ACCESO:';
    RAISE NOTICE '====================';
    
    -- Test 1: Conteo simple
    DECLARE
        test_count INTEGER;
    BEGIN
        SELECT COUNT(*) INTO test_count FROM support_tickets;
        RAISE NOTICE '✅ Conteo directo: % tickets', test_count;
    EXCEPTION WHEN OTHERS THEN
        RAISE NOTICE '❌ Error en conteo directo: %', SQLERRM;
    END;
    
    -- Test 2: Select con límite
    DECLARE
        test_count INTEGER;
    BEGIN
        SELECT COUNT(*) INTO test_count FROM (
            SELECT id FROM support_tickets LIMIT 5
        ) sub;
        RAISE NOTICE '✅ Select limitado: % tickets', test_count;
    EXCEPTION WHEN OTHERS THEN
        RAISE NOTICE '❌ Error en select limitado: %', SQLERRM;
    END;
    
    -- Test 3: Select con JOIN
    DECLARE
        test_count INTEGER;
    BEGIN
        SELECT COUNT(*) INTO test_count FROM (
            SELECT st.id 
            FROM support_tickets st
            LEFT JOIN support_ticket_responses str ON st.id = str.ticket_id
            LIMIT 5
        ) sub;
        RAISE NOTICE '✅ Select con JOIN: % tickets', test_count;
    EXCEPTION WHEN OTHERS THEN
        RAISE NOTICE '❌ Error en select con JOIN: %', SQLERRM;
    END;
    
    -- Test 4: Verificar permisos del usuario actual
    DECLARE
        current_user_name TEXT;
        current_role TEXT;
    BEGIN
        SELECT current_user INTO current_user_name;
        SELECT current_role INTO current_role;
        RAISE NOTICE '👤 Usuario actual: %', current_user_name;
        RAISE NOTICE '🎭 Rol actual: %', current_role;
    END;
    
    -- Test 5: Verificar si el usuario tiene permisos de SELECT
    DECLARE
        has_select BOOLEAN;
    BEGIN
        SELECT has_table_privilege(current_user, 'support_tickets', 'SELECT') INTO has_select;
        RAISE NOTICE '🔍 Permiso SELECT en support_tickets: %', has_select;
    END;
    
    RAISE NOTICE '✅ Verificación completada';
END $$;
