-- 🛡️ ELIMINACIÓN SEGURA DE TICKETS DE SOPORTE
-- Esta consulta permite revisar antes de eliminar

-- 1. REVISAR QUÉ TICKETS EXISTEN
SELECT 
  id,
  ticket_number,
  subject,
  user_name,
  user_email,
  status,
  priority,
  created_at
FROM support_tickets
ORDER BY created_at DESC;

-- 2. ELIMINAR SOLO TICKETS DE PRUEBA (descomenta las líneas que necesites)

-- Eliminar tickets que contengan "test" o "prueba" en el asunto
-- DELETE FROM support_ticket_responses 
-- WHERE ticket_id IN (
--   SELECT id FROM support_tickets 
--   WHERE LOWER(subject) LIKE '%test%' 
--   OR LOWER(subject) LIKE '%prueba%'
-- );

-- DELETE FROM support_attachments 
-- WHERE ticket_id IN (
--   SELECT id FROM support_tickets 
--   WHERE LOWER(subject) LIKE '%test%' 
--   OR LOWER(subject) LIKE '%prueba%'
-- );

-- DELETE FROM support_tickets 
-- WHERE LOWER(subject) LIKE '%test%' 
-- OR LOWER(subject) LIKE '%prueba%';

-- 3. O ELIMINAR TICKETS CREADOS HOY (descomenta si necesitas)
-- DELETE FROM support_ticket_responses 
-- WHERE ticket_id IN (
--   SELECT id FROM support_tickets 
--   WHERE DATE(created_at) = CURRENT_DATE
-- );

-- DELETE FROM support_attachments 
-- WHERE ticket_id IN (
--   SELECT id FROM support_tickets 
--   WHERE DATE(created_at) = CURRENT_DATE
-- );

-- DELETE FROM support_tickets 
-- WHERE DATE(created_at) = CURRENT_DATE;

-- 4. VERIFICAR RESULTADO
SELECT 
  'Tickets restantes: ' || COUNT(*) as resultado
FROM support_tickets;
