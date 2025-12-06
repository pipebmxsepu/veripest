-- Verificar que el sistema de soporte esté funcionando correctamente
-- Ejecutar en Supabase SQL Editor

-- 1. Verificar estructura de tablas
SELECT 
    'support_tickets' as tabla,
    column_name,
    data_type,
    is_nullable
FROM information_schema.columns 
WHERE table_name = 'support_tickets'
ORDER BY ordinal_position;

-- 2. Verificar restricciones de prioridad
SELECT 
    constraint_name,
    check_clause
FROM information_schema.check_constraints 
WHERE constraint_name LIKE '%support_tickets_priority_check%';

-- 3. Verificar que la función existe
SELECT 
    routine_name,
    routine_type,
    data_type as return_type
FROM information_schema.routines 
WHERE routine_name IN ('generate_ticket_number', 'set_ticket_number');

-- 4. Verificar que el trigger existe
SELECT 
    trigger_name,
    event_manipulation,
    action_timing,
    action_statement
FROM information_schema.triggers 
WHERE trigger_name = 'generate_ticket_number_trigger';

-- 5. Verificar políticas RLS
SELECT 
    schemaname,
    tablename,
    policyname,
    permissive,
    roles,
    cmd,
    qual
FROM pg_policies 
WHERE tablename IN ('support_tickets', 'support_ticket_responses')
ORDER BY tablename, policyname;

-- 6. Verificar índices
SELECT 
    indexname,
    indexdef
FROM pg_indexes 
WHERE tablename = 'support_tickets'
AND indexname LIKE 'idx_%';

-- 7. Probar la función de generación de números (CORREGIDO)
DO $$
DECLARE
    test_ticket_number TEXT;
BEGIN
    SELECT generate_ticket_number() INTO test_ticket_number;
    RAISE NOTICE '✅ Función funciona correctamente. Número generado: %', test_ticket_number;
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE '❌ Error en función: %', SQLERRM;
END $$;

-- 8. Verificar datos de ejemplo
SELECT 
    COUNT(*) as total_tickets,
    COUNT(CASE WHEN status = 'open' THEN 1 END) as tickets_abiertos,
    COUNT(CASE WHEN priority = 'critical' THEN 1 END) as tickets_criticos
FROM support_tickets;

-- 9. Verificar que los tickets tienen números únicos
SELECT 
    ticket_number,
    COUNT(*) as duplicados
FROM support_tickets 
GROUP BY ticket_number 
HAVING COUNT(*) > 1;

-- 10. Mostrar algunos tickets de ejemplo
SELECT 
    ticket_number,
    title,
    priority,
    status,
    category,
    created_at
FROM support_tickets 
ORDER BY created_at DESC 
LIMIT 5;

-- 11. Probar creación de un ticket de prueba
DO $$
DECLARE
    test_ticket_id UUID;
BEGIN
    INSERT INTO support_tickets (title, description, priority, status, category, created_by)
    VALUES ('Test Ticket', 'Ticket de prueba para verificar numeración automática', 'medium', 'open', 'technical', auth.uid())
    RETURNING id INTO test_ticket_id;
    
    RAISE NOTICE '✅ Ticket de prueba creado con ID: %', test_ticket_id;
    
    -- Mostrar el ticket creado
    RAISE NOTICE 'Detalles del ticket creado:';
    PERFORM ticket_number, title, priority, status 
    FROM support_tickets 
    WHERE id = test_ticket_id;
    
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE '❌ Error creando ticket de prueba: %', SQLERRM;
END $$;

-- Mensaje final
DO $$
BEGIN
    RAISE NOTICE '🔍 Verificación del sistema de soporte completada';
    RAISE NOTICE '📊 Revisa los resultados arriba para confirmar que todo funciona';
    RAISE NOTICE '🎫 Si el ticket de prueba se creó correctamente, el sistema está funcionando';
END $$;
