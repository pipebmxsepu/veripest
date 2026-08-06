-- PREVENIR EMPRESAS ACTIVAS SIN SUSCRIPCIÓN
-- Script para identificar y corregir empresas en estado inconsistente

-- 1. IDENTIFICAR EMPRESAS ACTIVAS SIN SUSCRIPCIÓN (PROBLEMA)
SELECT 
    c.id,
    c.name,
    c.status,
    c.plan_id,
    c.contact_email,
    c.created_at,
    c.updated_at,
    CASE 
        WHEN c.plan_id IS NULL THEN 'SIN PLAN ASIGNADO'
        WHEN NOT EXISTS(
            SELECT 1 FROM company_subscriptions cs 
            WHERE cs.company_id = c.id 
            AND cs.status = 'active'
        ) THEN 'SIN SUSCRIPCIÓN ACTIVA'
        ELSE 'OK'
    END as issue_type
FROM companies c
WHERE c.status = 'active'
AND (
    c.plan_id IS NULL 
    OR NOT EXISTS(
        SELECT 1 FROM company_subscriptions cs 
        WHERE cs.company_id = c.id 
        AND cs.status = 'active'
        AND (cs.end_date IS NULL OR cs.end_date > CURRENT_DATE)
    )
)
ORDER BY c.updated_at DESC;

-- 2. CREAR FUNCIÓN PARA VALIDAR CONSISTENCIA DE EMPRESAS
CREATE OR REPLACE FUNCTION validate_company_billing_status()
RETURNS TABLE(
    company_id UUID,
    company_name TEXT,
    status TEXT,
    issue TEXT,
    recommended_action TEXT
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        c.id,
        c.name,
        c.status,
        CASE 
            WHEN c.status = 'active' AND c.plan_id IS NULL THEN 'Empresa activa sin plan asignado'
            WHEN c.status = 'active' AND NOT EXISTS(
                SELECT 1 FROM company_subscriptions cs 
                WHERE cs.company_id = c.id 
                AND cs.status = 'active'
                AND (cs.end_date IS NULL OR cs.end_date > CURRENT_DATE)
            ) THEN 'Empresa activa sin suscripción activa'
            WHEN c.status = 'trial' AND c.trial_ends_at IS NULL THEN 'Empresa en prueba sin fecha de vencimiento'
            WHEN c.status = 'trial' AND c.trial_ends_at < CURRENT_DATE THEN 'Empresa en prueba vencida'
            ELSE 'OK'
        END as issue,
        CASE 
            WHEN c.status = 'active' AND c.plan_id IS NULL THEN 'Asignar plan y crear suscripción'
            WHEN c.status = 'active' AND NOT EXISTS(
                SELECT 1 FROM company_subscriptions cs 
                WHERE cs.company_id = c.id 
                AND cs.status = 'active'
            ) THEN 'Crear suscripción activa'
            WHEN c.status = 'trial' AND c.trial_ends_at IS NULL THEN 'Establecer fecha de vencimiento de prueba'
            WHEN c.status = 'trial' AND c.trial_ends_at < CURRENT_DATE THEN 'Cambiar a inactivo o activar suscripción'
            ELSE 'Ninguna acción requerida'
        END as recommended_action
    FROM companies c
    WHERE c.status IN ('active', 'trial')
    ORDER BY 
        CASE 
            WHEN c.status = 'active' AND c.plan_id IS NULL THEN 1
            WHEN c.status = 'active' AND NOT EXISTS(
                SELECT 1 FROM company_subscriptions cs 
                WHERE cs.company_id = c.id 
                AND cs.status = 'active'
            ) THEN 2
            ELSE 3
        END;
END;
$$ LANGUAGE plpgsql;

-- 3. EJECUTAR VALIDACIÓN
SELECT * FROM validate_company_billing_status();

-- 4. CREAR TRIGGER PARA PREVENIR INCONSISTENCIAS FUTURAS
CREATE OR REPLACE FUNCTION prevent_inconsistent_company_status()
RETURNS TRIGGER AS $$
BEGIN
    -- Si se está cambiando el estado a 'active'
    IF NEW.status = 'active' AND OLD.status != 'active' THEN
        -- Verificar que tenga plan asignado
        IF NEW.plan_id IS NULL THEN
            RAISE EXCEPTION 'No se puede activar una empresa sin plan asignado. Asigna un plan primero.';
        END IF;
        
        -- Verificar que el plan esté activo
        IF NOT EXISTS(SELECT 1 FROM plans WHERE id = NEW.plan_id AND is_active = true) THEN
            RAISE EXCEPTION 'No se puede activar una empresa con un plan inactivo.';
        END IF;
        
        -- Verificar que tenga suscripción activa
        IF NOT EXISTS(
            SELECT 1 FROM company_subscriptions 
            WHERE company_id = NEW.id 
            AND status = 'active'
            AND (end_date IS NULL OR end_date > CURRENT_DATE)
        ) THEN
            RAISE EXCEPTION 'No se puede activar una empresa sin suscripción activa. Crea una suscripción primero.';
        END IF;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Crear el trigger
DROP TRIGGER IF EXISTS check_company_status_consistency ON companies;
CREATE TRIGGER check_company_status_consistency
    BEFORE UPDATE ON companies
    FOR EACH ROW
    EXECUTE FUNCTION prevent_inconsistent_company_status();

-- 5. SCRIPT DE CORRECCIÓN AUTOMÁTICA PARA EMPRESAS PROBLEMÁTICAS
DO $$
DECLARE
    company_record RECORD;
    default_plan_id UUID;
    subscription_id UUID;
BEGIN
    -- Obtener el primer plan activo como plan por defecto
    SELECT id INTO default_plan_id 
    FROM plans 
    WHERE is_active = true 
    ORDER BY suggested_price ASC 
    LIMIT 1;
    
    IF default_plan_id IS NULL THEN
        RAISE EXCEPTION 'No hay planes activos disponibles. Crea un plan activo primero.';
    END IF;
    
    -- Procesar cada empresa activa sin suscripción
    FOR company_record IN 
        SELECT c.id, c.name, c.plan_id
        FROM companies c
        WHERE c.status = 'active'
        AND NOT EXISTS(
            SELECT 1 FROM company_subscriptions cs 
            WHERE cs.company_id = c.id 
            AND cs.status = 'active'
            AND (cs.end_date IS NULL OR cs.end_date > CURRENT_DATE)
        )
    LOOP
        RAISE NOTICE 'Procesando empresa: %', company_record.name;
        
        -- Asignar plan si no tiene
        IF company_record.plan_id IS NULL THEN
            UPDATE companies 
            SET plan_id = default_plan_id, updated_at = NOW()
            WHERE id = company_record.id;
            
            RAISE NOTICE 'Plan asignado a %', company_record.name;
        END IF;
        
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
            company_record.id,
            COALESCE(company_record.plan_id, default_plan_id),
            COALESCE(p.suggested_price, 50000),
            COALESCE(p.suggested_price, 50000) * 10,
            0,
            'Suscripción creada automáticamente para empresa activa inconsistente',
            CURRENT_DATE,
            CURRENT_DATE + INTERVAL '12 months',
            CURRENT_DATE + INTERVAL '1 month',
            'active',
            'Suscripción creada por script de corrección automática',
            NOW(),
            NOW()
        FROM plans p 
        WHERE p.id = COALESCE(company_record.plan_id, default_plan_id);
        
        RAISE NOTICE 'Suscripción creada para %', company_record.name;
    END LOOP;
    
    RAISE NOTICE 'Corrección automática completada';
END $$;

-- 6. VERIFICACIÓN FINAL DESPUÉS DE LA CORRECCIÓN
SELECT 
    'DESPUÉS DE CORRECCIÓN' as status,
    COUNT(*) as total_companies,
    COUNT(CASE WHEN c.status = 'active' THEN 1 END) as active_companies,
    COUNT(CASE WHEN c.status = 'active' AND c.plan_id IS NOT NULL THEN 1 END) as active_with_plan,
    COUNT(CASE WHEN c.status = 'active' AND EXISTS(
        SELECT 1 FROM company_subscriptions cs 
        WHERE cs.company_id = c.id 
        AND cs.status = 'active'
    ) THEN 1 END) as active_with_subscription
FROM companies c;

-- 7. EMPRESAS QUE AHORA PUEDEN SER FACTURADAS
SELECT 
    c.name,
    c.status,
    p.name as plan_name,
    cs.monthly_price,
    cs.start_date,
    cs.end_date,
    '✅ PUEDE SER FACTURADA' as billing_status
FROM companies c
JOIN plans p ON c.plan_id = p.id
JOIN company_subscriptions cs ON c.id = cs.company_id
WHERE c.status = 'active'
AND p.is_active = true
AND cs.status = 'active'
AND (cs.end_date IS NULL OR cs.end_date > CURRENT_DATE)
ORDER BY c.name;
