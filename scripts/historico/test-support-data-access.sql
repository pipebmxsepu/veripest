-- Prueba simple de acceso a datos de soporte
DO $$
DECLARE
    ticket_record RECORD;
    counter INTEGER := 0;
BEGIN
    RAISE NOTICE '🧪 PRUEBA DE ACCESO A DATOS DE SOPORTE';
    RAISE NOTICE '====================================';
    
    -- Información del usuario actual
    RAISE NOTICE '👤 Usuario: % | Rol: %', current_user, current_role;
    
    -- Test 1: Conteo total
    SELECT COUNT(*) INTO counter FROM support_tickets;
    RAISE NOTICE '📊 Total de tickets: %', counter;
    
    -- Test 2: Primeros 3 tickets con información básica
    RAISE NOTICE '🎫 Primeros 3 tickets:';
    counter := 0;
    FOR ticket_record IN 
        SELECT 
            id,
            ticket_number,
            COALESCE(subject, title, 'Sin título') as subject,
            status,
            priority,
            user_name,
            created_at
        FROM support_tickets 
        ORDER BY created_at DESC 
        LIMIT 3
    LOOP
        counter := counter + 1;
        RAISE NOTICE '  %: % - % (%) - %', 
            counter,
            ticket_record.ticket_number, 
            ticket_record.subject,
            ticket_record.status,
            ticket_record.user_name;
    END LOOP;
    
    -- Test 3: Conteo por estado
    RAISE NOTICE '📈 Tickets por estado:';
    FOR ticket_record IN 
        SELECT status, COUNT(*) as count
        FROM support_tickets 
        GROUP BY status
        ORDER BY count DESC
    LOOP
        RAISE NOTICE '  - %: %', ticket_record.status, ticket_record.count;
    END LOOP;
    
    -- Test 4: Verificar si hay respuestas
    SELECT COUNT(*) INTO counter FROM support_ticket_responses;
    RAISE NOTICE '💬 Total de respuestas: %', counter;
    
    -- Test 5: Verificar si hay archivos adjuntos
    SELECT COUNT(*) INTO counter FROM support_attachments;
    RAISE NOTICE '📎 Total de archivos adjuntos: %', counter;
    
    -- Test 6: Probar consulta con JOIN (como la que usa la aplicación)
    RAISE NOTICE '🔗 Probando consulta con JOIN...';
    counter := 0;
    FOR ticket_record IN 
        SELECT 
            st.id,
            st.ticket_number,
            COALESCE(st.subject, st.title, 'Sin título') as subject,
            COUNT(str.id) as response_count,
            COUNT(sa.id) as attachment_count
        FROM support_tickets st
        LEFT JOIN support_ticket_responses str ON st.id = str.ticket_id
        LEFT JOIN support_attachments sa ON st.id = sa.ticket_id
        GROUP BY st.id, st.ticket_number, st.subject, st.title
        ORDER BY st.created_at DESC
        LIMIT 3
    LOOP
        counter := counter + 1;
        RAISE NOTICE '  %: % - % (% respuestas, % archivos)', 
            counter,
            ticket_record.ticket_number, 
            ticket_record.subject,
            ticket_record.response_count,
            ticket_record.attachment_count;
    END LOOP;
    
    IF counter = 0 THEN
        RAISE NOTICE '❌ La consulta con JOIN no devolvió resultados';
    ELSE
        RAISE NOTICE '✅ La consulta con JOIN funciona correctamente';
    END IF;
    
    RAISE NOTICE '✅ Prueba completada';
END $$;
