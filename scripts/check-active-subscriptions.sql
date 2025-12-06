-- CONSULTA COMPLETA DE SUSCRIPCIONES ACTIVAS
-- Ejecutar en Supabase SQL Editor para revisar el estado actual

-- 1. SUSCRIPCIONES ACTIVAS CON INFORMACIÓN COMPLETA
SELECT 
    cs.id as subscription_id,
    cs.status as subscription_status,
    cs.start_date,
    cs.end_date,
    cs.next_billing_date,
    cs.monthly_price,
    cs.yearly_price,
    cs.discount_percentage,
    cs.discount_reason,
    cs.notes as subscription_notes,
    cs.created_at as subscription_created,
    cs.updated_at as subscription_updated,
    
    -- Información de la empresa
    c.id as company_id,
    c.name as company_name,
    c.status as company_status,
    c.contact_email,
    c.plan_id as company_plan_id,
    c.trial_ends_at,
    c.created_at as company_created,
    
    -- Información del plan
    p.id as plan_id,
    p.name as plan_name,
    p.description as plan_description,
    p.suggested_price as plan_suggested_price,
    p.billing_cycle,
    p.is_active as plan_is_active,
    
    -- Validaciones
    CASE 
        WHEN cs.status = 'active' AND (cs.end_date IS NULL OR cs.end_date > CURRENT_DATE) THEN 'VÁLIDA'
        WHEN cs.status = 'active' AND cs.end_date <= CURRENT_DATE THEN 'VENCIDA'
        WHEN cs.status != 'active' THEN 'INACTIVA'
        ELSE 'DESCONOCIDO'
    END as subscription_validity,
    
    CASE 
        WHEN c.status = 'active' THEN 'PUEDE FACTURAR'
        WHEN c.status = 'trial' THEN 'NO PUEDE FACTURAR (PRUEBA)'
        WHEN c.status = 'inactive' THEN 'NO PUEDE FACTURAR (INACTIVA)'
        ELSE 'ESTADO DESCONOCIDO'
    END as billing_status,
    
    -- Conteo de facturas asociadas
    (SELECT COUNT(*) FROM invoices i WHERE i.subscription_id = cs.id) as total_invoices,
    (SELECT COUNT(*) FROM invoices i WHERE i.subscription_id = cs.id AND i.status = 'paid') as paid_invoices,
    (SELECT COUNT(*) FROM invoices i WHERE i.subscription_id = cs.id AND i.status = 'pending') as pending_invoices

FROM company_subscriptions cs
LEFT JOIN companies c ON cs.company_id = c.id
LEFT JOIN plans p ON cs.plan_id = p.id
WHERE cs.status = 'active'
ORDER BY cs.created_at DESC;

-- 2. RESUMEN DE SUSCRIPCIONES POR ESTADO
SELECT 
    cs.status,
    COUNT(*) as total_subscriptions,
    COUNT(CASE WHEN c.status = 'active' THEN 1 END) as companies_active,
    COUNT(CASE WHEN c.status = 'trial' THEN 1 END) as companies_trial,
    COUNT(CASE WHEN c.status = 'inactive' THEN 1 END) as companies_inactive,
    SUM(cs.monthly_price) as total_monthly_revenue,
    AVG(cs.monthly_price) as avg_monthly_price
FROM company_subscriptions cs
LEFT JOIN companies c ON cs.company_id = c.id
GROUP BY cs.status
ORDER BY cs.status;

-- 3. EMPRESAS SIN SUSCRIPCIÓN ACTIVA
SELECT 
    c.id,
    c.name,
    c.status,
    c.plan_id,
    c.contact_email,
    c.trial_ends_at,
    CASE 
        WHEN c.plan_id IS NULL THEN 'SIN PLAN ASIGNADO'
        WHEN EXISTS(SELECT 1 FROM company_subscriptions cs WHERE cs.company_id = c.id AND cs.status = 'active') THEN 'TIENE SUSCRIPCIÓN ACTIVA'
        ELSE 'SIN SUSCRIPCIÓN ACTIVA'
    END as subscription_status
FROM companies c
WHERE NOT EXISTS(
    SELECT 1 FROM company_subscriptions cs 
    WHERE cs.company_id = c.id 
    AND cs.status = 'active'
    AND (cs.end_date IS NULL OR cs.end_date > CURRENT_DATE)
)
ORDER BY c.name;

-- 4. SUSCRIPCIONES PRÓXIMAS A VENCER (30 días)
SELECT 
    cs.id,
    c.name as company_name,
    cs.end_date,
    cs.monthly_price,
    cs.next_billing_date,
    (cs.end_date - CURRENT_DATE) as days_until_expiry
FROM company_subscriptions cs
JOIN companies c ON cs.company_id = c.id
WHERE cs.status = 'active'
AND cs.end_date IS NOT NULL
AND cs.end_date BETWEEN CURRENT_DATE AND (CURRENT_DATE + INTERVAL '30 days')
ORDER BY cs.end_date ASC;

-- 5. DIAGNÓSTICO DE PROBLEMAS COMUNES
SELECT 
    'Suscripciones activas sin empresa' as issue_type,
    COUNT(*) as count
FROM company_subscriptions cs
WHERE cs.status = 'active' 
AND NOT EXISTS(SELECT 1 FROM companies c WHERE c.id = cs.company_id)

UNION ALL

SELECT 
    'Suscripciones activas sin plan' as issue_type,
    COUNT(*) as count
FROM company_subscriptions cs
WHERE cs.status = 'active' 
AND NOT EXISTS(SELECT 1 FROM plans p WHERE p.id = cs.plan_id)

UNION ALL

SELECT 
    'Empresas activas sin suscripción' as issue_type,
    COUNT(*) as count
FROM companies c
WHERE c.status = 'active'
AND NOT EXISTS(
    SELECT 1 FROM company_subscriptions cs 
    WHERE cs.company_id = c.id 
    AND cs.status = 'active'
)

UNION ALL

SELECT 
    'Suscripciones con plan inactivo' as issue_type,
    COUNT(*) as count
FROM company_subscriptions cs
JOIN plans p ON cs.plan_id = p.id
WHERE cs.status = 'active' 
AND p.is_active = false;
