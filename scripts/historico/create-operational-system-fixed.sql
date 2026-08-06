-- =====================================================
-- VERIPEST - SISTEMA OPERATIVO COMPLETO (CORREGIDO)
-- Con Sistema de Bodegas por Técnico
-- =====================================================

-- =====================================================
-- LIMPIEZA Y PREPARACIÓN
-- =====================================================

-- Eliminar tablas existentes del sistema operativo (en orden correcto por dependencias)
DROP TABLE IF EXISTS service_product_usage CASCADE;
DROP TABLE IF EXISTS device_inspections CASCADE;
DROP TABLE IF EXISTS service_executions CASCADE;
DROP TABLE IF EXISTS service_recurrence_config CASCADE;
DROP TABLE IF EXISTS scheduled_services CASCADE;
DROP TABLE IF EXISTS service_types CASCADE;
DROP TABLE IF EXISTS client_documents CASCADE;
DROP TABLE IF EXISTS client_service_agreements CASCADE;
DROP TABLE IF EXISTS client_location_contacts CASCADE;
DROP TABLE IF EXISTS client_location_devices CASCADE;
DROP TABLE IF EXISTS client_locations CASCADE;
DROP TABLE IF EXISTS clients CASCADE;
DROP TABLE IF EXISTS device_type_custom_fields CASCADE;
DROP TABLE IF EXISTS device_types CASCADE;
DROP TABLE IF EXISTS inventory_alerts CASCADE;
DROP TABLE IF EXISTS warehouse_transfers CASCADE;
DROP TABLE IF EXISTS inventory_movements CASCADE;
DROP TABLE IF EXISTS product_purchases CASCADE;
DROP TABLE IF EXISTS technician_warehouse_stock CASCADE;
DROP TABLE IF EXISTS technician_warehouses CASCADE;
DROP TABLE IF EXISTS inventory_products CASCADE;
DROP TABLE IF EXISTS expenses CASCADE;
DROP TABLE IF EXISTS expense_categories CASCADE;

-- Eliminar funciones y triggers
DROP FUNCTION IF EXISTS update_updated_at_column() CASCADE;
DROP FUNCTION IF EXISTS update_main_warehouse_stock_on_purchase() CASCADE;
DROP FUNCTION IF EXISTS process_warehouse_transfer() CASCADE;
DROP FUNCTION IF EXISTS deduct_product_from_technician_warehouse() CASCADE;
DROP FUNCTION IF EXISTS check_low_stock() CASCADE;
DROP FUNCTION IF EXISTS create_technician_warehouse() CASCADE;

-- =====================================================
-- PARTE 1: SISTEMA DE BODEGAS E INVENTARIO
-- =====================================================

-- Categorías de egresos
CREATE TABLE expense_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    
    name VARCHAR(255) NOT NULL,
    description TEXT,
    affects_inventory BOOLEAN DEFAULT false,
    account_code VARCHAR(50),
    
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    UNIQUE(company_id, name)
);

-- Egresos (Compras y gastos)
CREATE TABLE expenses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    category_id UUID NOT NULL REFERENCES expense_categories(id) ON DELETE RESTRICT,
    
    expense_date DATE NOT NULL,
    description TEXT NOT NULL,
    supplier_name VARCHAR(255),
    invoice_number VARCHAR(100),
    
    amount DECIMAL(12,2) NOT NULL,
    tax_amount DECIMAL(12,2) DEFAULT 0,
    total_amount DECIMAL(12,2) GENERATED ALWAYS AS (amount + COALESCE(tax_amount, 0)) STORED,
    
    invoice_pdf_url TEXT,
    receipt_pdf_url TEXT,
    
    payment_method VARCHAR(50) CHECK (payment_method IN ('cash', 'transfer', 'check', 'credit_card', 'debit_card')),
    payment_reference VARCHAR(255),
    
    affects_inventory BOOLEAN DEFAULT false,
    inventory_processed BOOLEAN DEFAULT false,
    
    notes TEXT,
    created_by UUID REFERENCES user_profiles(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Productos en inventario
CREATE TABLE inventory_products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    
    -- Identificación
    name VARCHAR(255) NOT NULL,
    internal_code VARCHAR(100),
    brand VARCHAR(255),
    
    -- Registros legales Chile
    isp_registry VARCHAR(100),
    sag_registry VARCHAR(100),
    
    -- Información técnica
    active_ingredient TEXT,
    concentration VARCHAR(100),
    toxicity_level INTEGER CHECK (toxicity_level BETWEEN 1 AND 4),
    
    -- Unidades
    storage_unit VARCHAR(20) NOT NULL CHECK (storage_unit IN ('kg', 'lt', 'ml', 'gr', 'unit')),
    application_unit VARCHAR(20) NOT NULL CHECK (application_unit IN ('gr', 'ml', 'unit')),
    conversion_factor DECIMAL(10,4) DEFAULT 1,
    
    -- Stock en bodega PRINCIPAL
    main_warehouse_stock DECIMAL(12,3) DEFAULT 0,
    minimum_stock DECIMAL(12,3) DEFAULT 0,
    average_cost_per_unit DECIMAL(12,4) DEFAULT 0,
    
    -- Alertas
    low_stock_alert BOOLEAN DEFAULT false,
    requires_reorder BOOLEAN DEFAULT false,
    
    is_active BOOLEAN DEFAULT true,
    
    description TEXT,
    safety_instructions TEXT,
    storage_conditions TEXT,
    expiration_months INTEGER,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    UNIQUE(company_id, name)
);

-- Bodegas de técnicos
CREATE TABLE technician_warehouses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    technician_id UUID NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    
    warehouse_name VARCHAR(255) NOT NULL,
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    UNIQUE(technician_id)
);

-- Stock por bodega de técnico
CREATE TABLE technician_warehouse_stock (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    warehouse_id UUID NOT NULL REFERENCES technician_warehouses(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES inventory_products(id) ON DELETE RESTRICT,
    
    current_stock DECIMAL(12,3) DEFAULT 0,
    last_updated TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    UNIQUE(warehouse_id, product_id)
);

-- Transferencias entre bodegas
CREATE TABLE warehouse_transfers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES inventory_products(id) ON DELETE RESTRICT,
    
    transfer_type VARCHAR(50) NOT NULL CHECK (transfer_type IN (
        'main_to_technician',
        'technician_to_main',
        'technician_to_technician'
    )),
    
    from_warehouse_id UUID REFERENCES technician_warehouses(id),
    to_warehouse_id UUID REFERENCES technician_warehouses(id),
    
    quantity DECIMAL(12,3) NOT NULL,
    unit_cost DECIMAL(12,4),
    
    reason TEXT,
    authorized_by UUID REFERENCES user_profiles(id),
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Compras de productos
CREATE TABLE product_purchases (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    expense_id UUID NOT NULL REFERENCES expenses(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES inventory_products(id) ON DELETE RESTRICT,
    
    quantity_purchased DECIMAL(12,3) NOT NULL,
    unit_price DECIMAL(12,4) NOT NULL,
    total_cost DECIMAL(12,2) GENERATED ALWAYS AS (quantity_purchased * unit_price) STORED,
    
    batch_number VARCHAR(100),
    expiration_date DATE,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Movimientos de inventario (principal)
CREATE TABLE inventory_movements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES inventory_products(id) ON DELETE RESTRICT,
    
    movement_type VARCHAR(50) NOT NULL CHECK (movement_type IN (
        'purchase', 'transfer_out', 'transfer_in',
        'adjustment', 'waste', 'return_to_supplier'
    )),
    
    quantity DECIMAL(12,3) NOT NULL,
    unit_cost DECIMAL(12,4) DEFAULT 0,
    
    reference_type VARCHAR(50),
    reference_id UUID,
    
    stock_after DECIMAL(12,3) NOT NULL,
    
    performed_by UUID REFERENCES user_profiles(id),
    notes TEXT,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Alertas de inventario
CREATE TABLE inventory_alerts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id UUID NOT NULL REFERENCES inventory_products(id) ON DELETE CASCADE,
    
    alert_type VARCHAR(50) NOT NULL CHECK (alert_type IN (
        'low_stock', 'out_of_stock', 'expiring_soon', 'expired'
    )),
    
    alert_message TEXT NOT NULL,
    severity VARCHAR(20) NOT NULL CHECK (severity IN ('info', 'warning', 'critical')),
    
    is_resolved BOOLEAN DEFAULT false,
    resolved_at TIMESTAMP WITH TIME ZONE,
    resolved_by UUID REFERENCES user_profiles(id),
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =====================================================
-- PARTE 2: CATÁLOGO DE DISPOSITIVOS
-- =====================================================

CREATE TABLE device_types (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
    
    service_category VARCHAR(50) NOT NULL CHECK (service_category IN (
        'desratizacion', 'desinsectacion', 'control_aves',
        'higienizado', 'sanitizacion', 'exclusion_plagas'
    )),
    
    name VARCHAR(255) NOT NULL,
    description TEXT,
    icon_name VARCHAR(100),
    
    requires_bait BOOLEAN DEFAULT false,
    requires_product_application BOOLEAN DEFAULT false,
    requires_inspection_only BOOLEAN DEFAULT false,
    
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    UNIQUE(company_id, service_category, name)
);

CREATE TABLE device_type_custom_fields (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    device_type_id UUID NOT NULL REFERENCES device_types(id) ON DELETE CASCADE,
    
    field_name VARCHAR(100) NOT NULL,
    field_label VARCHAR(255) NOT NULL,
    field_type VARCHAR(50) NOT NULL CHECK (field_type IN (
        'text', 'number', 'select', 'multiselect', 'boolean', 'date'
    )),
    
    field_options TEXT[],
    is_required BOOLEAN DEFAULT false,
    default_value TEXT,
    display_order INTEGER DEFAULT 0,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =====================================================
-- PARTE 3: CLIENTES Y SEDES
-- =====================================================

CREATE TABLE clients (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    
    client_name VARCHAR(255) NOT NULL,
    client_type VARCHAR(50) CHECK (client_type IN ('residential', 'commercial', 'industrial', 'public')),
    client_rut VARCHAR(20),
    legal_representative VARCHAR(255),
    
    contact_person VARCHAR(255),
    contact_email VARCHAR(255),
    contact_phone VARCHAR(50),
    contact_position VARCHAR(100),
    
    address TEXT,
    city VARCHAR(100),
    region VARCHAR(100),
    
    monthly_contract_value DECIMAL(12,2) DEFAULT 0,
    payment_terms_days INTEGER DEFAULT 30,
    payment_method VARCHAR(50) CHECK (payment_method IN ('transfer', 'check', 'cash', 'invoice')),
    billing_email VARCHAR(255),
    
    requires_photos BOOLEAN DEFAULT false,
    requires_detailed_reports BOOLEAN DEFAULT false,
    is_public_entity BOOLEAN DEFAULT false,
    
    is_active BOOLEAN DEFAULT true,
    notes TEXT,
    special_instructions TEXT,
    
    created_by UUID REFERENCES user_profiles(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE client_locations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
    
    location_name VARCHAR(255) NOT NULL,
    location_code VARCHAR(50),
    
    address TEXT NOT NULL,
    city VARCHAR(100),
    region VARCHAR(100),
    
    contact_person VARCHAR(255),
    contact_phone VARCHAR(50),
    contact_email VARCHAR(255),
    
    location_type VARCHAR(100),
    square_meters DECIMAL(10,2),
    floors_count INTEGER,
    
    latitude DECIMAL(10,8),
    longitude DECIMAL(11,8),
    
    access_instructions TEXT,
    access_schedule TEXT,
    requires_appointment BOOLEAN DEFAULT false,
    
    special_instructions TEXT,
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE client_location_devices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    location_id UUID NOT NULL REFERENCES client_locations(id) ON DELETE CASCADE,
    device_type_id UUID NOT NULL REFERENCES device_types(id) ON DELETE RESTRICT,
    
    device_number VARCHAR(50) NOT NULL,
    device_name VARCHAR(255),
    
    location_detail TEXT NOT NULL,
    floor_level VARCHAR(50),
    zone VARCHAR(100),
    
    x_coordinate DECIMAL(10,2),
    y_coordinate DECIMAL(10,2),
    
    installation_photo_url TEXT,
    location_photo_url TEXT,
    
    is_active BOOLEAN DEFAULT true,
    installation_date DATE,
    last_inspection_date DATE,
    
    notes TEXT,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    UNIQUE(location_id, device_number)
);

CREATE TABLE client_location_contacts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    location_id UUID NOT NULL REFERENCES client_locations(id) ON DELETE CASCADE,
    
    contact_name VARCHAR(255) NOT NULL,
    contact_position VARCHAR(100),
    contact_phone VARCHAR(50),
    contact_email VARCHAR(255),
    
    is_primary BOOLEAN DEFAULT false,
    can_sign_services BOOLEAN DEFAULT false,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE client_service_agreements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
    
    agreement_name VARCHAR(255) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE,
    
    services_included TEXT[],
    frequency_description TEXT,
    monthly_value DECIMAL(12,2) NOT NULL,
    
    contract_pdf_url TEXT,
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE client_documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
    
    document_name VARCHAR(255) NOT NULL,
    document_type VARCHAR(100),
    document_url TEXT NOT NULL,
    
    uploaded_by UUID REFERENCES user_profiles(id),
    uploaded_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =====================================================
-- PARTE 4: SERVICIOS Y CALENDARIO
-- =====================================================

CREATE TABLE service_types (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    
    name VARCHAR(255) NOT NULL,
    category VARCHAR(50) NOT NULL CHECK (category IN (
        'desratizacion', 'desinsectacion', 'control_aves',
        'higienizado', 'sanitizacion', 'exclusion_plagas'
    )),
    
    description TEXT,
    estimated_duration_minutes INTEGER DEFAULT 120,
    requires_certification BOOLEAN DEFAULT false,
    
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    UNIQUE(company_id, name)
);

CREATE TABLE scheduled_services (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    client_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
    location_id UUID NOT NULL REFERENCES client_locations(id) ON DELETE CASCADE,
    service_type_id UUID NOT NULL REFERENCES service_types(id) ON DELETE RESTRICT,
    technician_id UUID REFERENCES user_profiles(id) ON DELETE SET NULL,
    
    scheduled_date DATE NOT NULL,
    scheduled_time TIME,
    estimated_duration_minutes INTEGER DEFAULT 120,
    
    status VARCHAR(50) NOT NULL DEFAULT 'scheduled' CHECK (status IN (
        'scheduled', 'confirmed', 'in_progress', 
        'completed', 'cancelled', 'rescheduled'
    )),
    
    is_recurring BOOLEAN DEFAULT false,
    parent_service_id UUID REFERENCES scheduled_services(id) ON DELETE SET NULL,
    recurrence_instance_number INTEGER DEFAULT 0,
    
    service_price DECIMAL(12,2) DEFAULT 0,
    additional_costs DECIMAL(12,2) DEFAULT 0,
    
    special_instructions TEXT,
    admin_notes TEXT,
    cancellation_reason TEXT,
    
    created_by UUID REFERENCES user_profiles(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE service_recurrence_config (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    scheduled_service_id UUID NOT NULL REFERENCES scheduled_services(id) ON DELETE CASCADE,
    
    recurrence_type VARCHAR(50) NOT NULL CHECK (recurrence_type IN (
        'weekly', 'biweekly', 'monthly', 'quarterly', 'yearly'
    )),
    
    week_of_month INTEGER CHECK (week_of_month BETWEEN 1 AND 4),
    day_of_week INTEGER CHECK (day_of_week BETWEEN 0 AND 6),
    interval_value INTEGER DEFAULT 1,
    
    end_type VARCHAR(50) CHECK (end_type IN ('never', 'after_occurrences', 'on_date')),
    end_date DATE,
    max_occurrences INTEGER,
    current_occurrence INTEGER DEFAULT 0,
    
    next_occurrence_date DATE,
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =====================================================
-- PARTE 5: EJECUCIÓN DE SERVICIOS
-- =====================================================

CREATE TABLE service_executions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    scheduled_service_id UUID NOT NULL REFERENCES scheduled_services(id) ON DELETE CASCADE,
    technician_id UUID NOT NULL REFERENCES user_profiles(id) ON DELETE RESTRICT,
    
    started_at TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE,
    actual_duration_minutes INTEGER,
    
    start_latitude DECIMAL(10,8),
    start_longitude DECIMAL(11,8),
    end_latitude DECIMAL(10,8),
    end_longitude DECIMAL(11,8),
    
    work_description TEXT,
    areas_treated TEXT[],
    techniques_used TEXT[],
    
    observations TEXT,
    recommendations TEXT,
    
    before_photos TEXT[],
    during_photos TEXT[],
    after_photos TEXT[],
    
    client_signature_url TEXT,
    client_name_signed VARCHAR(255),
    client_position VARCHAR(255),
    client_rut VARCHAR(20),
    
    client_satisfaction_rating INTEGER CHECK (client_satisfaction_rating BETWEEN 1 AND 5),
    client_feedback TEXT,
    
    execution_status VARCHAR(50) DEFAULT 'draft' CHECK (execution_status IN (
        'draft', 'in_progress', 'completed', 
        'pending_validation', 'validated', 'rejected'
    )),
    
    validated_by UUID REFERENCES user_profiles(id),
    validated_at TIMESTAMP WITH TIME ZONE,
    validation_notes TEXT,
    
    certificate_generated BOOLEAN DEFAULT false,
    certificate_url TEXT,
    certificate_number VARCHAR(100),
    certificate_sent_at TIMESTAMP WITH TIME ZONE,
    certificate_sent_to VARCHAR(255),
    
    total_product_cost DECIMAL(12,2) DEFAULT 0,
    payment_status VARCHAR(50) DEFAULT 'pending' CHECK (payment_status IN (
        'pending', 'paid', 'overdue'
    )),
    payment_date DATE,
    payment_reference VARCHAR(255),
    invoice_pdf_url TEXT,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE device_inspections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_execution_id UUID NOT NULL REFERENCES service_executions(id) ON DELETE CASCADE,
    device_id UUID NOT NULL REFERENCES client_location_devices(id) ON DELETE RESTRICT,
    
    inspection_date TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    status VARCHAR(50) NOT NULL CHECK (status IN (
        'ok', 'needs_attention', 'needs_replacement', 'removed', 'relocated'
    )),
    
    custom_data JSONB,
    actions_taken TEXT[],
    
    photo_before TEXT,
    photo_after TEXT,
    
    observations TEXT,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE service_product_usage (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_execution_id UUID NOT NULL REFERENCES service_executions(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES inventory_products(id) ON DELETE RESTRICT,
    warehouse_id UUID NOT NULL REFERENCES technician_warehouses(id) ON DELETE RESTRICT,
    
    quantity_used DECIMAL(12,3) NOT NULL,
    quantity_unit VARCHAR(20) NOT NULL,
    quantity_in_storage_unit DECIMAL(12,3),
    
    unit_cost DECIMAL(12,4),
    total_cost DECIMAL(12,2),
    
    application_method VARCHAR(255),
    target_pest VARCHAR(255),
    dilution_rate VARCHAR(100),
    application_area TEXT,
    
    applied_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =====================================================
-- ÍNDICES
-- =====================================================

CREATE INDEX idx_expenses_company_date ON expenses(company_id, expense_date DESC);
CREATE INDEX idx_inventory_products_company ON inventory_products(company_id);
CREATE INDEX idx_inventory_products_low_stock ON inventory_products(company_id, low_stock_alert) WHERE low_stock_alert = true;
CREATE INDEX idx_technician_warehouses_technician ON technician_warehouses(technician_id);
CREATE INDEX idx_warehouse_transfers_product ON warehouse_transfers(product_id, created_at DESC);
CREATE INDEX idx_clients_company ON clients(company_id);
CREATE INDEX idx_client_locations_client ON client_locations(client_id);
CREATE INDEX idx_scheduled_services_date ON scheduled_services(company_id, scheduled_date);
CREATE INDEX idx_scheduled_services_technician ON scheduled_services(technician_id, scheduled_date);
CREATE INDEX idx_service_executions_service ON service_executions(scheduled_service_id);
CREATE INDEX idx_service_executions_payment ON service_executions(payment_status, payment_date);

-- =====================================================
-- TRIGGERS
-- =====================================================

-- Función para updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Aplicar a todas las tablas con updated_at
DO $$
DECLARE
    t text;
BEGIN
    FOR t IN 
        SELECT table_name 
        FROM information_schema.columns 
        WHERE column_name = 'updated_at' 
        AND table_schema = 'public'
        AND table_name IN (
            'expense_categories', 'expenses', 'inventory_products', 
            'technician_warehouses', 'device_types', 'clients', 
            'client_locations', 'client_location_devices', 
            'client_service_agreements', 'service_types', 
            'scheduled_services', 'service_recurrence_config', 'service_executions'
        )
    LOOP
        EXECUTE format('
            DROP TRIGGER IF EXISTS update_%I_updated_at ON %I;
            CREATE TRIGGER update_%I_updated_at 
                BEFORE UPDATE ON %I
                FOR EACH ROW 
                EXECUTE FUNCTION update_updated_at_column();
        ', t, t, t, t);
    END LOOP;
END $$;

-- Trigger: Actualizar stock principal al comprar
CREATE OR REPLACE FUNCTION update_main_warehouse_stock_on_purchase()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE inventory_products 
    SET main_warehouse_stock = main_warehouse_stock + NEW.quantity_purchased
    WHERE id = NEW.product_id;
    
    INSERT INTO inventory_movements (
        company_id, product_id, movement_type, 
        quantity, unit_cost, reference_type, reference_id,
        stock_after, performed_by
    )
    SELECT 
        ip.company_id, NEW.product_id, 'purchase',
        NEW.quantity_purchased, NEW.unit_price, 'product_purchase', NEW.id,
        ip.main_warehouse_stock + NEW.quantity_purchased,
        (SELECT created_by FROM expenses WHERE id = NEW.expense_id)
    FROM inventory_products ip
    WHERE ip.id = NEW.product_id;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_main_warehouse_stock ON product_purchases;
CREATE TRIGGER trigger_update_main_warehouse_stock
    AFTER INSERT ON product_purchases
    FOR EACH ROW
    EXECUTE FUNCTION update_main_warehouse_stock_on_purchase();

-- Trigger: Transferencias entre bodegas
CREATE OR REPLACE FUNCTION process_warehouse_transfer()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.transfer_type = 'main_to_technician' THEN
        UPDATE inventory_products 
        SET main_warehouse_stock = main_warehouse_stock - NEW.quantity
        WHERE id = NEW.product_id;
        
        INSERT INTO technician_warehouse_stock (warehouse_id, product_id, current_stock)
        VALUES (NEW.to_warehouse_id, NEW.product_id, NEW.quantity)
        ON CONFLICT (warehouse_id, product_id) 
        DO UPDATE SET 
            current_stock = technician_warehouse_stock.current_stock + NEW.quantity,
            last_updated = NOW();
            
    ELSIF NEW.transfer_type = 'technician_to_main' THEN
        UPDATE inventory_products 
        SET main_warehouse_stock = main_warehouse_stock + NEW.quantity
        WHERE id = NEW.product_id;
        
        UPDATE technician_warehouse_stock
        SET current_stock = current_stock - NEW.quantity,
            last_updated = NOW()
        WHERE warehouse_id = NEW.from_warehouse_id 
        AND product_id = NEW.product_id;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_process_warehouse_transfer ON warehouse_transfers;
CREATE TRIGGER trigger_process_warehouse_transfer
    AFTER INSERT ON warehouse_transfers
    FOR EACH ROW
    EXECUTE FUNCTION process_warehouse_transfer();

-- Trigger: Uso de producto en servicio
CREATE OR REPLACE FUNCTION deduct_product_from_technician_warehouse()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE technician_warehouse_stock
    SET current_stock = current_stock - NEW.quantity_used,
        last_updated = NOW()
    WHERE warehouse_id = NEW.warehouse_id 
    AND product_id = NEW.product_id;
    
    UPDATE service_executions
    SET total_product_cost = total_product_cost + COALESCE(NEW.total_cost, 0)
    WHERE id = NEW.service_execution_id;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_deduct_product_usage ON service_product_usage;
CREATE TRIGGER trigger_deduct_product_usage
    AFTER INSERT ON service_product_usage
    FOR EACH ROW
    EXECUTE FUNCTION deduct_product_from_technician_warehouse();

-- Trigger: Alertas de stock bajo
CREATE OR REPLACE FUNCTION check_low_stock()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.main_warehouse_stock <= NEW.minimum_stock AND 
       OLD.main_warehouse_stock > NEW.minimum_stock THEN
        
        INSERT INTO inventory_alerts (
            product_id, alert_type, alert_message, severity
        ) VALUES (
            NEW.id,
            CASE WHEN NEW.main_warehouse_stock <= 0 THEN 'out_of_stock' ELSE 'low_stock' END,
            'El producto ' || NEW.name || ' tiene stock bajo en bodega principal (' || NEW.main_warehouse_stock || ' ' || NEW.storage_unit || ')',
            CASE WHEN NEW.main_warehouse_stock <= 0 THEN 'critical' ELSE 'warning' END
        );
        
        UPDATE inventory_products
        SET low_stock_alert = true
        WHERE id = NEW.id;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_check_low_stock ON inventory_products;
CREATE TRIGGER trigger_check_low_stock
    AFTER UPDATE ON inventory_products
    FOR EACH ROW
    EXECUTE FUNCTION check_low_stock();

-- Trigger: Crear bodega automáticamente al crear técnico
CREATE OR REPLACE FUNCTION create_technician_warehouse()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.role = 'technician' THEN
        INSERT INTO technician_warehouses (
            technician_id, company_id, warehouse_name
        ) VALUES (
            NEW.id, 
            NEW.company_id, 
            'Bodega de ' || NEW.full_name
        );
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_create_technician_warehouse ON user_profiles;
CREATE TRIGGER trigger_create_technician_warehouse
    AFTER INSERT ON user_profiles
    FOR EACH ROW
    EXECUTE FUNCTION create_technician_warehouse();

-- =====================================================
-- ROW LEVEL SECURITY
-- =====================================================

ALTER TABLE expense_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE technician_warehouses ENABLE ROW LEVEL SECURITY;
ALTER TABLE technician_warehouse_stock ENABLE ROW LEVEL SECURITY;
ALTER TABLE warehouse_transfers ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE device_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE device_type_custom_fields ENABLE ROW LEVEL SECURITY;
ALTER TABLE clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE client_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE client_location_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE client_location_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE client_service_agreements ENABLE ROW LEVEL SECURITY;
ALTER TABLE client_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE scheduled_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_recurrence_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_executions ENABLE ROW LEVEL SECURITY;
ALTER TABLE device_inspections ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_product_usage ENABLE ROW LEVEL SECURITY;

-- Políticas para global_admin (acceso total)
DO $$
DECLARE
    tables text[] := ARRAY[
        'expense_categories', 'expenses', 'inventory_products', 
        'technician_warehouses', 'technician_warehouse_stock', 'warehouse_transfers',
        'product_purchases', 'inventory_movements', 'inventory_alerts',
        'device_types', 'device_type_custom_fields',
        'clients', 'client_locations', 'client_location_devices',
        'client_location_contacts', 'client_service_agreements', 'client_documents',
        'service_types', 'scheduled_services', 'service_recurrence_config',
        'service_executions', 'device_inspections', 'service_product_usage'
    ];
    t text;
BEGIN
    FOREACH t IN ARRAY tables
    LOOP
        EXECUTE format('
            CREATE POLICY "global_admin_all_%I" ON %I
                FOR ALL TO authenticated
                USING (is_global_admin())
        ', t, t);
    END LOOP;
END $$;

-- Políticas para tablas CON company_id directo
CREATE POLICY "company_users_expense_categories" ON expense_categories
    FOR ALL TO authenticated
    USING (company_id IN (SELECT company_id FROM user_profiles WHERE id = auth.uid()));

CREATE POLICY "company_users_expenses" ON expenses
    FOR ALL TO authenticated
    USING (company_id IN (SELECT company_id FROM user_profiles WHERE id = auth.uid()));

CREATE POLICY "company_users_inventory_products" ON inventory_products
    FOR ALL TO authenticated
    USING (company_id IN (SELECT company_id FROM user_profiles WHERE id = auth.uid()));

CREATE POLICY "company_users_technician_warehouses" ON technician_warehouses
    FOR ALL TO authenticated
    USING (company_id IN (SELECT company_id FROM user_profiles WHERE id = auth.uid()));

CREATE POLICY "company_users_warehouse_transfers" ON warehouse_transfers
    FOR ALL TO authenticated
    USING (company_id IN (SELECT company_id FROM user_profiles WHERE id = auth.uid()));

CREATE POLICY "company_users_inventory_movements" ON inventory_movements
    FOR ALL TO authenticated
    USING (company_id IN (SELECT company_id FROM user_profiles WHERE id = auth.uid()));

CREATE POLICY "company_users_device_types" ON device_types
    FOR ALL TO authenticated
    USING (company_id IN (SELECT company_id FROM user_profiles WHERE id = auth.uid()));

CREATE POLICY "company_users_clients" ON clients
    FOR ALL TO authenticated
    USING (company_id IN (SELECT company_id FROM user_profiles WHERE id = auth.uid()));

CREATE POLICY "company_users_service_types" ON service_types
    FOR ALL TO authenticated
    USING (company_id IN (SELECT company_id FROM user_profiles WHERE id = auth.uid()));

CREATE POLICY "company_users_scheduled_services" ON scheduled_services
    FOR ALL TO authenticated
    USING (company_id IN (SELECT company_id FROM user_profiles WHERE id = auth.uid()));

-- Políticas para tablas SIN company_id (usan JOIN)
CREATE POLICY "company_users_product_purchases" ON product_purchases
    FOR ALL TO authenticated
    USING (
        expense_id IN (
            SELECT id FROM expenses 
            WHERE company_id IN (SELECT company_id FROM user_profiles WHERE id = auth.uid())
        )
    );

CREATE POLICY "company_users_inventory_alerts" ON inventory_alerts
    FOR ALL TO authenticated
    USING (
        product_id IN (
            SELECT id FROM inventory_products 
            WHERE company_id IN (SELECT company_id FROM user_profiles WHERE id = auth.uid())
        )
    );

CREATE POLICY "company_users_device_type_custom_fields" ON device_type_custom_fields
    FOR ALL TO authenticated
    USING (
        device_type_id IN (
            SELECT id FROM device_types 
            WHERE company_id IN (SELECT company_id FROM user_profiles WHERE id = auth.uid())
        )
    );

CREATE POLICY "company_users_client_locations" ON client_locations
    FOR ALL TO authenticated
    USING (
        client_id IN (
            SELECT id FROM clients 
            WHERE company_id IN (SELECT company_id FROM user_profiles WHERE id = auth.uid())
        )
    );

CREATE POLICY "company_users_client_location_devices" ON client_location_devices
    FOR ALL TO authenticated
    USING (
        location_id IN (
            SELECT cl.id FROM client_locations cl
            JOIN clients c ON cl.client_id = c.id
            WHERE c.company_id IN (SELECT company_id FROM user_profiles WHERE id = auth.uid())
        )
    );

CREATE POLICY "company_users_client_location_contacts" ON client_location_contacts
    FOR ALL TO authenticated
    USING (
        location_id IN (
            SELECT cl.id FROM client_locations cl
            JOIN clients c ON cl.client_id = c.id
            WHERE c.company_id IN (SELECT company_id FROM user_profiles WHERE id = auth.uid())
        )
    );

CREATE POLICY "company_users_client_service_agreements" ON client_service_agreements
    FOR ALL TO authenticated
    USING (
        client_id IN (
            SELECT id FROM clients 
            WHERE company_id IN (SELECT company_id FROM user_profiles WHERE id = auth.uid())
        )
    );

CREATE POLICY "company_users_client_documents" ON client_documents
    FOR ALL TO authenticated
    USING (
        client_id IN (
            SELECT id FROM clients 
            WHERE company_id IN (SELECT company_id FROM user_profiles WHERE id = auth.uid())
        )
    );

CREATE POLICY "company_users_service_recurrence_config" ON service_recurrence_config
    FOR ALL TO authenticated
    USING (
        scheduled_service_id IN (
            SELECT id FROM scheduled_services 
            WHERE company_id IN (SELECT company_id FROM user_profiles WHERE id = auth.uid())
        )
    );

CREATE POLICY "company_users_service_executions" ON service_executions
    FOR ALL TO authenticated
    USING (
        scheduled_service_id IN (
            SELECT id FROM scheduled_services 
            WHERE company_id IN (SELECT company_id FROM user_profiles WHERE id = auth.uid())
        )
    );

CREATE POLICY "company_users_device_inspections" ON device_inspections
    FOR ALL TO authenticated
    USING (
        service_execution_id IN (
            SELECT se.id FROM service_executions se
            JOIN scheduled_services ss ON se.scheduled_service_id = ss.id
            WHERE ss.company_id IN (SELECT company_id FROM user_profiles WHERE id = auth.uid())
        )
    );

CREATE POLICY "company_users_service_product_usage" ON service_product_usage
    FOR ALL TO authenticated
    USING (
        service_execution_id IN (
            SELECT se.id FROM service_executions se
            JOIN scheduled_services ss ON se.scheduled_service_id = ss.id
            WHERE ss.company_id IN (SELECT company_id FROM user_profiles WHERE id = auth.uid())
        )
    );

-- Políticas especiales para técnicos
CREATE POLICY "technician_own_warehouse_stock" ON technician_warehouse_stock
    FOR ALL TO authenticated
    USING (
        warehouse_id IN (
            SELECT id FROM technician_warehouses 
            WHERE technician_id = auth.uid()
        )
        OR is_global_admin()
        OR EXISTS (
            SELECT 1 FROM user_profiles 
            WHERE id = auth.uid() AND role IN ('admin', 'manager')
        )
    );

CREATE POLICY "technician_assigned_services_view" ON scheduled_services
    FOR SELECT TO authenticated
    USING (
        technician_id = auth.uid() OR
        company_id IN (SELECT company_id FROM user_profiles WHERE id = auth.uid())
    );

-- =====================================================
-- VERIFICACIÓN FINAL
-- =====================================================

SELECT 'Sistema operativo creado exitosamente' AS status;

SELECT 
    'Tablas creadas: ' || COUNT(*) AS info
FROM information_schema.tables 
WHERE table_schema = 'public' 
AND table_name IN (
    'expense_categories', 'expenses', 'inventory_products',
    'technician_warehouses', 'technician_warehouse_stock',
    'warehouse_transfers', 'product_purchases', 'inventory_movements',
    'inventory_alerts', 'device_types', 'device_type_custom_fields',
    'clients', 'client_locations', 'client_location_devices',
    'client_location_contacts', 'client_service_agreements', 'client_documents',
    'service_types', 'scheduled_services', 'service_recurrence_config',
    'service_executions', 'device_inspections', 'service_product_usage'
);
