-- Verificar estructura de tablas de usuarios y soporte
-- Ejecutar en Supabase SQL Editor

-- 1. Verificar si existe la tabla user_profiles
SELECT 
    table_name,
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns 
WHERE table_name = 'user_profiles'
ORDER BY ordinal_position;

-- 2. Verificar estructura de auth.users
SELECT 
    table_name,
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns 
WHERE table_schema = 'auth' AND table_name = 'users'
ORDER BY ordinal_position;

-- 3. Verificar tablas de soporte existentes
SELECT 
    table_name,
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns 
WHERE table_name IN ('support_tickets', 'support_ticket_responses', 'support_attachments')
ORDER BY table_name, ordinal_position;

-- 4. Verificar si existe la tabla companies
SELECT 
    table_name,
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns 
WHERE table_name = 'companies'
ORDER BY ordinal_position;

-- 5. Mostrar todas las tablas disponibles
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public' 
ORDER BY table_name;
