-- =====================================================
-- DIAGNÓSTICO: Empresas, Planes y Facturación
-- =====================================================

-- 1. Verificar empresas existentes
SELECT 
    'EMPRESAS REGISTRADAS' as seccion,
    COUNT(*) as total
FROM companies;

SELECT 
    id,
    name,
    rut,
    is_active,
    created_at
FROM companies
ORDER BY created_at DESC;

-- 2. Verificar suscripciones existentes
SELECT 
    'SUSCRIPCIONES REGISTRADAS' as seccion,
    COUNT(*) as total
FROM subscriptions;

SELECT 
    s.id,
    s.company_id,
    c.name as company_name,
    s.plan_id,
    p.name as plan_name,
    s.status,
    s.start_date,
    s.end_date,
    s.is_active
FROM subscriptions s
LEFT JOIN companies c ON s.company_id = c.id
LEFT JOIN plans p ON s.plan_id = p.id
ORDER BY s.created_at DESC;

-- 3. Verificar facturas existentes
SELECT 
    'FACTURAS REGISTRADAS' as seccion,
    COUNT(*) as total
FROM invoices;

SELECT 
    i.id,
    i.subscription_id,
    s.company_id,
    c.name as company_name,
    i.amount,
    i.status,
    i.issue_date,
    i.due_date
FROM invoices i
LEFT JOIN subscriptions s ON i.subscription_id = s.id
LEFT JOIN companies c ON s.company_id = c.id
ORDER BY i.created_at DESC;

-- 4. Verificar planes existentes
SELECT 
    'PLANES REGISTRADOS' as seccion,
    COUNT(*) as total
FROM plans;

SELECT 
    id,
    name,
    price,
    billing_period,
    is_active
FROM plans
ORDER BY created_at DESC;

-- 5. Verificar relaciones completas
SELECT 
    'RELACIONES COMPLETAS' as seccion,
    c.name as empresa,
    p.name as plan,
    s.status as estado_suscripcion,
    s.is_active as suscripcion_activa,
    i.amount as monto_factura,
    i.status as estado_factura
FROM companies c
LEFT JOIN subscriptions s ON c.id = s.company_id
LEFT JOIN plans p ON s.plan_id = p.id
LEFT JOIN invoices i ON s.id = i.subscription_id
ORDER BY c.created_at DESC;

-- 6. Verificar políticas RLS en companies
SELECT 
    schemaname,
    tablename,
    policyname,
    permissive,
    roles,
    cmd,
    qual
FROM pg_policies
WHERE tablename = 'companies';

-- 7. Verificar políticas RLS en subscriptions
SELECT 
    schemaname,
    tablename,
    policyname,
    permissive,
    roles,
    cmd,
    qual
FROM pg_policies
WHERE tablename = 'subscriptions';
