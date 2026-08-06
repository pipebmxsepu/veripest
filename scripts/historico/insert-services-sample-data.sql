-- Insertar datos de ejemplo para el sistema de servicios
-- Este script crea datos realistas para testing

-- Insertar tipos de servicios
INSERT INTO service_types (id, name, description, base_price, estimated_duration, is_active) VALUES
('550e8400-e29b-41d4-a716-446655440001', 'Fumigación Residencial', 'Tratamiento completo para hogares', 45000, 120, true),
('550e8400-e29b-41d4-a716-446655440002', 'Desratización Comercial', 'Control de roedores en locales comerciales', 65000, 180, true),
('550e8400-e29b-41d4-a716-446655440003', 'Control de Termitas', 'Tratamiento especializado anti-termitas', 85000, 240, true),
('550e8400-e29b-41d4-a716-446655440004', 'Sanitización COVID', 'Desinfección completa de espacios', 35000, 90, true),
('550e8400-e29b-41d4-a716-446655440005', 'Control de Cucarachas', 'Eliminación de cucarachas', 40000, 100, true);

-- Insertar algunos servicios de ejemplo (últimos 3 meses)
DO $$
DECLARE
    company_ids uuid[] := ARRAY(SELECT id FROM companies WHERE status = 'active' LIMIT 5);
    service_type_ids uuid[] := ARRAY(SELECT id FROM service_types LIMIT 5);
    technician_ids uuid[] := ARRAY(SELECT id FROM user_profiles WHERE role = 'technician' LIMIT 3);
    i INTEGER;
    random_company uuid;
    random_service_type uuid;
    random_technician uuid;
    random_date timestamp;
    service_id uuid;
    random_status text;
    random_price decimal;
BEGIN
    -- Generar 150 servicios de los últimos 3 meses
    FOR i IN 1..150 LOOP
        random_company := company_ids[1 + (random() * (array_length(company_ids, 1) - 1))::int];
        random_service_type := service_type_ids[1 + (random() * (array_length(service_type_ids, 1) - 1))::int];
        random_technician := technician_ids[1 + (random() * (array_length(technician_ids, 1) - 1))::int];
        random_date := NOW() - (random() * interval '90 days');
        service_id := gen_random_uuid();
        
        -- Status aleatorio con distribución realista
        CASE (random() * 10)::int
            WHEN 0,1 THEN random_status := 'scheduled';
            WHEN 2 THEN random_status := 'in_progress';
            WHEN 3,4,5,6,7,8 THEN random_status := 'completed';
            ELSE random_status := 'cancelled';
        END CASE;
        
        -- Precio con variación del ±20%
        SELECT base_price INTO random_price FROM service_types WHERE id = random_service_type;
        random_price := random_price * (0.8 + random() * 0.4);
        
        INSERT INTO services (
            id, company_id, service_type_id, client_name, client_phone, client_email,
            address, scheduled_date, status, final_price, notes, created_at, updated_at
        ) VALUES (
            service_id,
            random_company,
            random_service_type,
            'Cliente ' || i,
            '+56912345' || LPAD(i::text, 3, '0'),
            'cliente' || i || '@email.com',
            'Dirección ' || i || ', Santiago',
            random_date + interval '1 day',
            random_status,
            random_price,
            'Servicio de ejemplo #' || i,
            random_date,
            random_date
        );
        
        -- Si el servicio está completado, agregar asignación de técnico
        IF random_status IN ('completed', 'in_progress') THEN
            INSERT INTO service_assignments (
                id, service_id, technician_id, assigned_date, status, 
                start_time, end_time, created_at, updated_at
            ) VALUES (
                gen_random_uuid(),
                service_id,
                random_technician,
                random_date,
                CASE WHEN random_status = 'completed' THEN 'completed' ELSE 'assigned' END,
                CASE WHEN random_status = 'completed' THEN random_date + interval '1 hour' ELSE NULL END,
                CASE WHEN random_status = 'completed' THEN random_date + interval '3 hours' ELSE NULL END,
                random_date,
                random_date
            );
            
            -- Si está completado, agregar reporte
            IF random_status = 'completed' THEN
                INSERT INTO service_reports (
                    id, service_id, technician_id, products_used, observations,
                    client_satisfaction, requires_followup, created_at, updated_at
                ) VALUES (
                    gen_random_uuid(),
                    service_id,
                    random_technician,
                    '{"Producto A": 2, "Producto B": 1}',
                    'Servicio completado satisfactoriamente. Cliente conforme.',
                    3 + (random() * 2)::int, -- Satisfacción entre 3-5
                    random() < 0.2, -- 20% requiere seguimiento
                    random_date + interval '3 hours',
                    random_date + interval '3 hours'
                );
            END IF;
        END IF;
    END LOOP;
END $$;

-- Insertar algunos pagos de servicios
INSERT INTO service_payments (id, service_id, amount, payment_method, payment_status, payment_date, created_at, updated_at)
SELECT 
    gen_random_uuid(),
    s.id,
    s.final_price,
    CASE (random() * 4)::int
        WHEN 0 THEN 'cash'
        WHEN 1 THEN 'transfer'
        WHEN 2 THEN 'card'
        ELSE 'check'
    END,
    CASE 
        WHEN random() < 0.7 THEN 'paid'
        WHEN random() < 0.9 THEN 'pending'
        ELSE 'overdue'
    END,
    CASE 
        WHEN random() < 0.7 THEN s.scheduled_date + interval '1 day'
        ELSE NULL
    END,
    s.created_at,
    s.updated_at
FROM services s 
WHERE s.status = 'completed'
AND random() < 0.8; -- 80% de los servicios completados tienen registro de pago

-- Verificar datos insertados
SELECT 
    'service_types' as tabla, COUNT(*) as registros FROM service_types
UNION ALL
SELECT 
    'services' as tabla, COUNT(*) as registros FROM services
UNION ALL
SELECT 
    'service_assignments' as tabla, COUNT(*) as registros FROM service_assignments
UNION ALL
SELECT 
    'service_reports' as tabla, COUNT(*) as registros FROM service_reports
UNION ALL
SELECT 
    'service_payments' as tabla, COUNT(*) as registros FROM service_payments;
