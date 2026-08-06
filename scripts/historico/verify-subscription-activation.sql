-- VERIFICAR ACTIVACIÓN DE SUSCRIPCIONES
-- Ejecutar después de activar suscripciones para verificar que todo esté correcto

-- 1. VERIFICAR EMPRESAS QUE CAMBIARON DE ESTADO
SELECT 
    c.id,
    c.name,
    c.status,
    c.plan_id,
    c.trial_ends_at,
    c.updated_at,
    
    -- Información de suscripción activa
    cs.id as subscription_id,
    cs.status as subscription_status,
    cs.start_date,
    cs.end_date,
    cs.monthly_price,
    
    -- Información del plan
    p.name as plan_name,
    p.is_active as plan_active
    
FROM companies c
LEFT JOIN company_subscriptions cs ON c.id = cs.company_id AND cs.status = 'active'
LEFT JOIN plans p ON c.plan_id = p.id
WHERE c.status = 'active'
ORDER BY c.updated_at DESC;

-- 2. EMPRESAS ACTIVAS SIN SUSCRIPCIÓN (PROBLEMA)
SELECT 
    c.id,
    c.name,
    c.status,
    c.plan_id,
    'SIN SUSCRIPCIÓN ACTIVA' as issue
FROM companies c
WHERE c.status = 'active'
AND NOT EXISTS (
    SELECT 1 FROM company_subscriptions cs 
    WHERE cs.company_id = c.id 
    AND cs.status = 'active'
    AND (cs.end_date IS NULL OR cs.end_date > CURRENT_DATE)
);

-- 3. SUSCRIPCIONES ACTIVAS SIN EMPRESA ACTIVA (PROBLEMA)
SELECT 
    cs.id as subscription_id,
    c.name as company_name,
    c.status as company_status,
    cs.status as subscription_status,
    'EMPRESA NO ACTIVA CON SUSCRIPCIÓN ACTIVA' as issue
FROM company_subscriptions cs
JOIN companies c ON cs.company_id = c.id
WHERE cs.status = 'active'
AND c.status != 'active';

-- 4. RESUMEN DE ACTIVACIONES RECIENTES (ÚLTIMAS 24 HORAS)
SELECT 
    'Empresas activadas hoy' as metric,
    COUNT(*) as count
FROM companies 
WHERE status = 'active' 
AND updated_at >= (CURRENT_TIMESTAMP - INTERVAL '24 hours')

UNION ALL

SELECT 
    'Suscripciones creadas hoy' as metric,
    COUNT(*) as count
FROM company_subscriptions 
WHERE status = 'active' 
AND created_at >= (CURRENT_TIMESTAMP - INTERVAL '24 hours')

UNION ALL

SELECT 
    'Empresas que pueden facturar' as metric,
    COUNT(*) as count
FROM companies c
WHERE c.status = 'active'
AND c.plan_id IS NOT NULL
AND EXISTS (
    SELECT 1 FROM company_subscriptions cs 
    WHERE cs.company_id = c.id 
    AND cs.status = 'active'
    AND (cs.end_date IS NULL OR cs.end_date > CURRENT_DATE)
)
AND EXISTS (
    SELECT 1 FROM plans p 
    WHERE p.id = c.plan_id 
    AND p.is_active = true
);

-- 5. PRÓXIMAS SUSCRIPCIONES A VENCER (30 DÍAS)
SELECT 
    c.name as company_name,
    cs.end_date,
    cs.monthly_price,
    (cs.end_date - CURRENT_DATE) as days_remaining,
    CASE 
        WHEN (cs.end_date - CURRENT_DATE) <= 7 THEN 'CRÍTICO'
        WHEN (cs.end_date - CURRENT_DATE) <= 15 THEN 'URGENTE'
        ELSE 'ATENCIÓN'
    END as priority
FROM company_subscriptions cs
JOIN companies c ON cs.company_id = c.id
WHERE cs.status = 'active'
AND cs.end_date IS NOT NULL
AND cs.end_date BETWEEN CURRENT_DATE AND (CURRENT_DATE + INTERVAL '30 days')
ORDER BY cs.end_date ASC;
