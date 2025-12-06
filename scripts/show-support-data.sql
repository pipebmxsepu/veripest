-- Mostrar datos del sistema de soporte en formato legible

-- Información de RLS y permisos
SELECT 
    'support_tickets' as tabla,
    CASE WHEN pc.relrowsecurity THEN true ELSE false END as rls_habilitado,
    current_user as usuario_actual,
    has_table_privilege(current_user, 'support_tickets', 'SELECT') as permiso_select
FROM pg_class pc 
WHERE pc.relname = 'support_tickets'

UNION ALL

SELECT 
    'support_ticket_responses' as tabla,
    CASE WHEN pc.relrowsecurity THEN true ELSE false END as rls_habilitado,
    current_user as usuario_actual,
    has_table_privilege(current_user, 'support_ticket_responses', 'SELECT') as permiso_select
FROM pg_class pc 
WHERE pc.relname = 'support_ticket_responses'

UNION ALL

SELECT 
    'support_attachments' as tabla,
    CASE WHEN pc.relrowsecurity THEN true ELSE false END as rls_habilitado,
    current_user as usuario_actual,
    has_table_privilege(current_user, 'support_attachments', 'SELECT') as permiso_select
FROM pg_class pc 
WHERE pc.relname = 'support_attachments';

-- Resumen de tickets por estado
SELECT 
    'RESUMEN POR ESTADO' as seccion,
    status,
    COUNT(*) as cantidad
FROM support_tickets 
GROUP BY status
ORDER BY cantidad DESC;

-- Resumen por prioridad
SELECT 
    'RESUMEN POR PRIORIDAD' as seccion,
    priority,
    COUNT(*) as cantidad
FROM support_tickets 
GROUP BY priority
ORDER BY cantidad DESC;

-- Primeros 5 tickets con detalles
SELECT 
    'TICKETS RECIENTES' as seccion,
    ticket_number,
    subject,
    status,
    priority,
    user_name,
    created_at::date as fecha_creacion
FROM support_tickets 
ORDER BY created_at DESC 
LIMIT 5;
