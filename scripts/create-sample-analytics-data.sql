-- Crear datos de ejemplo para probar analytics
-- SOLO ejecutar si no tienes datos reales

-- 1. Crear algunas facturas de ejemplo (solo si la tabla está vacía)
DO $$
DECLARE
    company_record RECORD;
    subscription_record RECORD;
    i INTEGER;
BEGIN
    -- Solo crear datos si no hay facturas
    IF (SELECT COUNT(*) FROM invoices) = 0 THEN
        
        -- Para cada suscripción activa, crear algunas facturas
        FOR subscription_record IN 
            SELECT cs.*, c.name as company_name 
            FROM company_subscriptions cs
            JOIN companies c ON c.id = cs.company_id
            WHERE cs.status = 'active'
            LIMIT 5
        LOOP
            -- Crear 3 facturas por empresa (últimos 3 meses)
            FOR i IN 1..3 LOOP
                INSERT INTO invoices (
                    company_id,
                    subscription_id,
                    invoice_number,
                    amount,
                    tax_amount,
                    total_amount,
                    period_start,
                    period_end,
                    issue_date,
                    due_date,
                    paid_date,
                    status
                ) VALUES (
                    subscription_record.company_id,
                    subscription_record.id,
                    'F-' || LPAD((ROW_NUMBER() OVER())::text, 6, '0'),
                    subscription_record.monthly_price,
                    subscription_record.monthly_price * 0.19, -- IVA 19%
                    subscription_record.monthly_price * 1.19,
                    CURRENT_DATE - INTERVAL '1 month' * i,
                    CURRENT_DATE - INTERVAL '1 month' * (i-1),
                    CURRENT_DATE - INTERVAL '1 month' * i + INTERVAL '1 day',
                    CURRENT_DATE - INTERVAL '1 month' * i + INTERVAL '31 days',
                    CURRENT_DATE - INTERVAL '1 month' * i + INTERVAL '15 days',
                    'paid'
                );
            END LOOP;
            
            RAISE NOTICE 'Facturas creadas para empresa: %', subscription_record.company_name;
        END LOOP;
        
        RAISE NOTICE 'Datos de ejemplo creados exitosamente';
    ELSE
        RAISE NOTICE 'Ya existen facturas, no se crearon datos de ejemplo';
    END IF;
END $$;
