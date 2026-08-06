-- REPORTE DE ESTADO DE MÓDULOS DEL SISTEMA VERIPEST
-- Este script genera un reporte detallado del estado de cada módulo

SELECT '📋 REPORTE DE ESTADO DE MÓDULOS - VERIPEST' as titulo;

-- ========================================
-- 1. MÓDULO DE GESTIÓN DE EMPRESAS
-- ========================================

SELECT '🏢 MÓDULO: GESTIÓN DE EMPRESAS' as modulo;

-- Estado general de empresas
SELECT 
    'ESTADO GENERAL' as categoria,
    status as estado,
    COUNT(*) as cantidad,
    ROUND(COUNT(*) * 100.0 / (SELECT COUNT(*) FROM companies), 1) as porcentaje
FROM companies
GROUP BY status
ORDER BY cantidad DESC;

-- Completitud de datos de empresas
SELECT 
    'COMPLETITUD DE DATOS' as categoria,
    CASE 
        WHEN contact_name IS NOT NULL AND contact_email IS NOT NULL 
             AND contact_phone IS NOT NULL AND region IS NOT NULL 
             AND city IS NOT NULL AND address IS NOT NULL
        THEN 'Datos completos'
        WHEN contact_name IS NOT NULL AND contact_email IS NOT NULL
        THEN 'Datos básicos'
        ELSE 'Datos incompletos'
    END as nivel_completitud,
    COUNT(*) as cantidad,
    ROUND(COUNT(*) * 100.0 / (SELECT COUNT(*) FROM companies), 1) as porcentaje
FROM companies
GROUP BY 
    CASE 
        WHEN contact_name IS NOT NULL AND contact_email IS NOT NULL 
             AND contact_phone IS NOT NULL AND region IS NOT NULL 
             AND city IS NOT NULL AND address IS NOT NULL
        THEN 'Datos completos'
        WHEN contact_name IS NOT NULL AND contact_email IS NOT NULL
        THEN 'Datos básicos'
        ELSE 'Datos incompletos'
    END
ORDER BY cantidad DESC;

-- Distribución geográfica
SELECT 
    'DISTRIBUCIÓN GEOGRÁFICA' as categoria,
    COALESCE(region, 'Sin especificar') as region,
    COUNT(*) as empresas,
    ROUND(COUNT(*) * 100.0 / (SELECT COUNT(*) FROM companies), 1) as porcentaje
FROM companies
GROUP BY region
ORDER BY empresas DESC;

-- Salud del módulo de empresas
SELECT 
    'SALUD DEL MÓDULO' as categoria,
    CASE 
        WHEN (SELECT COUNT(*) FROM companies WHERE contact_email IS NULL) = 0
        THEN '🟢 SALUDABLE - Todas las empresas tienen email'
        WHEN (SELECT COUNT(*) FROM companies WHERE contact_email IS NULL) < 
             (SELECT COUNT(*) FROM companies) * 0.1
        THEN '🟡 ACEPTABLE - Menos del 10% sin email'
        ELSE '🔴 REQUIERE ATENCIÓN - Muchas empresas sin email'
    END as estado_salud,
    (SELECT COUNT(*) FROM companies WHERE contact_email IS NOT NULL) as empresas_con_email,
    (SELECT COUNT(*) FROM companies WHERE contact_email IS NULL) as empresas_sin_email
FROM (SELECT 1) as dummy;

-- ========================================
-- 2. MÓDULO DE PLANES
-- ========================================

SELECT '💳 MÓDULO: PLANES DE SUSCRIPCIÓN' as modulo;

-- Estado de planes
SELECT 
    'ESTADO DE PLANES' as categoria,
    p.name as plan_nombre,
    p.suggested_price as precio_sugerido,
    p.billing_cycle as ciclo_facturacion,
    p.is_active as activo,
    COUNT(DISTINCT c.id) as empresas_asignadas,
    COUNT(DISTINCT cs.id) as suscripciones_activas,
    COALESCE(SUM(cs.monthly_price), 0) as ingresos_mensuales
FROM plans p
LEFT JOIN companies c ON p.id = c.plan_id
LEFT JOIN company_subscriptions cs ON p.id = cs.plan_id AND cs.status = 'active'
GROUP BY p.id, p.name, p.suggested_price, p.billing_cycle, p.is_active
ORDER BY p.is_active DESC, suscripciones_activas DESC;

-- Utilización de planes
SELECT 
    'UTILIZACIÓN DE PLANES' as categoria,
    CASE 
        WHEN COUNT(cs.id) = 0 THEN 'Sin uso'
        WHEN COUNT(cs.id) BETWEEN 1 AND 5 THEN 'Uso bajo (1-5)'
        WHEN COUNT(cs.id) BETWEEN 6 AND 20 THEN 'Uso medio (6-20)'
        ELSE 'Uso alto (20+)'
    END as nivel_uso,
    COUNT(DISTINCT p.id) as cantidad_planes
FROM plans p
LEFT JOIN company_subscriptions cs ON p.id = cs.plan_id AND cs.status = 'active'
WHERE p.is_active = true
GROUP BY 
    CASE 
        WHEN COUNT(cs.id) = 0 THEN 'Sin uso'
        WHEN COUNT(cs.id) BETWEEN 1 AND 5 THEN 'Uso bajo (1-5)'
        WHEN COUNT(cs.id) BETWEEN 6 AND 20 THEN 'Uso medio (6-20)'
        ELSE 'Uso alto (20+)'
    END;

-- Salud del módulo de planes
SELECT 
    'SALUD DEL MÓDULO' as categoria,
    CASE 
        WHEN (SELECT COUNT(*) FROM plans WHERE is_active = true) >= 3
        THEN '🟢 SALUDABLE - Suficientes planes activos'
        WHEN (SELECT COUNT(*) FROM plans WHERE is_active = true) >= 1
        THEN '🟡 BÁSICO - Pocos planes disponibles'
        ELSE '🔴 CRÍTICO - Sin planes activos'
    END as estado_salud,
    (SELECT COUNT(*) FROM plans WHERE is_active = true) as planes_activos,
    (SELECT COUNT(*) FROM plans WHERE is_active = false) as planes_inactivos
FROM (SELECT 1) as dummy;

-- ========================================
-- 3. MÓDULO DE SUSCRIPCIONES
-- ========================================

SELECT '📋 MÓDULO: SUSCRIPCIONES' as modulo;

-- Estado de suscripciones
SELECT 
    'ESTADO DE SUSCRIPCIONES' as categoria,
    status as estado,
    COUNT(*) as cantidad,
    ROUND(COUNT(*) * 100.0 / (SELECT COUNT(*) FROM company_subscriptions), 1) as porcentaje,
    COALESCE(SUM(monthly_price), 0) as ingresos_mensuales
FROM company_subscriptions
GROUP BY status
ORDER BY cantidad DESC;

-- Próximas facturaciones
SELECT 
    'PRÓXIMAS FACTURACIONES' as categoria,
    CASE 
        WHEN next_billing_date <= CURRENT_DATE THEN 'Vencida'
        WHEN next_billing_date <= CURRENT_DATE + INTERVAL '7 days' THEN 'Esta semana'
        WHEN next_billing_date <= CURRENT_DATE + INTERVAL '30 days' THEN 'Este mes'
        ELSE 'Más de un mes'
    END as periodo,
    COUNT(*) as cantidad_suscripciones,
    SUM(monthly_price) as monto_total
FROM company_subscriptions
WHERE status = 'active'
GROUP BY 
    CASE 
        WHEN next_billing_date <= CURRENT_DATE THEN 'Vencida'
        WHEN next_billing_date <= CURRENT_DATE + INTERVAL '7 days' THEN 'Esta semana'
        WHEN next_billing_date <= CURRENT_DATE + INTERVAL '30 days' THEN 'Este mes'
        ELSE 'Más de un mes'
    END
ORDER BY 
    CASE 
        WHEN next_billing_date <= CURRENT_DATE THEN 1
        WHEN next_billing_date <= CURRENT_DATE + INTERVAL '7 days' THEN 2
        WHEN next_billing_date <= CURRENT_DATE + INTERVAL '30 days' THEN 3
        ELSE 4
    END;

-- Salud del módulo de suscripciones
SELECT 
    'SALUD DEL MÓDULO' as categoria,
    CASE 
        WHEN (SELECT COUNT(*) FROM company_subscriptions cs
              JOIN companies c ON cs.company_id = c.id
              WHERE cs.status = 'active' AND c.status = 'active') = 
             (SELECT COUNT(*) FROM companies WHERE status = 'active')
        THEN '🟢 PERFECTO - Todas las empresas activas tienen suscripción'
        WHEN (SELECT COUNT(*) FROM companies c
              LEFT JOIN company_subscriptions cs ON c.id = cs.company_id AND cs.status = 'active'
              WHERE c.status = 'active' AND cs.id IS NULL) = 0
        THEN '🟢 SALUDABLE - Consistencia correcta'
        ELSE '🔴 REQUIERE ATENCIÓN - Hay inconsistencias'
    END as estado_salud,
    (SELECT COUNT(*) FROM company_subscriptions WHERE status = 'active') as suscripciones_activas,
    (SELECT COUNT(*) FROM companies WHERE status = 'active') as empresas_activas
FROM (SELECT 1) as dummy;

-- ========================================
-- 4. MÓDULO DE FACTURACIÓN
-- ========================================

SELECT '💰 MÓDULO: FACTURACIÓN' as modulo;

-- Estado de facturas
SELECT 
    'ESTADO DE FACTURAS' as categoria,
    status as estado,
    COUNT(*) as cantidad,
    ROUND(COUNT(*) * 100.0 / (SELECT COUNT(*) FROM invoices), 1) as porcentaje,
    SUM(total_amount) as monto_total
FROM invoices
GROUP BY status
ORDER BY cantidad DESC;

-- Facturación por mes (últimos 6 meses)
SELECT 
    'FACTURACIÓN MENSUAL' as categoria,
    TO_CHAR(issue_date, 'YYYY-MM') as mes,
    COUNT(*) as cantidad_facturas,
    SUM(total_amount) as monto_facturado,
    SUM(CASE WHEN status = 'paid' THEN total_amount ELSE 0 END) as monto_cobrado,
    ROUND(
        SUM(CASE WHEN status = 'paid' THEN total_amount ELSE 0 END) * 100.0 / 
        NULLIF(SUM(total_amount), 0), 1
    ) as porcentaje_cobranza
FROM invoices
WHERE issue_date >= CURRENT_DATE - INTERVAL '6 months'
GROUP BY TO_CHAR(issue_date, 'YYYY-MM')
ORDER BY mes DESC;

-- Métricas financieras clave
SELECT 
    'MÉTRICAS FINANCIERAS' as categoria,
    'MRR (Ingresos Recurrentes Mensuales)' as metrica,
    COALESCE(SUM(monthly_price), 0) as valor
FROM company_subscriptions
WHERE status = 'active'

UNION ALL

SELECT 
    'MÉTRICAS FINANCIERAS' as categoria,
    'ARR (Ingresos Recurrentes Anuales)' as metrica,
    COALESCE(SUM(monthly_price) * 12, 0) as valor
FROM company_subscriptions
WHERE status = 'active'

UNION ALL

SELECT 
    'MÉTRICAS FINANCIERAS' as categoria,
    'Ingresos Totales Cobrados' as metrica,
    COALESCE(SUM(total_amount), 0) as valor
FROM invoices
WHERE status = 'paid'

UNION ALL

SELECT 
    'MÉTRICAS FINANCIERAS' as categoria,
    'Pendiente de Cobro' as metrica,
    COALESCE(SUM(total_amount), 0) as valor
FROM invoices
WHERE status = 'pending';

-- Salud del módulo de facturación
SELECT 
    'SALUD DEL MÓDULO' as categoria,
    CASE 
        WHEN (SELECT COUNT(*) FROM invoices WHERE status = 'pending' AND due_date < CURRENT_DATE) = 0
        THEN '🟢 SALUDABLE - Sin facturas vencidas'
        WHEN (SELECT COUNT(*) FROM invoices WHERE status = 'pending' AND due_date < CURRENT_DATE) <= 5
        THEN '🟡 ACEPTABLE - Pocas facturas vencidas'
        ELSE '🔴 REQUIERE ATENCIÓN - Muchas facturas vencidas'
    END as estado_salud,
    (SELECT COUNT(*) FROM invoices WHERE status = 'paid') as facturas_pagadas,
    (SELECT COUNT(*) FROM invoices WHERE status = 'pending') as facturas_pendientes,
    (SELECT COUNT(*) FROM invoices WHERE status = 'pending' AND due_date < CURRENT_DATE) as facturas_vencidas
FROM (SELECT 1) as dummy;

-- ========================================
-- 5. RESUMEN EJECUTIVO DE MÓDULOS
-- ========================================

SELECT '📊 RESUMEN EJECUTIVO DE MÓDULOS' as seccion;

WITH module_health AS (
    SELECT 
        'Gestión de Empresas' as modulo,
        CASE 
            WHEN (SELECT COUNT(*) FROM companies WHERE contact_email IS NULL) = 0
            THEN '🟢 SALUDABLE'
            WHEN (SELECT COUNT(*) FROM companies WHERE contact_email IS NULL) < 
                 (SELECT COUNT(*) FROM companies) * 0.1
            THEN '🟡 ACEPTABLE'
            ELSE '🔴 REQUIERE ATENCIÓN'
        END as estado,
        (SELECT COUNT(*) FROM companies) as total_registros
    
    UNION ALL
    
    SELECT 
        'Planes de Suscripción' as modulo,
        CASE 
            WHEN (SELECT COUNT(*) FROM plans WHERE is_active = true) >= 3
            THEN '🟢 SALUDABLE'
            WHEN (SELECT COUNT(*) FROM plans WHERE is_active = true) >= 1
            THEN '🟡 BÁSICO'
            ELSE '🔴 CRÍTICO'
        END as estado,
        (SELECT COUNT(*) FROM plans) as total_registros
    
    UNION ALL
    
    SELECT 
        'Suscripciones' as modulo,
        CASE 
            WHEN (SELECT COUNT(*) FROM companies c
                  LEFT JOIN company_subscriptions cs ON c.id = cs.company_id AND cs.status = 'active'
                  WHERE c.status = 'active' AND cs.id IS NULL) = 0
            THEN '🟢 SALUDABLE'
            ELSE '🔴 REQUIERE ATENCIÓN'
        END as estado,
        (SELECT COUNT(*) FROM company_subscriptions) as total_registros
    
    UNION ALL
    
    SELECT 
        'Facturación' as modulo,
        CASE 
            WHEN (SELECT COUNT(*) FROM invoices WHERE status = 'pending' AND due_date < CURRENT_DATE) = 0
            THEN '🟢 SALUDABLE'
            WHEN (SELECT COUNT(*) FROM invoices WHERE status = 'pending' AND due_date < CURRENT_DATE) <= 5
            THEN '🟡 ACEPTABLE'
            ELSE '🔴 REQUIERE ATENCIÓN'
        END as estado,
        (SELECT COUNT(*) FROM invoices) as total_registros
)
SELECT 
    modulo,
    estado,
    total_registros || ' registros' as volumen_datos
FROM module_health
ORDER BY 
    CASE 
        WHEN estado LIKE '%CRÍTICO%' THEN 1
        WHEN estado LIKE '%REQUIERE ATENCIÓN%' THEN 2
        WHEN estado LIKE '%ACEPTABLE%' OR estado LIKE '%BÁSICO%' THEN 3
        ELSE 4
    END;

-- Estado general del sistema
SELECT 
    'ESTADO GENERAL DEL SISTEMA' as categoria,
    CASE 
        WHEN NOT EXISTS (
            SELECT 1 FROM (
                SELECT 
                    CASE 
                        WHEN (SELECT COUNT(*) FROM companies WHERE contact_email IS NULL) > 
                             (SELECT COUNT(*) FROM companies) * 0.1 THEN 1
                        WHEN (SELECT COUNT(*) FROM plans WHERE is_active = true) = 0 THEN 1
                        WHEN (SELECT COUNT(*) FROM companies c
                              LEFT JOIN company_subscriptions cs ON c.id = cs.company_id AND cs.status = 'active'
                              WHERE c.status = 'active' AND cs.id IS NULL) > 0 THEN 1
                        WHEN (SELECT COUNT(*) FROM invoices WHERE status = 'pending' AND due_date < CURRENT_DATE) > 10 THEN 1
                        ELSE 0
                    END as has_critical_issues
            ) issues WHERE has_critical_issues = 1
        )
        THEN '🟢 SISTEMA OPERATIVO - Todos los módulos funcionando correctamente'
        ELSE '🟡 SISTEMA CON TAREAS PENDIENTES - Algunos módulos requieren atención'
    END as estado_sistema_general
FROM (SELECT 1) as dummy;

SELECT '✅ REPORTE DE MÓDULOS COMPLETADO' as fin_reporte;
