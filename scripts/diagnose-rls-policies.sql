-- =====================================================
-- DIAGNÓSTICO DE POLÍTICAS RLS
-- =====================================================

-- 1. Verificar si RLS está habilitado en las tablas
SELECT 
    'RLS HABILITADO EN TABLAS' as info,
    schemaname,
    tablename,
    rowsecurity as rls_enabled
FROM pg_tables
WHERE schemaname = 'public'
AND tablename IN ('companies', 'plans', 'company_subscriptions', 'invoices')
ORDER BY tablename;

-- 2. Ver todas las políticas RLS de las tablas principales
SELECT 
    'POLÍTICAS RLS EXISTENTES' as info,
    schemaname,
    tablename,
    policyname,
    permissive,
    roles,
    cmd,
    qual,
    with_check
FROM pg_policies
WHERE schemaname = 'public'
AND tablename IN ('companies', 'plans', 'company_subscriptions', 'invoices')
ORDER BY tablename, policyname;

-- 3. Probar consulta como usuario autenticado simulado
-- (Esto solo funciona si ejecutas desde el SQL Editor con privilegios de admin)
SELECT 
    'DATOS EN COMPANIES (sin RLS)' as info,
    id,
    name,
    status,
    plan_id
FROM companies
ORDER BY name;

SELECT 
    'DATOS EN PLANS (sin RLS)' as info,
    id,
    name,
    is_active,
    suggested_price
FROM plans
ORDER BY name;

SELECT 
    'DATOS EN COMPANY_SUBSCRIPTIONS (sin RLS)' as info,
    id,
    company_id,
    plan_id,
    status,
    monthly_price
FROM company_subscriptions
ORDER BY company_id;

-- 4. Verificar si tu usuario tiene el rol global_admin
SELECT 
    'TU ROL DE USUARIO' as info,
    id,
    full_name,
    role,
    company_id,
    is_active
FROM user_profiles
WHERE id = '2ce47b2c-9434-41ee-bb7e-e01733ab8862';

-- 5. Verificar la función is_global_admin
SELECT 
    'FUNCIÓN IS_GLOBAL_ADMIN EXISTE' as info,
    proname as function_name,
    prosrc as function_body
FROM pg_proc
WHERE proname = 'is_global_admin';
