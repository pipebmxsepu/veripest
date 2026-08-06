-- Script para mostrar la estructura completa de la base de datos
-- Esto nos ayudará a entender qué tablas existen y su estructura

-- 1. Mostrar todas las tablas en el esquema public
SELECT 
    schemaname,
    tablename,
    tableowner
FROM pg_tables 
WHERE schemaname = 'public'
ORDER BY tablename;

-- 2. Mostrar todas las tablas en el esquema auth (usuarios de Supabase)
SELECT 
    schemaname,
    tablename,
    tableowner
FROM pg_tables 
WHERE schemaname = 'auth'
ORDER BY tablename;

-- 3. Mostrar estructura de la tabla auth.users (si existe)
SELECT 
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns 
WHERE table_schema = 'auth' 
AND table_name = 'users'
ORDER BY ordinal_position;

-- 4. Mostrar estructura de la tabla companies (si existe)
SELECT 
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns 
WHERE table_schema = 'public' 
AND table_name = 'companies'
ORDER BY ordinal_position;

-- 5. Mostrar estructura de la tabla user_profiles (si existe)
SELECT 
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns 
WHERE table_schema = 'public' 
AND table_name = 'user_profiles'
ORDER BY ordinal_position;

-- 6. Mostrar algunos datos de ejemplo de auth.users
SELECT 
    id,
    email,
    created_at,
    last_sign_in_at,
    email_confirmed_at
FROM auth.users
LIMIT 5;

-- 7. Mostrar algunos datos de ejemplo de companies (si existe)
SELECT 
    id,
    name,
    contact_email,
    status,
    created_at
FROM companies
LIMIT 5;

-- 8. Mostrar algunos datos de ejemplo de user_profiles (si existe)
SELECT 
    id,
    full_name,
    role,
    company_id,
    created_at
FROM user_profiles
LIMIT 5;
