-- Script para diagnosticar el error "Error al cargar el perfil del usuario"
-- Ejecuta este script y comparte los resultados

-- 1. Verificar qué tablas existen relacionadas con perfiles
SELECT 
    table_name,
    table_schema
FROM information_schema.tables 
WHERE table_name LIKE '%profile%' 
   OR table_name LIKE '%user%'
ORDER BY table_name;

-- 2. Verificar la estructura de user_profiles (si existe)
SELECT 
    column_name,
    data_type,
    is_nullable
FROM information_schema.columns
WHERE table_name = 'user_profiles'
ORDER BY ordinal_position;

-- 3. Verificar la estructura de profiles (si existe)
SELECT 
    column_name,
    data_type,
    is_nullable
FROM information_schema.columns
WHERE table_name = 'profiles'
ORDER BY ordinal_position;

-- 4. Verificar usuarios en auth.users
SELECT 
    id,
    email,
    created_at,
    email_confirmed_at
FROM auth.users
ORDER BY created_at DESC
LIMIT 5;

-- 5. Verificar perfiles existentes en user_profiles (si existe)
SELECT 
    id,
    email,
    role,
    full_name,
    created_at
FROM user_profiles
ORDER BY created_at DESC
LIMIT 5;

-- 6. Verificar perfiles existentes en profiles (si existe)
SELECT 
    id,
    role,
    full_name,
    created_at
FROM profiles
ORDER BY created_at DESC
LIMIT 5;

-- 7. Verificar si hay usuarios en auth.users sin perfil
SELECT 
    u.id,
    u.email,
    CASE 
        WHEN up.id IS NOT NULL THEN 'Tiene perfil en user_profiles'
        WHEN p.id IS NOT NULL THEN 'Tiene perfil en profiles'
        ELSE 'SIN PERFIL'
    END as estado_perfil
FROM auth.users u
LEFT JOIN user_profiles up ON u.id = up.id
LEFT JOIN profiles p ON u.id = p.id
ORDER BY u.created_at DESC
LIMIT 5;
