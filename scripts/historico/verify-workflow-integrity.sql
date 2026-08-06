-- VERIFICACIÓN DE INTEGRIDAD DEL FLUJO DE TRABAJO
-- Este script verifica que el flujo Empresa → Plan → Suscripción → Factura esté funcionando correctamente

SELECT '🔄 VERIFICACIÓN DE INTEGRIDAD DEL FLUJO DE TRABAJO' as titulo;

-- ========================================
-- 1. VERIFICACIÓN DEL FLUJO DE SUSCRIPCIONES
-- ========================================

SELECT '📋 FLUJO DE SUSCRIPCIONES' as seccion;

-- Verificar que todas las empresas activas tengan suscripción
SELECT 
    'Empresas activas SIN suscripción (PROBLEMA)' as verificacion,
    COUNT(*) as cantidad,
    CASE 
        WHEN COUNT(*) = 0 THEN '✅ CORRECTO'
        ELSE '❌ REQUIERE ATENCIÓN'
    END as estado
FROM companies c
LEFT JOIN company_subscriptions cs ON c.id = cs.company_id AND cs.status = 'active'
WHERE c.status = 'active' AND cs.id IS NULL

UNION ALL

SELECT 
    'Empresas en trial CON suscripción activa (PROBLEMA)' as verificacion,
    COUNT(*) as cantidad,
    CASE 
        WHEN COUNT(*) = 0 THEN '✅ CORRECTO'
        ELSE '❌ REQUIERE ATENCIÓN'
    END as estado
FROM companies c
JOIN company_subscriptions cs ON c.id = cs.company_id AND cs.status = 'active'
WHERE c.status = 'trial'

UNION ALL

SELECT 
    'Suscripciones activas con planes inactivos (PROBLEMA)' as verificacion,
    COUNT(*) as cantidad,
    CASE 
        WHEN COUNT(*) = 0 THEN '✅ CORRECTO'
        ELSE '❌ REQUIERE ATENCIÓN'
    END as estado
FROM company_subscriptions cs
JOIN plans p ON cs.plan_id = p.id
WHERE cs.status = 'active' AND p.is_active = false;

-- ========================================
-- 2. VERIFICACIÓN DEL FLUJO DE FACTURACIÓN
-- ========================================

SELECT '💰 FLUJO DE FACTURACIÓN' as seccion;

-- Verificar que las suscripciones activas puedan generar facturas
SELECT 
    'Suscripciones activas listas para facturar' as verificacion,
    COUNT(*) as cantidad,
    '✅ DISPONIBLES' as estado
FROM company_subscriptions cs
JOIN companies c ON cs.company_id = c.id
JOIN plans p ON cs.plan_id = p.id
WHERE cs.status = 'active' 
AND c.status = 'active' 
AND p.is_active = true

UNION ALL

SELECT 
    'Suscripciones con facturación pendiente' as verificacion,
    COUNT(*) as cantidad,
    CASE 
        WHEN COUNT(*) > 0 THEN '⏰ ACCIÓN REQUERIDA'
        ELSE '✅ AL DÍA'
    END as estado
FROM company_subscriptions cs
JOIN companies c ON cs.company_id = c.id
WHERE cs.status = 'active' 
AND c.status = 'active'
AND cs.next_billing_date <= CURRENT_DATE

UNION ALL

SELECT 
    'Facturas huérfanas (sin suscripción válida)' as verificacion,
    COUNT(*) as cantidad,
    CASE 
        WHEN COUNT(*) = 0 THEN '✅ CORRECTO'
        ELSE '❌ REQUIERE LIMPIEZA'
    END as estado
FROM invoices i
LEFT JOIN company_subscriptions cs ON i.subscription_id = cs.id
WHERE i.subscription_id IS NOT NULL AND cs.id IS NULL;

-- ========================================
-- 3. VERIFICACIÓN DE CONSISTENCIA DE PLANES
-- ========================================

SELECT '📋 CONSISTENCIA DE PLANES' as seccion;

-- Verificar que los planes asignados estén activos
SELECT 
    p.name as plan_nombre,
    p.is_active as plan_activo,
    COUNT(c.id) as empresas_asignadas,
    COUNT(cs.id) as suscripciones_activas,
    CASE 
        WHEN p.is_active = false AND (COUNT(c.id) > 0 OR COUNT(cs.id) > 0)
        THEN '⚠️ PLAN INACTIVO CON ASIGNACIONES'
        WHEN p.is_active = true AND COUNT(cs.id) = 0
        THEN '💤 PLAN ACTIVO SIN USO'
        WHEN p.is_active = true AND COUNT(cs.id) > 0
        THEN '✅ PLAN EN USO CORRECTO'
        ELSE '✅ PLAN INACTIVO SIN ASIGNACIONES'
    END as estado_plan
FROM plans p
LEFT JOIN companies c ON p.id = c.plan_id
LEFT JOIN company_subscriptions cs ON p.id = cs.plan_id AND cs.status = 'active'
GROUP BY p.id, p.name, p.is_active
ORDER BY p.is_active DESC, suscripciones_activas DESC;

-- ========================================
-- 4. VERIFICACIÓN DE FECHAS Y VENCIMIENTOS
-- ========================================

SELECT '📅 FECHAS Y VENCIMIENTOS' as seccion;

-- Verificar fechas de trial
SELECT 
    'Empresas con trial vencido' as verificacion,
    COUNT(*) as cantidad,
    CASE 
        WHEN COUNT(*) > 0 THEN '⏰ REQUIERE SEGUIMIENTO'
        ELSE '✅ SIN TRIALS VENCIDOS'
    END as estado
FROM companies
WHERE status = 'trial' 
AND trial_ends_at IS NOT NULL 
AND trial_ends_at < CURRENT_DATE

UNION ALL

SELECT 
    'Suscripciones con fecha de facturación pasada' as verificacion,
    COUNT(*) as cantidad,
    CASE 
        WHEN COUNT(*) > 0 THEN '⏰ FACTURACIÓN PENDIENTE'
        ELSE '✅ FACTURACIÓN AL DÍA'
    END as estado
FROM company_subscriptions
WHERE status = 'active' 
AND next_billing_date <= CURRENT_DATE

UNION ALL

SELECT 
    'Facturas vencidas sin pagar' as verificacion,
    COUNT(*) as cantidad,
    CASE 
        WHEN COUNT(*) > 0 THEN '❌ REQUIERE COBRANZA'
        ELSE '✅ SIN FACTURAS VENCIDAS'
    END as estado
FROM invoices
WHERE status = 'pending' 
AND due_date < CURRENT_DATE;

-- ========================================
-- 5. VERIFICACIÓN DE INTEGRIDAD REFERENCIAL
-- ========================================

SELECT '🔗 INTEGRIDAD REFERENCIAL' as seccion;

-- Verificar todas las referencias entre tablas
WITH integrity_check AS (
    SELECT 
        'companies.plan_id → plans.id' as referencia,
        COUNT(*) as registros_huerfanos
    FROM companies c
    LEFT JOIN plans p ON c.plan_id = p.id
    WHERE c.plan_id IS NOT NULL AND p.id IS NULL
    
    UNION ALL
    
    SELECT 
        'company_subscriptions.company_id → companies.id' as referencia,
        COUNT(*) as registros_huerfanos
    FROM company_subscriptions cs
    LEFT JOIN companies c ON cs.company_id = c.id
    WHERE c.id IS NULL
    
    UNION ALL
    
    SELECT 
        'company_subscriptions.plan_id → plans.id' as referencia,
        COUNT(*) as registros_huerfanos
    FROM company_subscriptions cs
    LEFT JOIN plans p ON cs.plan_id = p.id
    WHERE p.id IS NULL
    
    UNION ALL
    
    SELECT 
        'invoices.company_id → companies.id' as referencia,
        COUNT(*) as registros_huerfanos
    FROM invoices i
    LEFT JOIN companies c ON i.company_id = c.id
    WHERE c.id IS NULL
    
    UNION ALL
    
    SELECT 
        'invoices.subscription_id → company_subscriptions.id' as referencia,
        COUNT(*) as registros_huerfanos
    FROM invoices i
    LEFT JOIN company_subscriptions cs ON i.subscription_id = cs.id
    WHERE i.subscription_id IS NOT NULL AND cs.id IS NULL
)
SELECT 
    referencia,
    registros_huerfanos,
    CASE 
        WHEN registros_huerfanos = 0 THEN '✅ ÍNTEGRO'
        ELSE '❌ REQUIERE LIMPIEZA'
    END as estado_integridad
FROM integrity_check
ORDER BY registros_huerfanos DESC;

-- ========================================
-- 6. PRÓXIMAS ACCIONES RECOMENDADAS
-- ========================================

SELECT '🎯 PRÓXIMAS ACCIONES RECOMENDADAS' as seccion;

-- Acciones prioritarias basadas en el estado del sistema
WITH acciones_recomendadas AS (
    SELECT 
        1 as prioridad,
        'CRÍTICO' as nivel,
        'Corregir empresas activas sin suscripción' as accion,
        COUNT(*) as cantidad_afectada
    FROM companies c
    LEFT JOIN company_subscriptions cs ON c.id = cs.company_id AND cs.status = 'active'
    WHERE c.status = 'active' AND cs.id IS NULL
    HAVING COUNT(*) > 0
    
    UNION ALL
    
    SELECT 
        2 as prioridad,
        'ALTO' as nivel,
        'Facturar suscripciones con fecha vencida' as accion,
        COUNT(*) as cantidad_afectada
    FROM company_subscriptions cs
    JOIN companies c ON cs.company_id = c.id
    WHERE cs.status = 'active' 
    AND c.status = 'active'
    AND cs.next_billing_date <= CURRENT_DATE
    HAVING COUNT(*) > 0
    
    UNION ALL
    
    SELECT 
        3 as prioridad,
        'MEDIO' as nivel,
        'Seguimiento a trials vencidos' as accion,
        COUNT(*) as cantidad_afectada
    FROM companies
    WHERE status = 'trial' 
    AND trial_ends_at IS NOT NULL 
    AND trial_ends_at < CURRENT_DATE
    HAVING COUNT(*) > 0
    
    UNION ALL
    
    SELECT 
        4 as prioridad,
        'BAJO' as nivel,
        'Cobranza de facturas vencidas' as accion,
        COUNT(*) as cantidad_afectada
    FROM invoices
    WHERE status = 'pending' 
    AND due_date < CURRENT_DATE
    HAVING COUNT(*) > 0
)
SELECT 
    prioridad,
    nivel,
    accion,
    cantidad_afectada || ' registros' as detalle
FROM acciones_recomendadas
ORDER BY prioridad;

-- ========================================
-- 7. RESUMEN DE SALUD DEL FLUJO
-- ========================================

SELECT '📊 RESUMEN DE SALUD DEL FLUJO' as seccion;

WITH health_metrics AS (
    SELECT 
        (SELECT COUNT(*) FROM companies WHERE status = 'active') as empresas_activas,
        (SELECT COUNT(*) FROM company_subscriptions WHERE status = 'active') as suscripciones_activas,
        (SELECT COUNT(*) FROM companies c 
         LEFT JOIN company_subscriptions cs ON c.id = cs.company_id AND cs.status = 'active'
         WHERE c.status = 'active' AND cs.id IS NULL) as empresas_sin_suscripcion,
        (SELECT COUNT(*) FROM company_subscriptions cs
         JOIN companies c ON cs.company_id = c.id
         WHERE cs.status = 'active' 
         AND c.status = 'active'
         AND cs.next_billing_date <= CURRENT_DATE) as facturacion_pendiente
)
SELECT 
    CASE 
        WHEN empresas_sin_suscripcion = 0 AND facturacion_pendiente = 0
        THEN '🟢 FLUJO SALUDABLE'
        WHEN empresas_sin_suscripcion > 0 OR facturacion_pendiente > 5
        THEN '🔴 FLUJO REQUIERE ATENCIÓN INMEDIATA'
        ELSE '🟡 FLUJO CON TAREAS PENDIENTES'
    END as estado_general_flujo,
    
    'Empresas activas: ' || empresas_activas as metricas,
    'Suscripciones activas: ' || suscripciones_activas as suscripciones,
    'Empresas sin suscripción: ' || empresas_sin_suscripcion as problemas,
    'Facturación pendiente: ' || facturacion_pendiente as pendientes
FROM health_metrics;

SELECT '✅ VERIFICACIÓN DE FLUJO COMPLETADA' as fin_verificacion;
