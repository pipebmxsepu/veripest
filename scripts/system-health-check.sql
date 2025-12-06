-- DIAGNÓSTICO COMPLETO DEL SISTEMA VERIPEST
-- Este script revisa todos los módulos y verifica que el flujo esté funcionando correctamente

-- ========================================
-- 1. ESTADO GENERAL DEL SISTEMA
-- ========================================

SELECT '🏥 DIAGNÓSTICO GENERAL DEL SISTEMA' as seccion;

-- Conteo general de entidades principales
SELECT 
    'Empresas' as entidad,
    COUNT(*) as total,
    COUNT(CASE WHEN status = 'active' THEN 1 END) as activas,
    COUNT(CASE WHEN status = 'trial' THEN 1 END) as en_prueba,
    COUNT(CASE WHEN status = 'inactive' THEN 1 END) as inactivas,
    COUNT(CASE WHEN status = 'suspended' THEN 1 END) as suspendidas
FROM companies

UNION ALL

SELECT 
    'Planes' as entidad,
    COUNT(*) as total,
    COUNT(CASE WHEN is_active = true THEN 1 END) as activas,
    0 as en_prueba,
    COUNT(CASE WHEN is_active = false THEN 1 END) as inactivas,
    0 as suspendidas
FROM plans

UNION ALL

SELECT 
    'Suscripciones' as entidad,
    COUNT(*) as total,
    COUNT(CASE WHEN status = 'active' THEN 1 END) as activas,
    COUNT(CASE WHEN status = 'paused' THEN 1 END) as en_prueba,
    COUNT(CASE WHEN status = 'cancelled' THEN 1 END) as inactivas,
    0 as suspendidas
FROM company_subscriptions

UNION ALL

SELECT 
    'Facturas' as entidad,
    COUNT(*) as total,
    COUNT(CASE WHEN status = 'paid' THEN 1 END) as activas,
    COUNT(CASE WHEN status = 'pending' THEN 1 END) as en_prueba,
    COUNT(CASE WHEN status = 'overdue' THEN 1 END) as inactivas,
    COUNT(CASE WHEN status = 'cancelled' THEN 1 END) as suspendidas
FROM invoices;

-- ========================================
-- 2. VERIFICACIÓN DEL FLUJO CORRECTO
-- ========================================

SELECT '🔄 VERIFICACIÓN DEL FLUJO EMPRESA → SUSCRIPCIÓN → FACTURA' as seccion;

-- Empresas con estado consistente
WITH empresa_analysis AS (
    SELECT 
        c.id,
        c.name,
        c.status as empresa_status,
        c.plan_id,
        p.name as plan_name,
        p.is_active as plan_activo,
        cs.id as subscription_id,
        cs.status as subscription_status,
        cs.next_billing_date,
        CASE 
            WHEN c.status = 'active' AND cs.status = 'active' AND p.is_active = true 
            THEN '✅ CONSISTENTE - Puede ser facturada'
            WHEN c.status = 'trial' AND cs.id IS NULL 
            THEN '🔄 CORRECTO - En prueba, lista para suscribir'
            WHEN c.status = 'active' AND cs.id IS NULL 
            THEN '⚠️ INCONSISTENTE - Activa sin suscripción'
            WHEN c.status = 'trial' AND cs.status = 'active' 
            THEN '⚠️ INCONSISTENTE - En prueba con suscripción activa'
            WHEN cs.status = 'active' AND p.is_active = false 
            THEN '❌ ERROR - Suscripción activa con plan inactivo'
            ELSE '❓ ESTADO NO DETERMINADO'
        END as estado_flujo
    FROM companies c
    LEFT JOIN plans p ON c.plan_id = p.id
    LEFT JOIN company_subscriptions cs ON c.id = cs.company_id AND cs.status = 'active'
)
SELECT 
    estado_flujo,
    COUNT(*) as cantidad_empresas,
    ROUND(COUNT(*) * 100.0 / (SELECT COUNT(*) FROM companies), 1) as porcentaje
FROM empresa_analysis
GROUP BY estado_flujo
ORDER BY cantidad_empresas DESC;

-- ========================================
-- 3. MÓDULO EMPRESAS - ESTADO
-- ========================================

SELECT '🏢 MÓDULO EMPRESAS - ANÁLISIS DETALLADO' as seccion;

-- Empresas por región y estado
SELECT 
    COALESCE(region, 'Sin región') as region,
    status,
    COUNT(*) as cantidad
FROM companies
GROUP BY region, status
ORDER BY region, status;

-- Empresas con información completa vs incompleta
SELECT 
    CASE 
        WHEN contact_name IS NOT NULL AND contact_email IS NOT NULL AND contact_phone IS NOT NULL 
             AND region IS NOT NULL AND city IS NOT NULL 
        THEN '✅ Información completa'
        ELSE '⚠️ Información incompleta'
    END as completitud_datos,
    COUNT(*) as cantidad
FROM companies
GROUP BY 
    CASE 
        WHEN contact_name IS NOT NULL AND contact_email IS NOT NULL AND contact_phone IS NOT NULL 
             AND region IS NOT NULL AND city IS NOT NULL 
        THEN '✅ Información completa'
        ELSE '⚠️ Información incompleta'
    END;

-- ========================================
-- 4. MÓDULO PLANES - ESTADO
-- ========================================

SELECT '💳 MÓDULO PLANES - ANÁLISIS DETALLADO' as seccion;

-- Planes con sus estadísticas de uso
SELECT 
    p.name as plan_nombre,
    p.suggested_price,
    p.billing_cycle,
    p.is_active,
    COUNT(c.id) as empresas_asignadas,
    COUNT(cs.id) as suscripciones_activas,
    COALESCE(SUM(cs.monthly_price), 0) as ingresos_mensuales
FROM plans p
LEFT JOIN companies c ON p.id = c.plan_id
LEFT JOIN company_subscriptions cs ON p.id = cs.plan_id AND cs.status = 'active'
GROUP BY p.id, p.name, p.suggested_price, p.billing_cycle, p.is_active
ORDER BY p.is_active DESC, suscripciones_activas DESC;

-- ========================================
-- 5. MÓDULO FACTURACIÓN - ESTADO
-- ========================================

SELECT '💰 MÓDULO FACTURACIÓN - ANÁLISIS DETALLADO' as seccion;

-- Resumen financiero
SELECT 
    'Ingresos totales (facturas pagadas)' as metrica,
    COALESCE(SUM(total_amount), 0) as valor_clp
FROM invoices 
WHERE status = 'paid'

UNION ALL

SELECT 
    'Pendiente de cobro' as metrica,
    COALESCE(SUM(total_amount), 0) as valor_clp
FROM invoices 
WHERE status = 'pending'

UNION ALL

SELECT 
    'Facturas vencidas' as metrica,
    COALESCE(SUM(total_amount), 0) as valor_clp
FROM invoices 
WHERE status = 'pending' AND due_date < CURRENT_DATE

UNION ALL

SELECT 
    'Ingresos recurrentes mensuales' as metrica,
    COALESCE(SUM(monthly_price), 0) as valor_clp
FROM company_subscriptions 
WHERE status = 'active';

-- Facturas por mes (últimos 6 meses)
SELECT 
    TO_CHAR(issue_date, 'YYYY-MM') as mes,
    COUNT(*) as cantidad_facturas,
    SUM(total_amount) as monto_total,
    COUNT(CASE WHEN status = 'paid' THEN 1 END) as pagadas,
    COUNT(CASE WHEN status = 'pending' THEN 1 END) as pendientes
FROM invoices
WHERE issue_date >= CURRENT_DATE - INTERVAL '6 months'
GROUP BY TO_CHAR(issue_date, 'YYYY-MM')
ORDER BY mes DESC;

-- ========================================
-- 6. VERIFICACIÓN DE INTEGRIDAD DE DATOS
-- ========================================

SELECT '🔍 VERIFICACIÓN DE INTEGRIDAD DE DATOS' as seccion;

-- Verificar referencias huérfanas
SELECT 
    'Empresas con plan_id inválido' as problema,
    COUNT(*) as cantidad
FROM companies c
LEFT JOIN plans p ON c.plan_id = p.id
WHERE c.plan_id IS NOT NULL AND p.id IS NULL

UNION ALL

SELECT 
    'Suscripciones con company_id inválido' as problema,
    COUNT(*) as cantidad
FROM company_subscriptions cs
LEFT JOIN companies c ON cs.company_id = c.id
WHERE c.id IS NULL

UNION ALL

SELECT 
    'Suscripciones con plan_id inválido' as problema,
    COUNT(*) as cantidad
FROM company_subscriptions cs
LEFT JOIN plans p ON cs.plan_id = p.id
WHERE p.id IS NULL

UNION ALL

SELECT 
    'Facturas con company_id inválido' as problema,
    COUNT(*) as cantidad
FROM invoices i
LEFT JOIN companies c ON i.company_id = c.id
WHERE c.id IS NULL

UNION ALL

SELECT 
    'Facturas con subscription_id inválido' as problema,
    COUNT(*) as cantidad
FROM invoices i
LEFT JOIN company_subscriptions cs ON i.subscription_id = cs.id
WHERE i.subscription_id IS NOT NULL AND cs.id IS NULL;

-- ========================================
-- 7. EMPRESAS LISTAS PARA PRÓXIMOS PASOS
-- ========================================

SELECT '🎯 EMPRESAS LISTAS PARA PRÓXIMOS PASOS' as seccion;

-- Empresas listas para suscribir
SELECT 
    'LISTAS PARA SUSCRIBIR' as categoria,
    c.name as empresa,
    c.status,
    c.contact_email,
    CASE 
        WHEN c.trial_ends_at IS NOT NULL AND c.trial_ends_at < CURRENT_DATE 
        THEN '⏰ URGENTE - Prueba vencida'
        WHEN c.trial_ends_at IS NOT NULL 
        THEN '🔄 En prueba hasta ' || c.trial_ends_at::text
        ELSE '💤 Inactiva'
    END as detalle
FROM companies c
LEFT JOIN company_subscriptions cs ON c.id = cs.company_id AND cs.status = 'active'
WHERE cs.id IS NULL 
AND c.status IN ('trial', 'inactive')
ORDER BY 
    CASE WHEN c.trial_ends_at < CURRENT_DATE THEN 1 ELSE 2 END,
    c.trial_ends_at ASC NULLS LAST;

-- Empresas con suscripción activa listas para facturar
SELECT 
    'LISTAS PARA FACTURAR' as categoria,
    c.name as empresa,
    p.name as plan,
    cs.monthly_price,
    cs.next_billing_date,
    CASE 
        WHEN cs.next_billing_date <= CURRENT_DATE 
        THEN '⏰ FACTURACIÓN PENDIENTE'
        ELSE '✅ Al día'
    END as estado_facturacion
FROM companies c
JOIN company_subscriptions cs ON c.id = cs.company_id AND cs.status = 'active'
JOIN plans p ON cs.plan_id = p.id
WHERE c.status = 'active'
ORDER BY cs.next_billing_date ASC;

-- ========================================
-- 8. RESUMEN EJECUTIVO
-- ========================================

SELECT '📊 RESUMEN EJECUTIVO DEL SISTEMA' as seccion;

WITH system_stats AS (
    SELECT 
        (SELECT COUNT(*) FROM companies) as total_empresas,
        (SELECT COUNT(*) FROM companies WHERE status = 'active') as empresas_activas,
        (SELECT COUNT(*) FROM company_subscriptions WHERE status = 'active') as suscripciones_activas,
        (SELECT COUNT(*) FROM invoices WHERE status = 'paid') as facturas_pagadas,
        (SELECT COALESCE(SUM(monthly_price), 0) FROM company_subscriptions WHERE status = 'active') as mrr,
        (SELECT COALESCE(SUM(total_amount), 0) FROM invoices WHERE status = 'paid') as ingresos_totales
)
SELECT 
    '📈 Empresas registradas: ' || total_empresas as metricas_clave,
    '🏢 Empresas activas: ' || empresas_activas || ' (' || ROUND(empresas_activas * 100.0 / NULLIF(total_empresas, 0), 1) || '%)' as conversion,
    '💳 Suscripciones activas: ' || suscripciones_activas as suscripciones,
    '💰 MRR (Ingresos recurrentes): $' || TO_CHAR(mrr, 'FM999,999,999') as ingresos_recurrentes,
    '🧾 Facturas pagadas: ' || facturas_pagadas as facturacion,
    '💵 Ingresos totales: $' || TO_CHAR(ingresos_totales, 'FM999,999,999') as ingresos_acumulados
FROM system_stats;

-- Estado de salud general
SELECT 
    CASE 
        WHEN (SELECT COUNT(*) FROM companies c 
              LEFT JOIN company_subscriptions cs ON c.id = cs.company_id AND cs.status = 'active'
              WHERE c.status = 'active' AND cs.id IS NULL) = 0
        THEN '✅ SISTEMA SALUDABLE - No hay inconsistencias críticas'
        ELSE '⚠️ ATENCIÓN REQUERIDA - Hay empresas activas sin suscripción'
    END as estado_salud_sistema;

SELECT '🎉 DIAGNÓSTICO COMPLETADO' as fin_diagnostico;
