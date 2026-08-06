-- Insertar datos iniciales para el sistema de facturación
-- Ejecutar después de create-billing-tables.sql

-- 1. CREAR PLAN INICIAL (simple y flexible)
INSERT INTO plans (name, description, suggested_price, billing_cycle, features) VALUES 
(
  'Plan VeriPest Estándar',
  'Acceso completo al sistema de gestión de control de plagas',
  50000.00,
  'monthly',
  '["Gestión de servicios", "Calendario de técnicos", "Reportes básicos", "Soporte por email"]'::jsonb
) ON CONFLICT DO NOTHING;

-- 2. OBTENER EL ID DEL PLAN CREADO Y CREAR SUSCRIPCIONES
DO $$
DECLARE
    plan_uuid UUID;
    company_record RECORD;
BEGIN
    -- Obtener el ID del plan
    SELECT id INTO plan_uuid FROM plans WHERE name = 'Plan VeriPest Estándar' LIMIT 1;
    
    -- Solo crear suscripciones si encontramos el plan
    IF plan_uuid IS NOT NULL THEN
        -- Crear suscripciones para empresas existentes que estén activas o en trial
        FOR company_record IN 
            SELECT id, name, status FROM companies 
            WHERE status IN ('active', 'trial')
        LOOP
            -- Insertar suscripción con precio estándar
            INSERT INTO company_subscriptions (
                company_id,
                plan_id,
                monthly_price,
                yearly_price,
                next_billing_date,
                status,
                notes
            ) VALUES (
                company_record.id,
                plan_uuid,
                50000.00, -- Precio mensual estándar
                500000.00, -- Precio anual (10 meses, 2 gratis)
                CURRENT_DATE + INTERVAL '1 month',
                'active',
                'Suscripción inicial creada automáticamente'
            ) ON CONFLICT DO NOTHING;
            
            RAISE NOTICE 'Suscripción creada para empresa: %', company_record.name;
        END LOOP;
    ELSE
        RAISE NOTICE 'No se encontró el plan VeriPest Estándar';
    END IF;
END $$;

-- 3. MOSTRAR RESUMEN DE LO CREADO
SELECT 
    'PLANES CREADOS' as tipo,
    COUNT(*) as cantidad
FROM plans
WHERE is_active = true

UNION ALL

SELECT 
    'SUSCRIPCIONES ACTIVAS' as tipo,
    COUNT(*) as cantidad
FROM company_subscriptions
WHERE status = 'active'

UNION ALL

SELECT 
    'EMPRESAS CON SUSCRIPCIÓN' as tipo,
    COUNT(DISTINCT company_id) as cantidad
FROM company_subscriptions;
