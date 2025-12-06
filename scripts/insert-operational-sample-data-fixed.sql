-- =====================================================
-- DATOS DE PRUEBA - SISTEMA OPERATIVO
-- =====================================================

DO $$
DECLARE
    v_company_id UUID;
    v_admin_id UUID;
    v_technician_id UUID;
    v_technician_warehouse_id UUID;
    
    -- IDs de categorías
    v_cat_productos UUID;
    v_cat_combustible UUID;
    
    -- IDs de productos
    v_prod_rodenticida UUID;
    v_prod_gel_cucarachas UUID;
    v_prod_insecticida UUID;
    v_prod_larvicida UUID;
    v_prod_desinfectante UUID;
    
    -- IDs de clientes
    v_client_restaurante UUID;
    v_client_hotel UUID;
    
    -- IDs de ubicaciones
    v_loc_rest_matriz UUID;
    v_loc_hotel_principal UUID;
    
    -- IDs de tipos de dispositivo
    v_device_cebadero UUID;
    v_device_trampa UUID;
    v_device_tunel UUID;
    
    -- IDs de tipos de servicio
    v_service_desrat UUID;
    v_service_desins UUID;
    
    -- IDs varios
    v_expense_id UUID;
    v_scheduled_service_id UUID;

BEGIN
    -- =====================================================
    -- 1. OBTENER EMPRESA Y USUARIOS EXISTENTES
    -- =====================================================
    
    -- Obtener la primera empresa activa
    SELECT id INTO v_company_id
    FROM companies
    WHERE status = 'active'
    ORDER BY created_at DESC
    LIMIT 1;
    
    IF v_company_id IS NULL THEN
        RAISE EXCEPTION 'No hay empresas activas en el sistema';
    END IF;
    
    RAISE NOTICE '✅ Usando empresa ID: %', v_company_id;
    
    -- Obtener un admin de esa empresa
    SELECT id INTO v_admin_id
    FROM user_profiles
    WHERE company_id = v_company_id 
    AND role IN ('admin', 'manager')
    LIMIT 1;
    
    IF v_admin_id IS NULL THEN
        RAISE EXCEPTION 'No hay admin en la empresa. Crea un usuario admin primero.';
    END IF;
    
    RAISE NOTICE '✅ Admin encontrado: %', v_admin_id;
    
    -- Obtener un técnico de esa empresa
    SELECT id INTO v_technician_id
    FROM user_profiles
    WHERE company_id = v_company_id 
    AND role = 'technician'
    LIMIT 1;
    
    -- Si no hay técnico, usar el admin como técnico para los datos demo
    IF v_technician_id IS NULL THEN
        v_technician_id := v_admin_id;
        RAISE NOTICE '⚠️  No hay técnicos, usando admin como técnico para datos demo';
    ELSE
        RAISE NOTICE '✅ Técnico encontrado: %', v_technician_id;
    END IF;
    
    -- Obtener bodega del técnico (creada automáticamente por trigger)
    SELECT id INTO v_technician_warehouse_id
    FROM technician_warehouses
    WHERE technician_id = v_technician_id;
    
    -- Si no existe bodega, crearla
    IF v_technician_warehouse_id IS NULL THEN
        INSERT INTO technician_warehouses (
            technician_id, company_id, warehouse_name, is_active
        ) VALUES (
            v_technician_id,
            v_company_id,
            'Bodega Principal',
            true
        ) RETURNING id INTO v_technician_warehouse_id;
        
        RAISE NOTICE '✅ Bodega creada: %', v_technician_warehouse_id;
    ELSE
        RAISE NOTICE '✅ Bodega encontrada: %', v_technician_warehouse_id;
    END IF;
    
    -- =====================================================
    -- 2. CATEGORÍAS DE EGRESOS
    -- =====================================================
    
    INSERT INTO expense_categories (company_id, name, description, affects_inventory)
    VALUES 
        (v_company_id, 'Productos Químicos', 'Compra de insecticidas, rodenticidas y otros productos', true),
        (v_company_id, 'Combustible', 'Gasolina y diesel para vehículos', false),
        (v_company_id, 'Equipamiento', 'Equipos de aplicación y seguridad', false),
        (v_company_id, 'Mantenimiento', 'Mantenimiento de vehículos y equipos', false),
        (v_company_id, 'Servicios Básicos', 'Luz, agua, internet, teléfono', false);
    
    -- Obtener ID de categoría productos
    SELECT id INTO v_cat_productos
    FROM expense_categories
    WHERE company_id = v_company_id AND name = 'Productos Químicos';
    
    RAISE NOTICE '✅ Categorías creadas';
    
    -- =====================================================
    -- 3. PRODUCTOS EN INVENTARIO
    -- =====================================================
    
    INSERT INTO inventory_products (
        company_id, name, internal_code, brand,
        isp_registry, active_ingredient, concentration, toxicity_level,
        storage_unit, application_unit, conversion_factor,
        main_warehouse_stock, minimum_stock, average_cost_per_unit,
        description
    ) VALUES 
        -- Rodenticida
        (
            v_company_id, 'Brodifacoum Bloque 20g', 'ROD-001', 'Bayer',
            'ISP-12345', 'Brodifacoum', '0.005%', 2,
            'kg', 'gr', 1000,
            0, 2.0, 45500,
            'Rodenticida anticoagulante de segunda generación en bloques parafinados'
        ),
        -- Gel cucarachas
        (
            v_company_id, 'Gel Anti-cucarachas Maxforce', 'GEL-001', 'Bayer',
            'ISP-67890', 'Fipronil', '0.05%', 3,
            'unit', 'gr', 1,
            0, 3, 18900,
            'Gel insecticida de alta palatabilidad para control de cucarachas'
        ),
        -- Insecticida líquido
        (
            v_company_id, 'Cipermetrina 25% EC', 'INS-001', 'Anasac',
            'ISP-11223', 'Cipermetrina', '25%', 3,
            'lt', 'ml', 1000,
            0, 1.0, 28500,
            'Insecticida piretroide de amplio espectro'
        ),
        -- Larvicida
        (
            v_company_id, 'Temefos 1% Granulado', 'LAR-001', 'Anasac',
            'ISP-44556', 'Temefos', '1%', 3,
            'kg', 'gr', 1000,
            0, 3.0, 15750,
            'Larvicida organofosforado para control de mosquitos'
        ),
        -- Desinfectante
        (
            v_company_id, 'Amonio Cuaternario 10%', 'DES-001', 'Ecolab',
            'ISP-77889', 'Cloruro de alquil dimetil bencil amonio', '10%', 4,
            'lt', 'ml', 1000,
            0, 2.0, 12300,
            'Desinfectante de amplio espectro para superficies'
        );
    
    -- Obtener IDs de productos
    SELECT id INTO v_prod_rodenticida FROM inventory_products WHERE company_id = v_company_id AND internal_code = 'ROD-001';
    SELECT id INTO v_prod_gel_cucarachas FROM inventory_products WHERE company_id = v_company_id AND internal_code = 'GEL-001';
    SELECT id INTO v_prod_insecticida FROM inventory_products WHERE company_id = v_company_id AND internal_code = 'INS-001';
    SELECT id INTO v_prod_larvicida FROM inventory_products WHERE company_id = v_company_id AND internal_code = 'LAR-001';
    SELECT id INTO v_prod_desinfectante FROM inventory_products WHERE company_id = v_company_id AND internal_code = 'DES-001';
    
    RAISE NOTICE '✅ 5 productos creados';
    
    -- =====================================================
    -- 4. EGRESO Y COMPRA DE PRODUCTOS
    -- =====================================================
    
    -- Crear egreso
    INSERT INTO expenses (
        company_id, category_id,
        expense_date, description, supplier_name, invoice_number,
        amount, tax_amount,
        payment_method, affects_inventory, inventory_processed,
        created_by
    ) VALUES (
        v_company_id, v_cat_productos,
        CURRENT_DATE - INTERVAL '5 days', 'Compra mensual de productos químicos',
        'Distribuidora Química del Sur', 'FAC-2025-001234',
        450000, 85500,
        'transfer', true, true,
        v_admin_id
    ) RETURNING id INTO v_expense_id;
    
    -- Registrar compras de productos (esto actualiza stock automáticamente por trigger)
    INSERT INTO product_purchases (expense_id, product_id, quantity_purchased, unit_price)
    VALUES 
        (v_expense_id, v_prod_rodenticida, 5.5, 45.50),      -- 5.5 kg
        (v_expense_id, v_prod_gel_cucarachas, 12, 18.90),    -- 12 unidades
        (v_expense_id, v_prod_insecticida, 3.0, 28.50),      -- 3 litros
        (v_expense_id, v_prod_larvicida, 10.0, 15.75),       -- 10 kg
        (v_expense_id, v_prod_desinfectante, 8.0, 12.30);    -- 8 litros
    
    RAISE NOTICE '✅ Compra registrada. Stock actualizado automáticamente';
    
    -- =====================================================
    -- 5. TRANSFERENCIAS A TÉCNICO
    -- =====================================================
    
    -- Transferir productos de bodega principal a técnico
    INSERT INTO warehouse_transfers (
        company_id, product_id, transfer_type,
        from_warehouse_id, to_warehouse_id,
        quantity, unit_cost, reason, authorized_by
    ) VALUES 
        (v_company_id, v_prod_rodenticida, 'main_to_technician',
         NULL, v_technician_warehouse_id,
         1.0, 45.50, 'Carga inicial para servicios programados', v_admin_id),
        
        (v_company_id, v_prod_gel_cucarachas, 'main_to_technician',
         NULL, v_technician_warehouse_id,
         3, 18.90, 'Carga inicial para servicios programados', v_admin_id),
        
        (v_company_id, v_prod_insecticida, 'main_to_technician',
         NULL, v_technician_warehouse_id,
         0.5, 28.50, 'Carga inicial para servicios programados', v_admin_id);
    
    RAISE NOTICE '✅ Transferencias a técnico completadas';
    
    -- =====================================================
    -- 6. CLIENTES Y UBICACIONES
    -- =====================================================
    
    -- Cliente 1: Restaurante
    INSERT INTO clients (
        company_id, client_name, client_type, client_rut,
        contact_person, contact_email, contact_phone,
        address, city, region,
        monthly_contract_value, payment_terms_days,
        requires_photos, requires_detailed_reports,
        created_by
    ) VALUES (
        v_company_id,
        'Restaurante Don Emilio', 'commercial', '76.123.456-7',
        'María González', 'maria.gonzalez@donemilio.cl', '+56912345678',
        'Av. Providencia 1234', 'Santiago', 'Metropolitana',
        150000, 30,
        true, true,
        v_admin_id
    ) RETURNING id INTO v_client_restaurante;
    
    -- Ubicación restaurante
    INSERT INTO client_locations (
        client_id, location_name, location_code,
        address, city, region,
        contact_person, contact_phone,
        location_type, square_meters,
        access_schedule, special_instructions
    ) VALUES (
        v_client_restaurante,
        'Casa Matriz', 'REST-01',
        'Av. Providencia 1234', 'Santiago', 'Metropolitana',
        'Chef Carlos', '+56987654321',
        'Restaurante', 250.00,
        'Lunes a Domingo 8:00 - 23:00', 'Acceso por cocina, coordinar con chef'
    ) RETURNING id INTO v_loc_rest_matriz;
    
    -- Cliente 2: Hotel
    INSERT INTO clients (
        company_id, client_name, client_type, client_rut,
        contact_person, contact_email, contact_phone,
        address, city, region,
        monthly_contract_value, payment_terms_days,
        requires_photos, requires_detailed_reports,
        created_by
    ) VALUES (
        v_company_id,
        'Hotel Plaza Real', 'commercial', '77.987.654-3',
        'Pedro Soto', 'psoto@plazareal.cl', '+56923456789',
        'Alameda 5678', 'Santiago', 'Metropolitana',
        250000, 30,
        true, true,
        v_admin_id
    ) RETURNING id INTO v_client_hotel;
    
    -- Ubicación hotel
    INSERT INTO client_locations (
        client_id, location_name, location_code,
        address, city, region,
        contact_person, contact_phone,
        location_type, square_meters, floors_count,
        access_schedule, special_instructions
    ) VALUES (
        v_client_hotel,
        'Edificio Principal', 'HOTEL-01',
        'Alameda 5678', 'Santiago', 'Metropolitana',
        'Jefe Mantención', '+56934567890',
        'Hotel', 1200.00, 8,
        'Lunes a Viernes 9:00 - 18:00', 'Coordinar con mantención, evitar horarios de check-in/out'
    ) RETURNING id INTO v_loc_hotel_principal;
    
    RAISE NOTICE '✅ 2 clientes con 2 ubicaciones creados';
    
    -- =====================================================
    -- 7. TIPOS DE DISPOSITIVOS
    -- =====================================================
    
    -- Cebadero para roedores
    INSERT INTO device_types (
        company_id, service_category,
        name, description, icon_name,
        requires_bait, is_active
    ) VALUES (
        v_company_id, 'desratizacion',
        'Cebadero con Llave', 'Estación de cebo tamper-proof para roedores', 'box',
        true, true
    ) RETURNING id INTO v_device_cebadero;
    
    -- Campos personalizados para cebadero
    INSERT INTO device_type_custom_fields (
        device_type_id, field_name, field_label, field_type,
        field_options, is_required, display_order
    ) VALUES 
        (v_device_cebadero, 'bait_consumed', 'Consumo de Cebo', 'select',
         ARRAY['0%', '25%', '50%', '75%', '100%'], true, 1),
        (v_device_cebadero, 'rodent_activity', 'Actividad de Roedores', 'select',
         ARRAY['Sin actividad', 'Leve', 'Moderada', 'Alta'], true, 2),
        (v_device_cebadero, 'device_condition', 'Estado del Dispositivo', 'select',
         ARRAY['Bueno', 'Regular', 'Requiere cambio'], true, 3);
    
    -- Trampa de captura
    INSERT INTO device_types (
        company_id, service_category,
        name, description, icon_name,
        requires_bait, is_active
    ) VALUES (
        v_company_id, 'desratizacion',
        'Trampa de Captura', 'Trampa mecánica para captura de roedores', 'trap',
        false, true
    ) RETURNING id INTO v_device_trampa;
    
    -- Túnel UV
    INSERT INTO device_types (
        company_id, service_category,
        name, description, icon_name,
        requires_bait, is_active
    ) VALUES (
        v_company_id, 'desinsectacion',
        'Túnel UV', 'Lámpara ultravioleta para control de insectos voladores', 'zap',
        false, true
    ) RETURNING id INTO v_device_tunel;
    
    RAISE NOTICE '✅ 3 tipos de dispositivos creados';
    
    -- =====================================================
    -- 8. DISPOSITIVOS INSTALADOS
    -- =====================================================
    
    -- Dispositivos en restaurante
    INSERT INTO client_location_devices (
        location_id, device_type_id, device_number, device_name,
        location_detail, floor_level, zone,
        installation_date, is_active
    ) VALUES 
        (v_loc_rest_matriz, v_device_cebadero, 'C-01', 'Cebadero Cocina Principal',
         'Cocina, bajo mesón junto a refrigerador', 'Piso 1', 'Cocina',
         CURRENT_DATE - INTERVAL '30 days', true),
        
        (v_loc_rest_matriz, v_device_cebadero, 'C-02', 'Cebadero Bodega',
         'Bodega de alimentos, esquina derecha', 'Piso 1', 'Bodega',
         CURRENT_DATE - INTERVAL '30 days', true),
        
        (v_loc_rest_matriz, v_device_tunel, 'TUV-01', 'Túnel UV Entrada',
         'Entrada principal, sobre puerta', 'Piso 1', 'Entrada',
         CURRENT_DATE - INTERVAL '30 days', true);
    
    -- Dispositivos en hotel
    INSERT INTO client_location_devices (
        location_id, device_type_id, device_number, device_name,
        location_detail, floor_level, zone,
        installation_date, is_active
    ) VALUES 
        (v_loc_hotel_principal, v_device_cebadero, 'C-H01', 'Cebadero Cocina',
         'Cocina principal, área de despensa', 'Piso -1', 'Cocina',
         CURRENT_DATE - INTERVAL '45 days', true),
        
        (v_loc_hotel_principal, v_device_cebadero, 'C-H02', 'Cebadero Lavandería',
         'Lavandería, junto a calderas', 'Piso -1', 'Lavandería',
         CURRENT_DATE - INTERVAL '45 days', true),
        
        (v_loc_hotel_principal, v_device_tunel, 'TUV-H01', 'Túnel UV Restaurante',
         'Restaurante del hotel, pared norte', 'Piso 1', 'Restaurante',
         CURRENT_DATE - INTERVAL '45 days', true);
    
    RAISE NOTICE '✅ 6 dispositivos instalados';
    
    -- =====================================================
    -- 9. TIPOS DE SERVICIO
    -- =====================================================
    
    INSERT INTO service_types (
        company_id, name, category,
        description, estimated_duration_minutes,
        requires_certification, is_active
    ) VALUES 
        (v_company_id, 'Desratización Mensual', 'desratizacion',
         'Servicio mensual de control de roedores', 90, true, true),
        
        (v_company_id, 'Desinsectación General', 'desinsectacion',
         'Control de insectos rastreros y voladores', 120, true, true),
        
        (v_company_id, 'Sanitización COVID-19', 'sanitizacion',
         'Sanitización de ambientes con productos autorizados', 60, true, true);
    
    -- Obtener IDs de servicios
    SELECT id INTO v_service_desrat FROM service_types WHERE company_id = v_company_id AND name = 'Desratización Mensual';
    SELECT id INTO v_service_desins FROM service_types WHERE company_id = v_company_id AND name = 'Desinsectación General';
    
    RAISE NOTICE '✅ 3 tipos de servicio creados';
    
    -- =====================================================
    -- 10. SERVICIOS PROGRAMADOS
    -- =====================================================
    
    -- Servicio en restaurante (próximo)
    INSERT INTO scheduled_services (
        company_id, client_id, location_id, service_type_id,
        technician_id, scheduled_date, scheduled_time,
        status, service_price, special_instructions,
        created_by
    ) VALUES (
        v_company_id, v_client_restaurante, v_loc_rest_matriz, v_service_desrat,
        v_technician_id, CURRENT_DATE + INTERVAL '2 days', '09:00:00',
        'scheduled', 75000, 'Coordinar con chef, evitar horas de servicio',
        v_admin_id
    );
    
    -- Servicio en hotel (próximo)
    INSERT INTO scheduled_services (
        company_id, client_id, location_id, service_type_id,
        technician_id, scheduled_date, scheduled_time,
        status, service_price, special_instructions,
        created_by
    ) VALUES (
        v_company_id, v_client_hotel, v_loc_hotel_principal, v_service_desrat,
        v_technician_id, CURRENT_DATE + INTERVAL '5 days', '10:00:00',
        'scheduled', 120000, 'Acceso por mantención, evitar huéspedes',
        v_admin_id
    );
    
    -- Servicio desinsectación en restaurante
    INSERT INTO scheduled_services (
        company_id, client_id, location_id, service_type_id,
        technician_id, scheduled_date, scheduled_time,
        status, service_price,
        created_by
    ) VALUES (
        v_company_id, v_client_restaurante, v_loc_rest_matriz, v_service_desins,
        v_technician_id, CURRENT_DATE + INTERVAL '7 days', '14:00:00',
        'scheduled', 85000,
        v_admin_id
    );
    
    RAISE NOTICE '✅ 3 servicios programados creados';
    
    -- =====================================================
    -- RESUMEN FINAL
    -- =====================================================
    
    RAISE NOTICE '
========================================
✅ DATOS DE PRUEBA INSERTADOS
========================================
Empresa ID: %
Admin ID: %
Técnico ID: %
Bodega Técnico ID: %

📦 Inventario:
   - 5 categorías de egresos
   - 5 productos químicos
   - 1 compra registrada
   - 3 transferencias a técnico

👥 Clientes:
   - 2 clientes
   - 2 ubicaciones
   - 6 dispositivos instalados

📅 Servicios:
   - 3 tipos de servicio
   - 3 servicios programados
========================================
', v_company_id, v_admin_id, v_technician_id, v_technician_warehouse_id;

END $$;

-- =====================================================
-- CONSULTAS DE VERIFICACIÓN
-- =====================================================

SELECT '=== PRODUCTOS EN BODEGA PRINCIPAL ===' as seccion;

SELECT 
    name as producto,
    internal_code as codigo,
    main_warehouse_stock || ' ' || storage_unit as stock_principal,
    minimum_stock || ' ' || storage_unit as stock_minimo,
    CASE 
        WHEN main_warehouse_stock <= minimum_stock THEN '⚠️ BAJO'
        ELSE '✅ OK'
    END as estado
FROM inventory_products
ORDER BY name;

SELECT '=== STOCK EN BODEGA DE TÉCNICO ===' as seccion;

SELECT 
    up.full_name as tecnico,
    ip.name as producto,
    tws.current_stock || ' ' || ip.storage_unit as stock_tecnico
FROM technician_warehouse_stock tws
JOIN technician_warehouses tw ON tw.id = tws.warehouse_id
JOIN user_profiles up ON up.id = tw.technician_id
JOIN inventory_products ip ON ip.id = tws.product_id
ORDER BY up.full_name, ip.name;

SELECT '=== CLIENTES Y UBICACIONES ===' as seccion;

SELECT 
    c.client_name as cliente,
    cl.location_name as ubicacion,
    cl.city as ciudad,
    COUNT(cld.id) as dispositivos_instalados
FROM clients c
JOIN client_locations cl ON cl.client_id = c.id
LEFT JOIN client_location_devices cld ON cld.location_id = cl.id
GROUP BY c.client_name, cl.location_name, cl.city
ORDER BY c.client_name;

SELECT '=== SERVICIOS PROGRAMADOS ===' as seccion;

SELECT 
    c.client_name as cliente,
    cl.location_name as ubicacion,
    st.name as tipo_servicio,
    ss.scheduled_date as fecha,
    ss.scheduled_time as hora,
    up.full_name as tecnico,
    ss.status as estado,
    ss.service_price as precio
FROM scheduled_services ss
JOIN clients c ON c.id = ss.client_id
JOIN client_locations cl ON cl.id = ss.location_id
JOIN service_types st ON st.id = ss.service_type_id
JOIN user_profiles up ON up.id = ss.technician_id
ORDER BY ss.scheduled_date;
