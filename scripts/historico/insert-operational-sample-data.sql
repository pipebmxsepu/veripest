-- =====================================================
-- VERIPEST - DATOS DE PRUEBA SISTEMA OPERATIVO
-- =====================================================

-- =====================================================
-- PARTE 1: INVENTARIO Y FINANZAS
-- =====================================================

-- Categorías de egresos
INSERT INTO expense_categories (company_id, name, description, affects_inventory) VALUES
((SELECT id FROM companies WHERE name = 'EcoSan Plagas' LIMIT 1), 'Productos Químicos', 'Compra de insecticidas, rodenticidas y otros productos', true),
((SELECT id FROM companies WHERE name = 'EcoSan Plagas' LIMIT 1), 'Equipamiento', 'Equipos de fumigación, trampas, etc.', false),
((SELECT id FROM companies WHERE name = 'EcoSan Plagas' LIMIT 1), 'Combustible', 'Combustible para vehículos de trabajo', false),
((SELECT id FROM companies WHERE name = 'EcoSan Plagas' LIMIT 1), 'Mantención Vehículos', 'Mantención y reparación de vehículos', false),
((SELECT id FROM companies WHERE name = 'EcoSan Plagas' LIMIT 1), 'Servicios Básicos', 'Luz, agua, internet, teléfono', false);

-- Productos químicos en inventario
INSERT INTO inventory_products (
    company_id, name, internal_code, brand,
    isp_registry, active_ingredient, concentration,
    toxicity_level, storage_unit, application_unit,
    conversion_factor, main_warehouse_stock, minimum_stock,
    average_cost_per_unit, description
) VALUES
-- Rodenticidas
(
    (SELECT id FROM companies WHERE name = 'EcoSan Plagas' LIMIT 1),
    'Klerat Bloques',
    'ROD-001',
    'BASF',
    'ISP-123-2020',
    'Brodifacoum',
    '0.005%',
    2,
    'kg',
    'gr',
    1000,
    25.5,
    10.0,
    12500,
    'Rodenticida anticoagulante en bloques parafinados para control de roedores'
),
(
    (SELECT id FROM companies WHERE name = 'EcoSan Plagas' LIMIT 1),
    'Storm Pellets',
    'ROD-002',
    'BASF',
    'ISP-124-2020',
    'Flocoumafen',
    '0.005%',
    2,
    'kg',
    'gr',
    1000,
    15.0,
    5.0,
    15800,
    'Rodenticida en pellets para estaciones de cebo'
),
-- Insecticidas
(
    (SELECT id FROM companies WHERE name = 'EcoSan Plagas' LIMIT 1),
    'Demand CS',
    'INS-001',
    'Syngenta',
    'ISP-200-2021',
    'Lambda-Cyhalothrin',
    '9.7%',
    3,
    'lt',
    'ml',
    1000,
    10.0,
    3.0,
    45000,
    'Insecticida microencapsulado para control de insectos rastreros y voladores'
),
(
    (SELECT id FROM companies WHERE name = 'EcoSan Plagas' LIMIT 1),
    'K-Othrine SC',
    'INS-002',
    'Bayer',
    'ISP-201-2021',
    'Deltametrina',
    '6%',
    3,
    'lt',
    'ml',
    1000,
    8.5,
    2.0,
    38000,
    'Insecticida de contacto e ingestión para control de cucarachas y chinches'
),
(
    (SELECT id FROM companies WHERE name = 'EcoSan Plagas' LIMIT 1),
    'Maxforce Quantum',
    'INS-003',
    'Bayer',
    'ISP-202-2021',
    'Imidacloprid',
    '0.03%',
    3,
    'lt',
    'ml',
    1000,
    2.5,
    0.5,
    95000,
    'Gel insecticida para control de cucarachas alemanas y orientales'
),
-- Larvicidas
(
    (SELECT id FROM companies WHERE name = 'EcoSan Plagas' LIMIT 1),
    'Vectobac WDG',
    'LAR-001',
    'Valent',
    'ISP-300-2021',
    'Bacillus thuringiensis',
    '3000 ITU/mg',
    1,
    'kg',
    'gr',
    1000,
    5.0,
    2.0,
    28000,
    'Larvicida biológico para control de mosquitos'
),
-- Desinfectantes
(
    (SELECT id FROM companies WHERE name = 'EcoSan Plagas' LIMIT 1),
    'Virkon S',
    'DES-001',
    'Lanxess',
    'ISP-400-2022',
    'Peroxisulfato de potasio',
    '50%',
    2,
    'kg',
    'gr',
    1000,
    20.0,
    5.0,
    18500,
    'Desinfectante virucida, bactericida y fungicida de amplio espectro'
);

-- Egresos de compra (esto actualiza el stock automáticamente vía trigger)
INSERT INTO expenses (
    company_id, category_id, expense_date,
    description, supplier_name, invoice_number,
    amount, tax_amount, payment_method,
    affects_inventory, inventory_processed,
    created_by
) VALUES
(
    (SELECT id FROM companies WHERE name = 'EcoSan Plagas' LIMIT 1),
    (SELECT id FROM expense_categories WHERE name = 'Productos Químicos' LIMIT 1),
    CURRENT_DATE - INTERVAL '15 days',
    'Compra trimestral de productos químicos',
    'Distribuidora Química ProControl',
    'FC-2024-001234',
    2450000,
    465500,
    'transfer',
    true,
    true,
    (SELECT id FROM user_profiles WHERE role = 'admin' LIMIT 1)
);

-- Detalles de la compra (esto activa el trigger que suma al stock)
INSERT INTO product_purchases (expense_id, product_id, quantity_purchased, unit_price) VALUES
(
    (SELECT id FROM expenses WHERE invoice_number = 'FC-2024-001234'),
    (SELECT id FROM inventory_products WHERE internal_code = 'ROD-001'),
    20.0,
    12500
),
(
    (SELECT id FROM expenses WHERE invoice_number = 'FC-2024-001234'),
    (SELECT id FROM inventory_products WHERE internal_code = 'INS-001'),
    8.0,
    45000
),
(
    (SELECT id FROM expenses WHERE invoice_number = 'FC-2024-001234'),
    (SELECT id FROM inventory_products WHERE internal_code = 'INS-003'),
    2.0,
    95000
),
(
    (SELECT id FROM expenses WHERE invoice_number = 'FC-2024-001234'),
    (SELECT id FROM inventory_products WHERE internal_code = 'DES-001'),
    15.0,
    18500
);

-- =====================================================
-- PARTE 2: CLIENTES Y SEDES
-- =====================================================

-- Clientes
INSERT INTO clients (
    company_id, client_name, client_type, client_rut,
    contact_person, contact_email, contact_phone,
    address, city, region,
    monthly_contract_value, payment_terms_days,
    requires_photos, requires_detailed_reports,
    created_by
) VALUES
-- Cliente 1: Cadena de restaurantes
(
    (SELECT id FROM companies WHERE name = 'EcoSan Plagas' LIMIT 1),
    'Grupo Gastronómico DelMar',
    'commercial',
    '76.543.210-5',
    'María González',
    'maria.gonzalez@delmar.cl',
    '+56 9 8765 4321',
    'Av. Providencia 1234',
    'Santiago',
    'Región Metropolitana',
    850000,
    30,
    true,
    true,
    (SELECT id FROM user_profiles WHERE role = 'admin' LIMIT 1)
),
-- Cliente 2: Hotel
(
    (SELECT id FROM companies WHERE name = 'EcoSan Plagas' LIMIT 1),
    'Hotel Plaza Mayor',
    'commercial',
    '78.765.432-1',
    'Roberto Soto',
    'gerencia@hotelplazamayor.cl',
    '+56 9 7654 3210',
    'Av. Libertador Bernardo O''Higgins 850',
    'Santiago',
    'Región Metropolitana',
    650000,
    30,
    true,
    true,
    (SELECT id FROM user_profiles WHERE role = 'admin' LIMIT 1)
),
-- Cliente 3: Supermercado
(
    (SELECT id FROM companies WHERE name = 'EcoSan Plagas' LIMIT 1),
    'Supermercados FreshMart',
    'commercial',
    '79.123.456-7',
    'Patricia Díaz',
    'operaciones@freshmart.cl',
    '+56 9 6543 2109',
    'Av. Apoquindo 4500',
    'Santiago',
    'Región Metropolitana',
    1200000,
    15,
    true,
    true,
    (SELECT id FROM user_profiles WHERE role = 'admin' LIMIT 1)
);

-- Sedes del Grupo Gastronómico
INSERT INTO client_locations (
    client_id, location_name, location_code,
    address, city, region,
    contact_person, contact_phone,
    location_type, square_meters,
    access_instructions
) VALUES
(
    (SELECT id FROM clients WHERE client_name = 'Grupo Gastronómico DelMar'),
    'Restaurante DelMar - Providencia',
    'GDM-PROV',
    'Av. Providencia 2100, Local 5',
    'Santiago',
    'Región Metropolitana',
    'Juan Pérez',
    '+56 9 8888 1111',
    'Restaurante',
    250.00,
    'Ingresar por entrada de servicio en calle lateral. Horario: 08:00-23:00'
),
(
    (SELECT id FROM clients WHERE client_name = 'Grupo Gastronómico DelMar'),
    'Restaurante DelMar - Las Condes',
    'GDM-LC',
    'Av. Apoquindo 3200',
    'Santiago',
    'Región Metropolitana',
    'Carmen Silva',
    '+56 9 8888 2222',
    'Restaurante',
    320.00,
    'Coordinar con jefe de cocina antes de ingresar'
);

-- Sedes del Hotel
INSERT INTO client_locations (
    client_id, location_name, location_code,
    address, city, region,
    contact_person, contact_phone,
    location_type, square_meters, floors_count,
    access_instructions
) VALUES
(
    (SELECT id FROM clients WHERE client_name = 'Hotel Plaza Mayor'),
    'Hotel Plaza Mayor - Edificio Principal',
    'HPM-MAIN',
    'Av. Libertador Bernardo O''Higgins 850',
    'Santiago',
    'Región Metropolitana',
    'Felipe Torres',
    '+56 9 7777 1111',
    'Hotel',
    4500.00,
    12,
    'Reportarse en recepción. Acceso 24/7 con autorización previa'
);

-- Sedes del Supermercado
INSERT INTO client_locations (
    client_id, location_name, location_code,
    address, city, region,
    contact_person, contact_phone,
    location_type, square_meters,
    access_instructions
) VALUES
(
    (SELECT id FROM clients WHERE client_name = 'Supermercados FreshMart'),
    'FreshMart - Sucursal Apoquindo',
    'FM-APO',
    'Av. Apoquindo 4500',
    'Santiago',
    'Región Metropolitana',
    'Luis Rojas',
    '+56 9 6666 1111',
    'Supermercado',
    1800.00,
    'Ingresar por bodega de recepción. Horario: 07:00-22:00'
);

-- =====================================================
-- PARTE 3: TIPOS DE DISPOSITIVOS
-- =====================================================

INSERT INTO device_types (
    company_id, service_category, name, description,
    icon_name, requires_bait
) VALUES
-- Desratización
(
    (SELECT id FROM companies WHERE name = 'EcoSan Plagas' LIMIT 1),
    'desratizacion',
    'Cebadero con llave',
    'Estación de cebo para roedores con acceso mediante llave',
    'Lock',
    true
),
(
    (SELECT id FROM companies WHERE name = 'EcoSan Plagas' LIMIT 1),
    'desratizacion',
    'Trampa mecánica T-REX',
    'Trampa de captura mecánica de alta eficiencia',
    'MousePointer',
    false
),
(
    (SELECT id FROM companies WHERE name = 'EcoSan Plagas' LIMIT 1),
    'desratizacion',
    'Estación de monitoreo',
    'Estación sin veneno para monitoreo de actividad',
    'Activity',
    false
),
-- Desinsectación
(
    (SELECT id FROM companies WHERE name = 'EcoSan Plagas' LIMIT 1),
    'desinsectacion',
    'Trampa UV para voladores',
    'Trampa de luz ultravioleta para insectos voladores',
    'Zap',
    false
),
(
    (SELECT id FROM companies WHERE name = 'EcoSan Plagas' LIMIT 1),
    'desinsectacion',
    'Monitor de cucarachas',
    'Monitor adhesivo para detección de cucarachas',
    'Bug',
    false
),
(
    (SELECT id FROM companies WHERE name = 'EcoSan Plagas' LIMIT 1),
    'desinsectacion',
    'Gel aplicado en grietas',
    'Aplicación de gel insecticida en grietas y rendijas',
    'Droplet',
    false
);

-- Campos personalizados para cebaderos
INSERT INTO device_type_custom_fields (
    device_type_id, field_name, field_label, field_type,
    is_required, display_order
) VALUES
(
    (SELECT id FROM device_types WHERE name = 'Cebadero con llave' LIMIT 1),
    'bait_consumed',
    '¿Se consumió el cebo?',
    'select',
    true,
    1
),
(
    (SELECT id FROM device_types WHERE name = 'Cebadero con llave' LIMIT 1),
    'consumption_percentage',
    'Porcentaje consumido',
    'select',
    false,
    2
),
(
    (SELECT id FROM device_types WHERE name = 'Cebadero con llave' LIMIT 1),
    'bait_replaced',
    '¿Se repuso el cebo?',
    'boolean',
    true,
    3
),
(
    (SELECT id FROM device_types WHERE name = 'Cebadero con llave' LIMIT 1),
    'device_condition',
    'Estado del dispositivo',
    'select',
    true,
    4
);

-- Opciones para los campos
UPDATE device_type_custom_fields 
SET field_options = ARRAY['Sí', 'No']
WHERE field_name = 'bait_consumed';

UPDATE device_type_custom_fields 
SET field_options = ARRAY['0%', '25%', '50%', '75%', '100%']
WHERE field_name = 'consumption_percentage';

UPDATE device_type_custom_fields 
SET field_options = ARRAY['Óptimo', 'Bueno', 'Regular', 'Requiere mantención', 'Requiere reemplazo']
WHERE field_name = 'device_condition';

-- =====================================================
-- PARTE 4: DISPOSITIVOS INSTALADOS
-- =====================================================

-- Dispositivos en Restaurante Providencia
INSERT INTO client_location_devices (
    location_id, device_type_id,
    device_number, device_name,
    location_detail, floor_level, zone,
    installation_date
) VALUES
-- Cebaderos
(
    (SELECT id FROM client_locations WHERE location_code = 'GDM-PROV'),
    (SELECT id FROM device_types WHERE name = 'Cebadero con llave' LIMIT 1),
    'C-01',
    'Cebadero Cocina Principal',
    'Esquina derecha junto a mesón de preparación',
    'Piso 1',
    'Cocina',
    CURRENT_DATE - INTERVAL '90 days'
),
(
    (SELECT id FROM client_locations WHERE location_code = 'GDM-PROV'),
    (SELECT id FROM device_types WHERE name = 'Cebadero con llave' LIMIT 1),
    'C-02',
    'Cebadero Bodega de Insumos',
    'Pared posterior, bajo estantería de secos',
    'Piso 1',
    'Bodega',
    CURRENT_DATE - INTERVAL '90 days'
),
(
    (SELECT id FROM client_locations WHERE location_code = 'GDM-PROV'),
    (SELECT id FROM device_types WHERE name = 'Cebadero con llave' LIMIT 1),
    'C-03',
    'Cebadero Área de Basura',
    'Junto a compactador de residuos',
    'Piso 1',
    'Área de Servicio',
    CURRENT_DATE - INTERVAL '90 days'
),
-- Trampas UV
(
    (SELECT id FROM client_locations WHERE location_code = 'GDM-PROV'),
    (SELECT id FROM device_types WHERE name = 'Trampa UV para voladores' LIMIT 1),
    'TUV-01',
    'Trampa UV Comedor Principal',
    'Montada en pared norte, altura 2.5m',
    'Piso 1',
    'Comedor',
    CURRENT_DATE - INTERVAL '90 days'
),
(
    (SELECT id FROM client_locations WHERE location_code = 'GDM-PROV'),
    (SELECT id FROM device_types WHERE name = 'Trampa UV para voladores' LIMIT 1),
    'TUV-02',
    'Trampa UV Cocina',
    'Montada sobre área de lavado',
    'Piso 1',
    'Cocina',
    CURRENT_DATE - INTERVAL '90 days'
);

-- Dispositivos en Hotel
INSERT INTO client_location_devices (
    location_id, device_type_id,
    device_number, device_name,
    location_detail, floor_level, zone,
    installation_date
) VALUES
(
    (SELECT id FROM client_locations WHERE location_code = 'HPM-MAIN'),
    (SELECT id FROM device_types WHERE name = 'Cebadero con llave' LIMIT 1),
    'C-01',
    'Cebadero Cocina Industrial',
    'Detrás de refrigeradores principales',
    'Piso -1',
    'Cocina Industrial',
    CURRENT_DATE - INTERVAL '120 days'
),
(
    (SELECT id FROM client_locations WHERE location_code = 'HPM-MAIN'),
    (SELECT id FROM device_types WHERE name = 'Monitor de cucarachas' LIMIT 1),
    'MC-01',
    'Monitor Lavandería',
    'Bajo mesón de planchado',
    'Piso -1',
    'Lavandería',
    CURRENT_DATE - INTERVAL '120 days'
);

-- =====================================================
-- PARTE 5: TIPOS DE SERVICIO
-- =====================================================

INSERT INTO service_types (
    company_id, name, category, description,
    estimated_duration_minutes, requires_certification
) VALUES
(
    (SELECT id FROM companies WHERE name = 'EcoSan Plagas' LIMIT 1),
    'Desratización Mensual',
    'desratizacion',
    'Servicio mensual de control de roedores con inspección y reposición de cebos',
    120,
    true
),
(
    (SELECT id FROM companies WHERE name = 'EcoSan Plagas' LIMIT 1),
    'Desinsectación Integral',
    'desinsectacion',
    'Tratamiento completo para control de insectos rastreros y voladores',
    180,
    true
),
(
    (SELECT id FROM companies WHERE name = 'EcoSan Plagas' LIMIT 1),
    'Sanitización COVID-19',
    'sanitizacion',
    'Sanitización completa de superficies con productos certificados',
    90,
    true
),
(
    (SELECT id FROM companies WHERE name = 'EcoSan Plagas' LIMIT 1),
    'Inspección Preventiva',
    'desinsectacion',
    'Inspección y monitoreo sin aplicación de productos',
    60,
    false
);

-- =====================================================
-- PARTE 6: SERVICIOS PROGRAMADOS
-- =====================================================

-- Servicios para el Restaurante Providencia
INSERT INTO scheduled_services (
    company_id, client_id, location_id, service_type_id,
    technician_id, scheduled_date, scheduled_time,
    status, service_price, special_instructions,
    created_by
) VALUES
-- Servicio recurrente mensual
(
    (SELECT id FROM companies WHERE name = 'EcoSan Plagas' LIMIT 1),
    (SELECT id FROM clients WHERE client_name = 'Grupo Gastronómico DelMar'),
    (SELECT id FROM client_locations WHERE location_code = 'GDM-PROV'),
    (SELECT id FROM service_types WHERE name = 'Desratización Mensual' LIMIT 1),
    (SELECT id FROM user_profiles WHERE role = 'technician' LIMIT 1),
    CURRENT_DATE + INTERVAL '3 days',
    '09:00:00',
    'scheduled',
    180000,
    'Coordinar con jefe de cocina. Evitar horario de almuerzo (12:00-15:00)',
    (SELECT id FROM user_profiles WHERE role = 'admin' LIMIT 1)
),
-- Servicio de desinsectación
(
    (SELECT id FROM companies WHERE name = 'EcoSan Plagas' LIMIT 1),
    (SELECT id FROM clients WHERE client_name = 'Grupo Gastronómico DelMar'),
    (SELECT id FROM client_locations WHERE location_code = 'GDM-PROV'),
    (SELECT id FROM service_types WHERE name = 'Desinsectación Integral' LIMIT 1),
    (SELECT id FROM user_profiles WHERE role = 'technician' LIMIT 1),
    CURRENT_DATE + INTERVAL '7 days',
    '10:00:00',
    'scheduled',
    250000,
    'Aplicar gel en grietas de la cocina. Cliente reportó avistamiento de cucarachas',
    (SELECT id FROM user_profiles WHERE role = 'admin' LIMIT 1)
);

-- Servicio para el Hotel
INSERT INTO scheduled_services (
    company_id, client_id, location_id, service_type_id,
    technician_id, scheduled_date, scheduled_time,
    status, service_price,
    created_by
) VALUES
(
    (SELECT id FROM companies WHERE name = 'EcoSan Plagas' LIMIT 1),
    (SELECT id FROM clients WHERE client_name = 'Hotel Plaza Mayor'),
    (SELECT id FROM client_locations WHERE location_code = 'HPM-MAIN'),
    (SELECT id FROM service_types WHERE name = 'Desratización Mensual' LIMIT 1),
    (SELECT id FROM user_profiles WHERE role = 'technician' LIMIT 1),
    CURRENT_DATE + INTERVAL '5 days',
    '08:00:00',
    'scheduled',
    320000,
    (SELECT id FROM user_profiles WHERE role = 'admin' LIMIT 1)
);

-- =====================================================
-- PARTE 7: TRANSFERENCIAS A TÉCNICOS
-- =====================================================

-- Transferir productos de bodega principal a técnico
INSERT INTO warehouse_transfers (
    company_id, product_id, transfer_type,
    to_warehouse_id, quantity, unit_cost,
    reason, authorized_by
) VALUES
-- Transferir rodenticida
(
    (SELECT id FROM companies WHERE name = 'EcoSan Plagas' LIMIT 1),
    (SELECT id FROM inventory_products WHERE internal_code = 'ROD-001'),
    'main_to_technician',
    (SELECT id FROM technician_warehouses WHERE technician_id = (SELECT id FROM user_profiles WHERE role = 'technician' LIMIT 1)),
    5.0,
    12500,
    'Carga inicial para servicios programados de la semana',
    (SELECT id FROM user_profiles WHERE role = 'admin' LIMIT 1)
),
-- Transferir insecticida
(
    (SELECT id FROM companies WHERE name = 'EcoSan Plagas' LIMIT 1),
    (SELECT id FROM inventory_products WHERE internal_code = 'INS-001'),
    'main_to_technician',
    (SELECT id FROM technician_warehouses WHERE technician_id = (SELECT id FROM user_profiles WHERE role = 'technician' LIMIT 1)),
    2.0,
    45000,
    'Para servicio de desinsectación programado',
    (SELECT id FROM user_profiles WHERE role = 'admin' LIMIT 1)
),
-- Transferir gel
(
    (SELECT id FROM companies WHERE name = 'EcoSan Plagas' LIMIT 1),
    (SELECT id FROM inventory_products WHERE internal_code = 'INS-003'),
    'main_to_technician',
    (SELECT id FROM technician_warehouses WHERE technician_id = (SELECT id FROM user_profiles WHERE role = 'technician' LIMIT 1)),
    0.5,
    95000,
    'Para aplicación en restaurante',
    (SELECT id FROM user_profiles WHERE role = 'admin' LIMIT 1)
);

-- =====================================================
-- VERIFICACIÓN DE DATOS
-- =====================================================

-- Ver resumen de lo creado
SELECT 
    'Categorías de Egresos' as tabla,
    COUNT(*) as cantidad
FROM expense_categories
WHERE company_id = (SELECT id FROM companies WHERE name = 'EcoSan Plagas' LIMIT 1)

UNION ALL

SELECT 
    'Productos en Inventario',
    COUNT(*)
FROM inventory_products
WHERE company_id = (SELECT id FROM companies WHERE name = 'EcoSan Plagas' LIMIT 1)

UNION ALL

SELECT 
    'Clientes',
    COUNT(*)
FROM clients
WHERE company_id = (SELECT id FROM companies WHERE name = 'EcoSan Plagas' LIMIT 1)

UNION ALL

SELECT 
    'Sedes de Clientes',
    COUNT(*)
FROM client_locations cl
INNER JOIN clients c ON c.id = cl.client_id
WHERE c.company_id = (SELECT id FROM companies WHERE name = 'EcoSan Plagas' LIMIT 1)

UNION ALL

SELECT 
    'Tipos de Dispositivos',
    COUNT(*)
FROM device_types
WHERE company_id = (SELECT id FROM companies WHERE name = 'EcoSan Plagas' LIMIT 1)

UNION ALL

SELECT 
    'Dispositivos Instalados',
    COUNT(*)
FROM client_location_devices cld
INNER JOIN client_locations cl ON cl.id = cld.location_id
INNER JOIN clients c ON c.id = cl.client_id
WHERE c.company_id = (SELECT id FROM companies WHERE name = 'EcoSan Plagas' LIMIT 1)

UNION ALL

SELECT 
    'Tipos de Servicio',
    COUNT(*)
FROM service_types
WHERE company_id = (SELECT id FROM companies WHERE name = 'EcoSan Plagas' LIMIT 1)

UNION ALL

SELECT 
    'Servicios Programados',
    COUNT(*)
FROM scheduled_services
WHERE company_id = (SELECT id FROM companies WHERE name = 'EcoSan Plagas' LIMIT 1)

UNION ALL

SELECT 
    'Bodegas de Técnicos',
    COUNT(*)
FROM technician_warehouses
WHERE company_id = (SELECT id FROM companies WHERE name = 'EcoSan Plagas' LIMIT 1)

UNION ALL

SELECT 
    'Transferencias Realizadas',
    COUNT(*)
FROM warehouse_transfers
WHERE company_id = (SELECT id FROM companies WHERE name = 'EcoSan Plagas' LIMIT 1);

-- Ver stock actual en bodega principal
SELECT 
    name as producto,
    main_warehouse_stock as stock_principal,
    storage_unit as unidad,
    minimum_stock as stock_minimo,
    CASE 
        WHEN main_warehouse_stock <= minimum_stock THEN '⚠️ BAJO'
        ELSE '✅ OK'
    END as estado
FROM inventory_products
WHERE company_id = (SELECT id FROM companies WHERE name = 'EcoSan Plagas' LIMIT 1)
ORDER BY name;

-- Ver stock en bodega de técnico
SELECT 
    ip.name as producto,
    tws.current_stock as stock_tecnico,
    ip.storage_unit as unidad,
    tw.warehouse_name as bodega
FROM technician_warehouse_stock tws
INNER JOIN inventory_products ip ON ip.id = tws.product_id
INNER JOIN technician_warehouses tw ON tw.id = tws.warehouse_id
WHERE tw.company_id = (SELECT id FROM companies WHERE name = 'EcoSan Plagas' LIMIT 1)
ORDER BY ip.name;
