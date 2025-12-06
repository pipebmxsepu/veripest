-- Script para debuggear las tablas de facturación y encontrar el problema

-- 1. Verificar estructura de company_subscriptions
SELECT 
    column_name, 
    data_type, 
    is_nullable,
    column_default
FROM information_schema.columns 
WHERE table_name = 'company_subscriptions' 
ORDER BY ordinal_position;

-- 2. Verificar si hay suscripciones
SELECT COUNT(*) as total_subscriptions FROM company_subscriptions;

-- 3. Verificar relaciones - suscripciones con empresas
SELECT 
    cs.id,
    cs.company_id,
    c.name as company_name,
    cs.plan_id,
    cs.status
FROM company_subscriptions cs
LEFT JOIN companies c ON cs.company_id = c.id
LIMIT 5;

-- 4. Verificar relaciones - suscripciones con planes
SELECT 
    cs.id,
    cs.plan_id,
    p.name as plan_name,
    cs.monthly_price,
    cs.status
FROM company_subscriptions cs
LEFT JOIN plans p ON cs.plan_id = p.id
LIMIT 5;

-- 5. Verificar si hay empresas sin suscripciones
SELECT 
    c.id,
    c.name,
    c.status,
    CASE WHEN cs.id IS NULL THEN 'Sin suscripción' ELSE 'Con suscripción' END as subscription_status
FROM companies c
LEFT JOIN company_subscriptions cs ON c.id = cs.company_id
WHERE c.status IN ('active', 'trial')
LIMIT 10;

-- 6. Verificar si hay planes disponibles
SELECT 
    id,
    name,
    suggested_price,
    is_active
FROM plans
WHERE is_active = true;

-- 7. Verificar facturas
SELECT COUNT(*) as total_invoices FROM invoices;

-- 8. Verificar si hay problemas con campos NULL
SELECT 
    'company_subscriptions con company_id NULL' as issue,
    COUNT(*) as count
FROM company_subscriptions 
WHERE company_id IS NULL
UNION ALL
SELECT 
    'company_subscriptions con plan_id NULL' as issue,
    COUNT(*) as count
FROM company_subscriptions 
WHERE plan_id IS NULL
UNION ALL
SELECT 
    'companies con name NULL' as issue,
    COUNT(*) as count
FROM companies 
WHERE name IS NULL
UNION ALL
SELECT 
    'plans con name NULL' as issue,
    COUNT(*) as count
FROM plans 
WHERE name IS NULL;
