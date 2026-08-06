-- SOLUCIÓN PARA ECOSANPLAGAS
-- Esta empresa está activa pero sin plan ni suscripción

-- 1. VERIFICAR ESTADO ACTUAL DE ECOSANPLAGAS
SELECT 
    c.id,
    c.name,
    c.status,
    c.plan_id,
    c.contact_email,
    c.trial_ends_at,
    'ESTADO ACTUAL' as info
FROM companies c 
WHERE c.name = 'EcoSanPlagas';

-- 2. VERIFICAR SI TIENE SUSCRIPCIONES (ACTIVAS O INACTIVAS)
SELECT 
    cs.id,
    cs.status,
    cs.start_date,
    cs.end_date,
    cs.monthly_price,
    p.name as plan_name,
    'SUSCRIPCIONES EXISTENTES' as info
FROM company_subscriptions cs
JOIN companies c ON cs.company_id = c.id
LEFT JOIN plans p ON cs.plan_id = p.id
WHERE c.name = 'EcoSanPlagas';

-- 3. MOSTRAR PLANES DISPONIBLES PARA ASIGNAR
SELECT 
    p.id,
    p.name,
    p.suggested_price,
    p.is_active,
    'PLANES DISPONIBLES' as info
FROM plans p 
WHERE p.is_active = true
ORDER BY p.suggested_price ASC;

-- 4. OPCIÓN A: ASIGNAR PLAN Y CREAR SUSCRIPCIÓN MANUALMENTE
-- (Ejecutar solo UNA de estas opciones)

-- Primero, obtener el ID de la empresa y un plan activo
DO $$
DECLARE
    company_uuid UUID;
    plan_uuid UUID;
    basic_plan_name TEXT := 'Plan Básico'; -- Cambiar por el nombre del plan que quieras asignar
BEGIN
    -- Obtener ID de EcoSanPlagas
    SELECT id INTO company_uuid 
    FROM companies 
    WHERE name = 'EcoSanPlagas';
    
    -- Obtener ID del plan básico (o el que prefieras)
    SELECT id INTO plan_uuid 
    FROM plans 
    WHERE name ILIKE '%básico%' 
    AND is_active = true 
    LIMIT 1;
    
    -- Si no encuentra plan básico, tomar el primer plan activo
    IF plan_uuid IS NULL THEN
        SELECT id INTO plan_uuid 
        FROM plans 
        WHERE is_active = true 
        ORDER BY suggested_price ASC 
        LIMIT 1;
    END IF;
    
    IF company_uuid IS NOT NULL AND plan_uuid IS NOT NULL THEN
        -- Actualizar empresa con plan asignado
        UPDATE companies 
        SET 
            plan_id = plan_uuid,
            trial_ends_at = NULL,
            updated_at = NOW()
        WHERE id = company_uuid;
        
        -- Crear suscripción activa
        INSERT INTO company_subscriptions (
            company_id,
            plan_id,
            monthly_price,
            yearly_price,
            discount_percentage,
            discount_reason,
            start_date,
            end_date,
            next_billing_date,
            status,
            notes,
            created_at,
            updated_at
        )
        SELECT 
            company_uuid,
            plan_uuid,
            COALESCE(p.suggested_price, 50000) as monthly_price,
            COALESCE(p.suggested_price, 50000) * 10 as yearly_price, -- 10 meses de descuento
            0 as discount_percentage,
            'Suscripción creada manualmente para empresa activa' as discount_reason,
            CURRENT_DATE as start_date,
            CURRENT_DATE + INTERVAL '12 months' as end_date,
            CURRENT_DATE + INTERVAL '1 month' as next_billing_date,
            'active' as status,
            'Suscripción creada automáticamente para empresa EcoSanPlagas que estaba activa sin suscripción' as notes,
            NOW() as created_at,
            NOW() as updated_at
        FROM plans p 
        WHERE p.id = plan_uuid;
        
        RAISE NOTICE 'Suscripción creada exitosamente para EcoSanPlagas';
        RAISE NOTICE 'Empresa ID: %', company_uuid;
        RAISE NOTICE 'Plan ID: %', plan_uuid;
    ELSE
        RAISE NOTICE 'Error: No se pudo encontrar la empresa o un plan activo';
    END IF;
END $$;

-- 5. VERIFICAR RESULTADO FINAL
SELECT 
    c.id,
    c.name,
    c.status,
    c.plan_id,
    p.name as plan_name,
    cs.id as subscription_id,
    cs.status as subscription_status,
    cs.monthly_price,
    cs.start_date,
    cs.end_date,
    'RESULTADO FINAL' as info
FROM companies c
LEFT JOIN plans p ON c.plan_id = p.id
LEFT JOIN company_subscriptions cs ON c.id = cs.company_id AND cs.status = 'active'
WHERE c.name = 'EcoSanPlagas';

-- 6. VERIFICAR QUE AHORA PUEDE SER FACTURADA
SELECT 
    c.name,
    c.status,
    c.plan_id IS NOT NULL as has_plan,
    p.is_active as plan_active,
    cs.id IS NOT NULL as has_active_subscription,
    CASE 
        WHEN c.status = 'active' 
         AND c.plan_id IS NOT NULL 
         AND p.is_active = true 
         AND cs.id IS NOT NULL 
         AND cs.status = 'active'
         AND (cs.end_date IS NULL OR cs.end_date > CURRENT_DATE)
        THEN 'SÍ PUEDE SER FACTURADA ✅'
        ELSE 'NO PUEDE SER FACTURADA ❌'
    END as billing_status,
    'VERIFICACIÓN FINAL' as info
FROM companies c
LEFT JOIN plans p ON c.plan_id = p.id
LEFT JOIN company_subscriptions cs ON c.id = cs.company_id AND cs.status = 'active'
WHERE c.name = 'EcoSanPlagas';
