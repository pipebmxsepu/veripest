-- Probar las consultas exactas que usa la aplicación

-- 1. Consulta simple (la que funciona para métricas)
SELECT 
    'CONSULTA SIMPLE' as tipo_consulta,
    COUNT(*) as total_tickets
FROM support_tickets;

-- 2. Consulta con detalles (la que usa getSupportTickets)
SELECT 
    'CONSULTA DETALLADA' as tipo_consulta,
    ticket_number,
    subject,
    status,
    (SELECT COUNT(*) FROM support_ticket_responses str WHERE str.ticket_id = st.id) as respuestas,
    (SELECT COUNT(*) FROM support_attachments sa WHERE sa.ticket_id = st.id) as archivos
FROM support_tickets st
ORDER BY created_at DESC
LIMIT 5;

-- 3. Probar la consulta con JOIN (la que podría estar fallando)
SELECT 
    'CONSULTA CON JOIN' as tipo_consulta,
    st.ticket_number,
    st.subject,
    st.status,
    COUNT(DISTINCT str.id) as respuestas,
    COUNT(DISTINCT sa.id) as archivos
FROM support_tickets st
LEFT JOIN support_ticket_responses str ON str.ticket_id = st.id
LEFT JOIN support_attachments sa ON sa.ticket_id = st.id
GROUP BY st.id, st.ticket_number, st.subject, st.status, st.created_at
ORDER BY st.created_at DESC
LIMIT 5;
