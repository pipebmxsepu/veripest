-- Insertar suscripciones de ejemplo usando las columnas correctas de company_subscriptions

-- Verificar que tenemos empresas y planes
DO $$
BEGIN
    -- Solo insertar si no hay suscripciones existentes
    IF NOT EXISTS (SELECT 1 FROM company_subscriptions LIMIT 1) THEN
        
        -- Insertar suscripciones de ejemplo usando las columnas REALES
        INSERT INTO company_subscriptions (
            company_id, 
            plan_id, 
            monthly_price,
            yearly_price,
            setup_fee,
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
            c.id as company_id,
            c.plan_id,
            -- Precios basados en el tipo de plan
            CASE 
                WHEN p.name ILIKE '%básico%' OR p.name ILIKE '%basic%' THEN 50000
                WHEN p.name ILIKE '%profesional%' OR p.name ILIKE '%professional%' THEN 100000
                WHEN p.name ILIKE '%empresarial%' OR p.name ILIKE '%enterprise%' THEN 200000
                ELSE 75000
            END as monthly_price,
            -- Precio anual (10 meses)
            CASE 
                WHEN p.name ILIKE '%básico%' OR p.name ILIKE '%basic%' THEN 500000
                WHEN p.name ILIKE '%profesional%' OR p.name ILIKE '%professional%' THEN 1000000
                WHEN p.name ILIKE '%empresarial%' OR p.name ILIKE '%enterprise%' THEN 2000000
                ELSE 750000
            END as yearly_price,
            -- Setup fee ocasional
            CASE 
                WHEN RANDOM() > 0.7 THEN 25000
                ELSE 0
            END as setup_fee,
            -- Descuento ocasional
            CASE 
                WHEN RANDOM() > 0.8 THEN 10
                WHEN RANDOM() > 0.9 THEN 15
                ELSE 0
            END as discount_percentage,
            -- Razón del descuento
            CASE 
                WHEN RANDOM() > 0.8 THEN 'Cliente fundador'
                WHEN RANDOM() > 0.9 THEN 'Pago anual'
                ELSE NULL
            END as discount_reason,
            -- Fecha de inicio (hace 1-6 meses)
            CURRENT_DATE - INTERVAL '1 month' * (1 + FLOOR(RANDOM() * 6)) as start_date,
            -- Fecha de fin (en 6-12 meses)
            CURRENT_DATE + INTERVAL '1 month' * (6 + FLOOR(RANDOM() * 6)) as end_date,
            -- Próxima fecha de facturación (próximo mes)
            CURRENT_DATE + INTERVAL '1 month' as next_billing_date,
            -- Estado activo
            'active' as status,
            -- Notas ocasionales
            CASE 
                WHEN RANDOM() > 0.7 THEN 'Suscripción de ejemplo generada automáticamente'
                ELSE NULL
            END as notes,
            -- Timestamps
            NOW() as created_at,
            NOW() as updated_at
        FROM companies c
        JOIN plans p ON c.plan_id = p.id
        WHERE c.status = 'active'
        LIMIT 10; -- Máximo 10 suscripciones de ejemplo
        
        -- Mostrar resultado
        RAISE NOTICE 'Se insertaron % suscripciones de ejemplo', 
            (SELECT COUNT(*) FROM company_subscriptions);
            
    ELSE
        RAISE NOTICE 'Ya existen suscripciones, no se insertaron datos de ejemplo';
    END IF;
END $$;

-- Verificar los datos insertados
SELECT 
    cs.id,
    c.name as company_name,
    p.name as plan_name,
    cs.monthly_price,
    cs.yearly_price,
    cs.discount_percentage,
    cs.status,
    cs.start_date,
    cs.next_billing_date
FROM company_subscriptions cs
JOIN companies c ON cs.company_id = c.id
JOIN plans p ON cs.plan_id = p.id
ORDER BY cs.created_at DESC
LIMIT 10;

-- Mostrar estadísticas
SELECT 
    'Total suscripciones' as metric,
    COUNT(*) as value
FROM company_subscriptions
UNION ALL
SELECT 
    'Suscripciones activas' as metric,
    COUNT(*) as value
FROM company_subscriptions 
WHERE status = 'active'
UNION ALL
SELECT 
    'Ingresos mensuales estimados' as metric,
    SUM(monthly_price * (1 - COALESCE(discount_percentage, 0) / 100)) as value
FROM company_subscriptions 
WHERE status = 'active';
