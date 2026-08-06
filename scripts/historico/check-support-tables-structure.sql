-- Verificar estructura completa de las tablas de soporte
-- Ejecutar en Supabase SQL Editor

-- 1. Verificar estructura de support_tickets
SELECT 
    'support_tickets' as table_name,
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns 
WHERE table_name = 'support_tickets'
ORDER BY ordinal_position;

-- 2. Verificar estructura de support_ticket_responses
SELECT 
    'support_ticket_responses' as table_name,
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns 
WHERE table_name = 'support_ticket_responses'
ORDER BY ordinal_position;

-- 3. Verificar estructura de support_attachments
SELECT 
    'support_attachments' as table_name,
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns 
WHERE table_name = 'support_attachments'
ORDER BY ordinal_position;

-- 4. Verificar constraints
SELECT 
    tc.table_name,
    tc.constraint_name,
    tc.constraint_type,
    kcu.column_name
FROM information_schema.table_constraints tc
JOIN information_schema.key_column_usage kcu 
    ON tc.constraint_name = kcu.constraint_name
WHERE tc.table_name IN ('support_tickets', 'support_ticket_responses', 'support_attachments')
ORDER BY tc.table_name, tc.constraint_type;
