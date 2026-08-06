-- LIMPIAR TODAS LAS SUSCRIPCIONES Y EMPEZAR DESDE CERO
-- Este script elimina todas las suscripciones e invoices para empezar con un flujo limpio

-- 1. MOSTRAR ESTADO ACTUAL ANTES DE LIMPIAR
SELECT 'ANTES DE LIMPIAR - SUSCRIPCIONES' as info, COUNT(*) as total FROM company_subscriptions;
SELECT 'ANTES DE LIMPIAR - FACTURAS' as info, COUNT(*) as total FROM invoices;
SELECT 'ANTES DE LIMPIAR - EMPRESAS ACTIVAS' as info, COUNT(*) as total FROM companies WHERE status = 'active';

-- 2. ELIMINAR TODAS LAS FACTURAS (primero por foreign keys)
DELETE FROM invoices;
RAISE NOTICE 'Todas las facturas eliminadas';

-- 3. ELIMINAR TODAS LAS SUSCRIPCIONES
DELETE FROM company_subscriptions;
RAISE NOTICE 'Todas las suscripciones eliminadas';

-- 4. RESETEAR EMPRESAS A ESTADO CONSISTENTE
-- Todas las empresas activas las ponemos en trial para que puedan ser suscritas correctamente
UPDATE companies 
SET 
    status = CASE 
        WHEN status = 'active' THEN 'trial'
        ELSE status 
    END,
    plan_id = NULL,  -- Quitar plan asignado para que se asigne al suscribir
    trial_ends_at = CASE 
        WHEN status = 'active' THEN CURRENT_DATE + INTERVAL '30 days'
        ELSE trial_ends_at
    END,
    updated_at = NOW()
WHERE status = 'active';

RAISE NOTICE 'Empresas activas convertidas a trial para flujo correcto';

-- 5. MOSTRAR ESTADO DESPUÉS DE LIMPIAR
SELECT 'DESPUÉS DE LIMPIAR - SUSCRIPCIONES' as info, COUNT(*) as total FROM company_subscriptions;
SELECT 'DESPUÉS DE LIMPIAR - FACTURAS' as info, COUNT(*) as total FROM invoices;
SELECT 'DESPUÉS DE LIMPIAR - EMPRESAS POR ESTADO' as info, status, COUNT(*) as total 
FROM companies 
GROUP BY status 
ORDER BY status;

-- 6. MOSTRAR EMPRESAS LISTAS PARA SUSCRIBIR
SELECT 
    c.id,
    c.name,
    c.status,
    c.contact_email,
    c.trial_ends_at,
    'LISTAS PARA SUSCRIBIR' as info
FROM companies c
WHERE c.status IN ('trial', 'inactive')
ORDER BY c.name;

-- 7. VERIFICAR QUE NO HAY EMPRESAS QUE PUEDAN SER FACTURADAS (DEBE SER 0)
SELECT 
    COUNT(*) as empresas_facturables,
    'DEBE SER 0 - NINGUNA EMPRESA DEBE PODER SER FACTURADA AÚN' as info
FROM companies c
LEFT JOIN plans p ON c.plan_id = p.id
LEFT JOIN company_subscriptions cs ON c.id = cs.company_id AND cs.status = 'active'
WHERE c.status = 'active' 
AND c.plan_id IS NOT NULL 
AND p.is_active = true 
AND cs.id IS NOT NULL 
AND cs.status = 'active'
AND (cs.end_date IS NULL OR cs.end_date > CURRENT_DATE);

-- 8. RESETEAR SECUENCIAS SI ES NECESARIO
-- (No aplicable en este caso, pero buena práctica)

SELECT '✅ LIMPIEZA COMPLETADA - SISTEMA LISTO PARA FLUJO CORRECTO' as resultado;
SELECT '📋 PRÓXIMO PASO: Ir al módulo Planes y activar suscripciones para las empresas' as instrucciones;
