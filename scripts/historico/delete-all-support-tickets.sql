-- Script para eliminar TODOS los tickets de soporte y datos relacionados
-- ⚠️ CUIDADO: Esta operación NO se puede deshacer
-- Ejecutar en Supabase SQL Editor

-- 1. Primero eliminar las respuestas de tickets (por foreign key constraint)
DELETE FROM support_ticket_responses;

-- 2. Eliminar los archivos adjuntos si existen
DELETE FROM support_attachments;

-- 3. Finalmente eliminar todos los tickets
DELETE FROM support_tickets;

-- 4. Reiniciar la secuencia de números de ticket (opcional)
-- Esto hará que el próximo ticket empiece desde TK-YYYYMMDD-0001
-- No es necesario ejecutar esto, pero mantiene la numeración limpia
ALTER SEQUENCE support_tickets_id_seq RESTART WITH 1;
ALTER SEQUENCE support_ticket_responses_id_seq RESTART WITH 1;
ALTER SEQUENCE support_attachments_id_seq RESTART WITH 1;

-- 5. Verificar que todo se eliminó correctamente
SELECT 
    'support_tickets' as tabla,
    COUNT(*) as registros_restantes
FROM support_tickets
UNION ALL
SELECT 
    'support_ticket_responses' as tabla,
    COUNT(*) as registros_restantes
FROM support_ticket_responses
UNION ALL
SELECT 
    'support_attachments' as tabla,
    COUNT(*) as registros_restantes
FROM support_attachments;

-- Mensaje de confirmación
DO $$
BEGIN
    RAISE NOTICE '✅ Todos los tickets de soporte han sido eliminados';
    RAISE NOTICE '✅ Todas las respuestas han sido eliminadas';
    RAISE NOTICE '✅ Todos los archivos adjuntos han sido eliminados';
    RAISE NOTICE '🔄 El sistema está listo para nuevos tickets';
END $$;
