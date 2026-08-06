-- VERIFICAR QUE EL FLUJO DE SUSCRIPCIONES ESTÉ LIMPIO Y FUNCIONANDO

-- 1. VERIFICAR ESTADO DESPUÉS DE LA LIMPIEZA
SELECT 
    '🧹 ESTADO DESPUÉS DE LIMPIEZA' as info,
    'Suscripciones' as tipo,
    COUNT(*) as total
FROM company_subscriptions

UNION ALL

SELECT 
    '🧹 ESTADO DESPUÉS DE LIMPIEZA' as info,
    'Facturas' as tipo,
    COUNT(*) as total
FROM invoices

UNION ALL

SELECT 
    '🧹 ESTADO DESPUÉS DE LIMPIEZA' as info,
    'Empresas Activas' as tipo,
    COUNT(*) as total
FROM companies 
WHERE status = 'active'

UNION ALL

SELECT 
    '🧹 ESTADO DESPUÉS DE LIMPIEZA' as info,
    'Empresas en Trial' as tipo,
    COUNT(*) as total
FROM companies 
WHERE status = 'trial';

-- 2. MOSTRAR EMPRESAS POR ESTADO
SELECT 
    '📊 DISTRIBUCIÓN DE EMPRESAS' as info,
    status,
    COUNT(*) as cantidad,
    ROUND(COUNT(*) * 100.0 / (SELECT COUNT(*) FROM companies), 1) as porcentaje
FROM companies 
GROUP BY status
ORDER BY cantidad DESC;

-- 3. EMPRESAS LISTAS PARA SUSCRIBIR (FLUJO CORRECTO)
SELECT 
    '✅ LISTAS PARA SUSCRIBIR' as info,
    c.id,
    c.name,
    c.status,
    c.contact_email,
    c.trial_ends_at,
    CASE 
        WHEN c.status = 'trial' AND (c.trial_ends_at IS NULL OR c.trial_ends_at > CURRENT_DATE) 
        THEN '🔄 En periodo de prueba - Lista para suscribir'
        WHEN c.status = 'trial' AND c.trial_ends_at < CURRENT_DATE 
        THEN '⏰ Prueba vencida - Necesita suscripción'
        WHEN c.status = 'inactive' 
        THEN '💤 Inactiva - Puede reactivarse con suscripción'
        WHEN c.status = 'active' AND NOT EXISTS(
            SELECT 1 FROM company_subscriptions cs 
            WHERE cs.company_id = c.id AND cs.status = 'active'
        )
        THEN '⚠️ Activa pero sin suscripción (inconsistente)'
        ELSE '❓ Estado no determinado'
    END as estado_suscripcion
FROM companies c
WHERE c.status IN ('trial', 'inactive') 
   OR (c.status = 'active' AND NOT EXISTS(
       SELECT 1 FROM company_subscriptions cs 
       WHERE cs.company_id = c.id AND cs.status = 'active'
   ))
ORDER BY 
    CASE 
        WHEN c.status = 'trial' AND c.trial_ends_at < CURRENT_DATE THEN 1
        WHEN c.status = 'trial' THEN 2
        WHEN c.status = 'active' THEN 3
        ELSE 4
    END,
    c.name;

-- 4. PLANES DISPONIBLES PARA SUSCRIPCIÓN
SELECT 
    '🎯 PLANES DISPONIBLES' as info,
    p.id,
    p.name,
    p.suggested_price,
    p.billing_cycle,
    p.is_active,
    CASE 
        WHEN p.is_active THEN '✅ Disponible para suscripción'
        ELSE '❌ No disponible (inactivo)'
    END as disponibilidad
FROM plans p
ORDER BY p.is_active DESC, p.suggested_price ASC;

-- 5. VERIFICAR QUE NO HAY EMPRESAS QUE PUEDAN SER FACTURADAS (DEBE SER 0)
SELECT 
    '🚫 VERIFICACIÓN CRÍTICA' as info,
    COUNT(*) as empresas_facturables,
    CASE 
        WHEN COUNT(*) = 0 THEN '✅ CORRECTO - Ninguna empresa puede ser facturada aún'
        ELSE '❌ ERROR - Hay empresas que pueden ser facturadas sin haber seguido el flujo'
    END as resultado
FROM companies c
LEFT JOIN plans p ON c.plan_id = p.id
LEFT JOIN company_subscriptions cs ON c.id = cs.company_id AND cs.status = 'active'
WHERE c.status = 'active' 
AND c.plan_id IS NOT NULL 
AND p.is_active = true 
AND cs.id IS NOT NULL 
AND cs.status = 'active'
AND (cs.end_date IS NULL OR cs.end_date > CURRENT_DATE);

-- 6. RESUMEN DEL FLUJO ESPERADO
SELECT 
    '📋 FLUJO CORRECTO ESTABLECIDO' as info,
    'Paso 1: Crear empresa (estado: trial)' as paso_1,
    'Paso 2: Ir a módulo Planes → Activar Suscripción' as paso_2,
    'Paso 3: Empresa pasa a estado active + suscripción activa' as paso_3,
    'Paso 4: Ir a módulo Facturación → Crear factura' as paso_4,
    '✅ Sistema listo para flujo correcto' as estado;

-- 7. PRÓXIMOS PASOS RECOMENDADOS
SELECT 
    '🎯 PRÓXIMOS PASOS' as info,
    CASE 
        WHEN (SELECT COUNT(*) FROM companies WHERE status IN ('trial', 'inactive')) > 0
        THEN '1. Ve al módulo Planes y activa suscripciones para las empresas listadas arriba'
        ELSE '1. Todas las empresas ya están procesadas'
    END as accion_1,
    CASE 
        WHEN (SELECT COUNT(*) FROM plans WHERE is_active = true) = 0
        THEN '2. ⚠️ CRÍTICO: No hay planes activos. Crea o activa al menos un plan'
        ELSE '2. ✅ Hay planes activos disponibles'
    END as accion_2,
    '3. Después de activar suscripciones, ve al módulo Facturación para crear facturas' as accion_3;
