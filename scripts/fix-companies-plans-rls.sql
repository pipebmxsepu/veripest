-- =====================================================
-- FIX RLS POLICIES FOR COMPANIES, PLANS, AND BILLING
-- =====================================================
-- Este script crea las políticas RLS correctas para que:
-- 1. Global admins vean todo
-- 2. Usuarios de empresa vean solo sus datos
-- =====================================================

-- =====================================================
-- 1. POLÍTICAS PARA COMPANIES
-- =====================================================

-- Eliminar políticas existentes si las hay
DROP POLICY IF EXISTS "global_admin_all_companies" ON companies;
DROP POLICY IF EXISTS "users_own_company" ON companies;

-- Global admins pueden ver todas las empresas
CREATE POLICY "global_admin_all_companies" ON companies
    FOR ALL TO authenticated
    USING (is_global_admin());

-- Usuarios pueden ver solo su empresa
CREATE POLICY "users_own_company" ON companies
    FOR ALL TO authenticated
    USING (
        id IN (
            SELECT company_id 
            FROM user_profiles 
            WHERE id = auth.uid()
        )
    );

-- =====================================================
-- 2. HABILITAR RLS Y CREAR POLÍTICAS PARA PLANS
-- =====================================================

-- Habilitar RLS en plans
ALTER TABLE plans ENABLE ROW LEVEL SECURITY;

-- Eliminar políticas existentes si las hay
DROP POLICY IF EXISTS "global_admin_all_plans" ON plans;
DROP POLICY IF EXISTS "all_users_view_plans" ON plans;

-- Global admins pueden hacer todo con planes
CREATE POLICY "global_admin_all_plans" ON plans
    FOR ALL TO authenticated
    USING (is_global_admin());

-- Todos los usuarios autenticados pueden VER los planes (para elegir al suscribirse)
CREATE POLICY "all_users_view_plans" ON plans
    FOR SELECT TO authenticated
    USING (is_active = true);

-- =====================================================
-- 3. HABILITAR RLS Y CREAR POLÍTICAS PARA COMPANY_SUBSCRIPTIONS
-- =====================================================

-- Habilitar RLS en company_subscriptions
ALTER TABLE company_subscriptions ENABLE ROW LEVEL SECURITY;

-- Eliminar políticas existentes si las hay
DROP POLICY IF EXISTS "global_admin_all_subscriptions" ON company_subscriptions;
DROP POLICY IF EXISTS "users_own_subscriptions" ON company_subscriptions;

-- Global admins pueden ver todas las suscripciones
CREATE POLICY "global_admin_all_subscriptions" ON company_subscriptions
    FOR ALL TO authenticated
    USING (is_global_admin());

-- Usuarios pueden ver solo las suscripciones de su empresa
CREATE POLICY "users_own_subscriptions" ON company_subscriptions
    FOR SELECT TO authenticated
    USING (
        company_id IN (
            SELECT company_id 
            FROM user_profiles 
            WHERE id = auth.uid()
        )
    );

-- =====================================================
-- 4. HABILITAR RLS Y CREAR POLÍTICAS PARA INVOICES
-- =====================================================

-- Habilitar RLS en invoices
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;

-- Eliminar políticas existentes si las hay
DROP POLICY IF EXISTS "global_admin_all_invoices" ON invoices;
DROP POLICY IF EXISTS "users_own_invoices" ON invoices;

-- Global admins pueden ver todas las facturas
CREATE POLICY "global_admin_all_invoices" ON invoices
    FOR ALL TO authenticated
    USING (is_global_admin());

-- Usuarios pueden ver solo las facturas de su empresa
CREATE POLICY "users_own_invoices" ON invoices
    FOR SELECT TO authenticated
    USING (
        company_id IN (
            SELECT company_id 
            FROM user_profiles 
            WHERE id = auth.uid()
        )
    );

-- =====================================================
-- 5. VERIFICACIÓN FINAL
-- =====================================================

-- Verificar que RLS está habilitado
SELECT 
    'RLS HABILITADO' as info,
    schemaname, 
    tablename, 
    rowsecurity as rls_enabled
FROM pg_tables
WHERE schemaname = 'public'
AND tablename IN ('companies', 'plans', 'company_subscriptions', 'invoices')
ORDER BY tablename;

-- Verificar políticas creadas
SELECT 
    'POLÍTICAS CREADAS' as info,
    schemaname,
    tablename,
    policyname
FROM pg_policies
WHERE schemaname = 'public'
AND tablename IN ('companies', 'plans', 'company_subscriptions', 'invoices')
ORDER BY tablename, policyname;

-- Contar registros visibles (debería mostrar datos ahora)
SELECT 'EMPRESAS VISIBLES' as info, COUNT(*) as total FROM companies;
SELECT 'PLANES VISIBLES' as info, COUNT(*) as total FROM plans;
SELECT 'SUSCRIPCIONES VISIBLES' as info, COUNT(*) as total FROM company_subscriptions;
SELECT 'FACTURAS VISIBLES' as info, COUNT(*) as total FROM invoices;
