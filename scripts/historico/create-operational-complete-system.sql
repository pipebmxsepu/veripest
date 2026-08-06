-- =====================================================
-- VERIPEST - SISTEMA OPERATIVO COMPLETO
-- Portal Operativo para Empresas de Control de Plagas
-- =====================================================

-- =====================================================
-- PARTE 1: INVENTARIO Y CONTROL FINANCIERO
-- =====================================================

-- Categorías de egresos
CREATE TABLE IF NOT EXISTS expense_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    
    name VARCHAR(255) NOT NULL,
    description TEXT,
    affects_inventory BOOLEAN DEFAULT false,
    
    -- Contabilidad
    account_code VARCHAR(50), -- Código contable (si usan)
    
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    UNIQUE(company_id, name)
);

-- Egresos (Compras y gastos)
CREATE TABLE IF NOT EXISTS expenses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    category_id UUID NOT NULL REFERENCES expense_categories(id) ON DELETE RESTRICT,
    
    -- Información del egreso
    expense_date DATE NOT NULL,
    description TEXT NOT NULL,
    supplier_name VARCHAR(255),
    invoice_number VARCHAR(100),
    
    -- Monto
    amount DECIMAL(12,2) NOT NULL,
    tax_amount DECIMAL(12,2) DEFAULT 0,
    total_amount DECIMAL(12,2) GENERATED ALWAYS AS (amount + COALESCE(tax_amount, 0)) STORED,
    
    -- Documentos
    invoice_pdf_url TEXT,
    receipt_pdf_url TEXT,
    
    -- Método de pago
    payment_method VARCHAR(50) CHECK (payment_method IN ('cash', 'transfer', 'check', 'credit_card', 'debit_card')),
    payment_reference VARCHAR(255),
    
    -- Afecta inventario
    affects_inventory BOOLEAN DEFAULT false,
    inventory_processed BOOLEAN DEFAULT false,
    
    -- Auditoría
    created_by UUID REFERENCES user_profiles(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Notas
    notes TEXT
);

-- Productos en inventario
CREATE TABLE IF NOT EXISTS inventory_products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    
    -- Identificación
    name VARCHAR(255) NOT NULL,
    internal_code VARCHAR(100),
    brand VARCHAR(255),
    
    -- Registros legales (Chile)
    isp_registry VARCHAR(100), -- Registro ISP
    sag_registry VARCHAR(100), -- Registro SAG
    
    -- Información técnica
    active_ingredient TEXT,
    concentration VARCHAR(100),
    toxicity_level INTEGER CHECK (toxicity_level BETWEEN 1 AND 4), -- Banda toxicológica
    
    -- Unidades
    storage_unit VARCHAR(20) NOT NULL CHECK (storage_unit IN ('kg', 'lt', 'ml', 'gr', 'unit')),
    application_unit VARCHAR(20) NOT NULL CHECK (application_unit IN ('gr', 'ml', 'unit')),
    conversion_factor DECIMAL(10,4) DEFAULT 1, -- Factor de conversión storage -> application
    
    -- Stock y costos
    current_stock DECIMAL(12,3) DEFAULT 0,
    minimum_stock DECIMAL(12,3) DEFAULT 0,
    average_cost_per_unit DECIMAL(12,4) DEFAULT 0, -- Costo promedio ponderado
    
    -- Alertas
    low_stock_alert BOOLEAN DEFAULT false,
    requires_reorder BOOLEAN DEFAULT false,
    
    -- Estado
    is_active BOOLEAN DEFAULT true,
    
    -- Información adicional
    description TEXT,
    safety_instructions TEXT,
    storage_conditions TEXT,
    expiration_months INTEGER, -- Meses de vigencia típica
    
    -- Auditoría
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    UNIQUE(company_id, name)
);

-- Compras de productos (relación expense -> product)
CREATE TABLE IF NOT EXISTS product_purchases (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    expense_id UUID NOT NULL REFERENCES expenses(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES inventory_products(id) ON DELETE RESTRICT,
    
    -- Cantidades
    quantity_purchased DECIMAL(12,3) NOT NULL,
    unit_price DECIMAL(12,4) NOT NULL,
    total_cost DECIMAL(12,2) GENERATED ALWAYS AS (quantity_purchased * unit_price) STORED,
    
    -- Datos del lote (opcional)
    batch_number VARCHAR(100),
    expiration_date DATE,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Movimientos de inventario
CREATE TABLE IF NOT EXISTS inventory_movements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES inventory_products(id) ON DELETE RESTRICT,
    
    -- Tipo de movimiento
    movement_type VARCHAR(50) NOT NULL CHECK (movement_type IN (
        'purchase',           -- Compra
        'usage',             -- Uso en servicio
        'adjustment',        -- Ajuste manual
        'transfer',          -- Transferencia
        'waste',             -- Desperdicio
        'return'             -- Devolución
    )),
    
    -- Cantidades
    quantity DECIMAL(12,3) NOT NULL,
    unit_cost DECIMAL(12,4) DEFAULT 0,
    
    -- Referencias
    reference_type VARCHAR(50), -- 'expense', 'service_execution', 'adjustment'
    reference_id UUID,
    
    -- Stock después del movimiento
    stock_after DECIMAL(12,3) NOT NULL,
    
    -- Usuario
    performed_by UUID REFERENCES user_profiles(id),
    
    -- Notas
    notes TEXT,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Alertas de inventario
CREATE TABLE IF NOT EXISTS inventory_alerts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id UUID NOT NULL REFERENCES inventory_products(id) ON DELETE CASCADE,
    
    alert_type VARCHAR(50) NOT NULL CHECK (alert_type IN (
        'low_stock',
        'out_of_stock',
        'expiring_soon',
        'expired'
    )),
    
    alert_message TEXT NOT NULL,
    severity VARCHAR(20) NOT NULL CHECK (severity IN ('info', 'warning', 'critical')),
    
    is_resolved BOOLEAN DEFAULT false,
    resolved_at TIMESTAMP WITH TIME ZONE,
    resolved_by UUID REFERENCES user_profiles(id),
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =====================================================
-- PARTE 2: CATÁLOGO DE DISPOSITIVOS CONFIGURABLES
-- =====================================================

-- Tipos de dispositivos (configurables por empresa)
CREATE TABLE IF NOT EXISTS device_types (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID REFERENCES companies(id) ON DELETE CASCADE, -- NULL = global (para todas)
    
    -- Categoría del servicio
    service_category VARCHAR(50) NOT NULL CHECK (service_category IN (
        'desratizacion',
        'desinsectacion',
        'control_aves',
        'higienizado',
        'sanitizacion',
        'exclusion_plagas'
    )),
    
    -- Identificación
    name VARCHAR(255) NOT NULL,
    description TEXT,
    icon_name VARCHAR(100), -- Nombre del ícono Lucide
    
    -- Características
    requires_bait BOOLEAN DEFAULT false,
    requires_product_application BOOLEAN DEFAULT false,
    requires_inspection_only BOOLEAN DEFAULT false,
    
    -- Estado
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    UNIQUE(company_id, service_category, name)
);

-- Campos personalizados por tipo de dispositivo
CREATE TABLE IF NOT EXISTS device_type_custom_fields (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    device_type_id UUID NOT NULL REFERENCES device_types(id) ON DELETE CASCADE,
    
    -- Definición del campo
    field_name VARCHAR(100) NOT NULL,
    field_label VARCHAR(255) NOT NULL,
    field_type VARCHAR(50) NOT NULL CHECK (field_type IN (
        'text',
        'number',
        'select',
        'multiselect',
        'boolean',
        'date'
    )),
    
    -- Opciones (para select/multiselect)
    field_options TEXT[], -- Array de opciones
    
    -- Validaciones
    is_required BOOLEAN DEFAULT false,
    default_value TEXT,
    
    -- Orden de visualización
    display_order INTEGER DEFAULT 0,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =====================================================
-- PARTE 3: CLIENTES Y SEDES
-- =====================================================

-- Clientes de cada empresa
CREATE TABLE IF NOT EXISTS clients (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    
    -- Información básica
    client_name VARCHAR(255) NOT NULL,
    client_type VARCHAR(50) CHECK (client_type IN ('residential', 'commercial', 'industrial', 'public')),
    client_rut VARCHAR(20),
    legal_representative VARCHAR(255),
    
    -- Contacto principal
    contact_person VARCHAR(255),
    contact_email VARCHAR(255),
    contact_phone VARCHAR(50),
    contact_position VARCHAR(100),
    
    -- Dirección principal
    address TEXT,
    city VARCHAR(100),
    region VARCHAR(100),
    
    -- Información financiera
    monthly_contract_value DECIMAL(12,2) DEFAULT 0,
    payment_terms_days INTEGER DEFAULT 30,
    payment_method VARCHAR(50) CHECK (payment_method IN ('transfer', 'check', 'cash', 'invoice')),
    billing_email VARCHAR(255),
    
    -- Configuración de servicios
    requires_photos BOOLEAN DEFAULT false,
    requires_detailed_reports BOOLEAN DEFAULT false,
    is_public_entity BOOLEAN DEFAULT false,
    
    -- Estado
    is_active BOOLEAN DEFAULT true,
    
    -- Notas
    notes TEXT,
    special_instructions TEXT,
    
    -- Auditoría
    created_by UUID REFERENCES user_profiles(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Sedes/Ubicaciones de clientes
CREATE TABLE IF NOT EXISTS client_locations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
    
    -- Identificación de la sede
    location_name VARCHAR(255) NOT NULL,
    location_code VARCHAR(50), -- Código interno (opcional)
    
    -- Dirección
    address TEXT NOT NULL,
    city VARCHAR(100),
    region VARCHAR(100),
    
    -- Contacto en sede
    contact_person VARCHAR(255),
    contact_phone VARCHAR(50),
    contact_email VARCHAR(255),
    
    -- Características
    location_type VARCHAR(100), -- Oficina, Bodega, Planta, etc.
    square_meters DECIMAL(10,2),
    floors_count INTEGER,
    
    -- Coordenadas (opcional para mapas)
    latitude DECIMAL(10,8),
    longitude DECIMAL(11,8),
    
    -- Acceso
    access_instructions TEXT,
    access_schedule TEXT, -- Ej: "Lunes a Viernes 8:00 - 18:00"
    requires_appointment BOOLEAN DEFAULT false,
    
    -- Configuración
    special_instructions TEXT,
    
    -- Estado
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Dispositivos instalados en sedes
CREATE TABLE IF NOT EXISTS client_location_devices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    location_id UUID NOT NULL REFERENCES client_locations(id) ON DELETE CASCADE,
    device_type_id UUID NOT NULL REFERENCES device_types(id) ON DELETE RESTRICT,
    
    -- Identificación del dispositivo
    device_number VARCHAR(50) NOT NULL, -- C-01, T-15, TUV-A1
    device_name VARCHAR(255), -- Nombre descriptivo
    
    -- Ubicación detallada
    location_detail TEXT NOT NULL, -- "Cocina, esquina derecha bajo mesón"
    floor_level VARCHAR(50), -- Piso 1, Piso 2, Subterráneo
    zone VARCHAR(100), -- Zona A, Zona B, Área de producción
    
    -- Coordenadas dentro del plano (opcional)
    x_coordinate DECIMAL(10,2),
    y_coordinate DECIMAL(10,2),
    
    -- Fotos del dispositivo
    installation_photo_url TEXT,
    location_photo_url TEXT,
    
    -- Estado
    is_active BOOLEAN DEFAULT true,
    installation_date DATE,
    last_inspection_date DATE,
    
    -- Notas
    notes TEXT,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    UNIQUE(location_id, device_number)
);

-- Contactos adicionales por sede
CREATE TABLE IF NOT EXISTS client_location_contacts (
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

-- Acuerdos comerciales por cliente
CREATE TABLE IF NOT EXISTS client_service_agreements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
    
    agreement_name VARCHAR(255) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE,
    
    -- Servicios incluidos
    services_included TEXT[], -- Array de tipos de servicio
    frequency_description TEXT,
    
    -- Valor
    monthly_value DECIMAL(12,2) NOT NULL,
    
    -- Documentos
    contract_pdf_url TEXT,
    
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Documentos del cliente
CREATE TABLE IF NOT EXISTS client_documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
    
    document_name VARCHAR(255) NOT NULL,
    document_type VARCHAR(100), -- Contrato, Acuerdo, Certificado
    document_url TEXT NOT NULL,
    
    uploaded_by UUID REFERENCES user_profiles(id),
    uploaded_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =====================================================
-- PARTE 4: SERVICIOS Y CALENDARIO
-- =====================================================

-- Tipos de servicio por empresa
CREATE TABLE IF NOT EXISTS service_types (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    
    name VARCHAR(255) NOT NULL,
    category VARCHAR(50) NOT NULL CHECK (category IN (
        'desratizacion',
        'desinsectacion',
        'control_aves',
        'higienizado',
        'sanitizacion',
        'exclusion_plagas'
    )),
    
    description TEXT,
    estimated_duration_minutes INTEGER DEFAULT 120,
    requires_certification BOOLEAN DEFAULT false,
    
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    UNIQUE(company_id, name)
);

-- Servicios programados
CREATE TABLE IF NOT EXISTS scheduled_services (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    client_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
    location_id UUID NOT NULL REFERENCES client_locations(id) ON DELETE CASCADE,
    service_type_id UUID NOT NULL REFERENCES service_types(id) ON DELETE RESTRICT,
    technician_id UUID REFERENCES user_profiles(id) ON DELETE SET NULL,
    
    -- Programación
    scheduled_date DATE NOT NULL,
    scheduled_time TIME,
    estimated_duration_minutes INTEGER DEFAULT 120,
    
    -- Estado
    status VARCHAR(50) NOT NULL DEFAULT 'scheduled' CHECK (status IN (
        'scheduled',
        'confirmed',
        'in_progress',
        'completed',
        'cancelled',
        'rescheduled'
    )),
    
    -- Recurrencia (SI ES RECURRENTE)
    is_recurring BOOLEAN DEFAULT false,
    parent_service_id UUID REFERENCES scheduled_services(id) ON DELETE SET NULL,
    
    -- Información financiera
    service_price DECIMAL(12,2) DEFAULT 0,
    additional_costs DECIMAL(12,2) DEFAULT 0,
    
    -- Instrucciones
    special_instructions TEXT,
    admin_notes TEXT,
    
    -- Auditoría
    created_by UUID REFERENCES user_profiles(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Configuración de recurrencia
CREATE TABLE IF NOT EXISTS service_recurrence_config (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    scheduled_service_id UUID NOT NULL REFERENCES scheduled_services(id) ON DELETE CASCADE,
    
    -- Tipo de recurrencia
    recurrence_type VARCHAR(50) NOT NULL CHECK (recurrence_type IN (
        'weekly',
        'biweekly',
        'monthly',
        'quarterly',
        'yearly'
    )),
    
    -- Para recurrencia mensual específica
    week_of_month INTEGER CHECK (week_of_month BETWEEN 1 AND 4), -- Primera, Segunda, Tercera, Cuarta
    day_of_week INTEGER CHECK (day_of_week BETWEEN 0 AND 6), -- 0=Domingo, 1=Lunes, etc.
    
    -- Intervalo
    interval_value INTEGER DEFAULT 1, -- Cada X períodos
    
    -- Fin
    end_type VARCHAR(50) CHECK (end_type IN ('never', 'after_occurrences', 'on_date')),
    end_date DATE,
    max_occurrences INTEGER,
    current_occurrence INTEGER DEFAULT 0,
    
    -- Siguiente ejecución
    next_occurrence_date DATE,
    
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =====================================================
-- PARTE 5: EJECUCIÓN DE SERVICIOS
-- =====================================================

-- Ejecuciones de servicios (trabajo del técnico)
CREATE TABLE IF NOT EXISTS service_executions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    scheduled_service_id UUID NOT NULL REFERENCES scheduled_services(id) ON DELETE CASCADE,
    technician_id UUID NOT NULL REFERENCES user_profiles(id) ON DELETE RESTRICT,
    
    -- Tiempos
    started_at TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE,
    actual_duration_minutes INTEGER,
    
    -- Ubicación (GPS)
    start_latitude DECIMAL(10,8),
    start_longitude DECIMAL(11,8),
    end_latitude DECIMAL(10,8),
    end_longitude DECIMAL(11,8),
    
    -- Trabajo realizado
    work_description TEXT,
    areas_treated TEXT[], -- Array de áreas: ["Cocina", "Baño", "Oficina"]
    techniques_used TEXT[], -- Array de técnicas aplicadas
    
    -- Observaciones
    observations TEXT,
    recommendations TEXT,
    
    -- Fotos generales
    before_photos TEXT[],
    during_photos TEXT[],
    after_photos TEXT[],
    
    -- Firma del cliente
    client_signature_url TEXT,
    client_name_signed VARCHAR(255),
    client_position VARCHAR(255),
    client_rut VARCHAR(20),
    
    -- Satisfacción
    client_satisfaction_rating INTEGER CHECK (client_satisfaction_rating BETWEEN 1 AND 5),
    client_feedback TEXT,
    
    -- Estado del servicio
    execution_status VARCHAR(50) DEFAULT 'draft' CHECK (execution_status IN (
        'draft',
        'in_progress',
        'completed',
        'pending_validation',
        'validated',
        'rejected'
    )),
    
    -- Validación administrativa
    validated_by UUID REFERENCES user_profiles(id),
    validated_at TIMESTAMP WITH TIME ZONE,
    validation_notes TEXT,
    
    -- Certificado
    certificate_generated BOOLEAN DEFAULT false,
    certificate_url TEXT,
    certificate_sent_at TIMESTAMP WITH TIME ZONE,
    
    -- Información financiera
    total_product_cost DECIMAL(12,2) DEFAULT 0, -- Calculado de products_used
    payment_status VARCHAR(50) DEFAULT 'pending' CHECK (payment_status IN (
        'pending',
        'paid',
        'overdue'
    )),
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Inspecciones de dispositivos por ejecución
CREATE TABLE IF NOT EXISTS device_inspections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_execution_id UUID NOT NULL REFERENCES service_executions(id) ON DELETE CASCADE,
    device_id UUID NOT NULL REFERENCES client_location_devices(id) ON DELETE RESTRICT,
    
    inspection_date TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Estado general
    status VARCHAR(50) NOT NULL CHECK (status IN (
        'ok',
        'needs_attention',
        'needs_replacement',
        'removed',
        'relocated'
    )),
    
    -- Datos personalizados (según device_type_custom_fields)
    custom_data JSONB, -- Almacena los valores de los campos personalizados
    
    -- Acciones realizadas
    actions_taken TEXT[], -- Array: ["Reposición de cebo", "Limpieza"]
    
    -- Evidencia fotográfica
    photo_before TEXT,
    photo_after TEXT,
    
    -- Observaciones específicas
    observations TEXT,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Productos utilizados en el servicio
CREATE TABLE IF NOT EXISTS service_product_usage (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_execution_id UUID NOT NULL REFERENCES service_executions(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES inventory_products(id) ON DELETE RESTRICT,
    
    -- Cantidad usada
    quantity_used DECIMAL(12,3) NOT NULL,
    quantity_unit VARCHAR(20) NOT NULL, -- gr, ml, unit
    
    -- Conversión a unidad de almacenamiento (auto-calculada)
    quantity_in_storage_unit DECIMAL(12,3),
    
    -- Costo (tomado del inventario)
    unit_cost DECIMAL(12,4),
    total_cost DECIMAL(12,2),
    
    -- Aplicación
    application_method VARCHAR(255), -- Aspersión, Gel, Cebo
    target_pest VARCHAR(255), -- Cucarachas, Roedores
    dilution_rate VARCHAR(100), -- 1:100 (si aplica)
    application_area TEXT, -- Dónde se aplicó
    
    applied_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =====================================================
-- ÍNDICES PARA OPTIMIZACIÓN
-- =====================================================

-- Inventario
CREATE INDEX idx_expenses_company_date ON expenses(company_id, expense_date DESC);
CREATE INDEX idx_expenses_category ON expenses(category_id);
CREATE INDEX idx_inventory_products_company ON inventory_products(company_id);
CREATE INDEX idx_inventory_products_low_stock ON inventory_products(company_id) WHERE low_stock_alert = true;
CREATE INDEX idx_inventory_movements_product ON inventory_movements(product_id, created_at DESC);

-- Clientes
CREATE INDEX idx_clients_company ON clients(company_id);
CREATE INDEX idx_clients_active ON clients(company_id, is_active);
CREATE INDEX idx_client_locations_client ON client_locations(client_id);
CREATE INDEX idx_client_location_devices_location ON client_location_devices(location_id);

-- Servicios
CREATE INDEX idx_scheduled_services_company_date ON scheduled_services(company_id, scheduled_date);
CREATE INDEX idx_scheduled_services_technician ON scheduled_services(technician_id, scheduled_date);
CREATE INDEX idx_scheduled_services_status ON scheduled_services(status);
CREATE INDEX idx_service_executions_service ON service_executions(scheduled_service_id);
CREATE INDEX idx_service_executions_technician ON service_executions(technician_id);
CREATE INDEX idx_device_inspections_execution ON device_inspections(service_execution_id);
CREATE INDEX idx_service_product_usage_execution ON service_product_usage(service_execution_id);

-- =====================================================
-- TRIGGERS Y FUNCIONES
-- =====================================================

-- Actualizar updated_at automáticamente
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Aplicar trigger a todas las tablas relevantes
DO $$
DECLARE
    t text;
BEGIN
    FOR t IN 
        SELECT table_name 
        FROM information_schema.columns 
        WHERE column_name = 'updated_at' 
        AND table_schema = 'public'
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

-- Función para actualizar stock de inventario
CREATE OR REPLACE FUNCTION update_inventory_stock()
RETURNS TRIGGER AS $$
BEGIN
    -- Actualizar stock del producto
    IF NEW.movement_type = 'purchase' THEN
        UPDATE inventory_products 
        SET current_stock = current_stock + NEW.quantity
        WHERE id = NEW.product_id;
        
    ELSIF NEW.movement_type = 'usage' THEN
        UPDATE inventory_products 
        SET current_stock = current_stock - NEW.quantity
        WHERE id = NEW.product_id;
        
    ELSIF NEW.movement_type = 'adjustment' THEN
        UPDATE inventory_products 
        SET current_stock = NEW.stock_after
        WHERE id = NEW.product_id;
    END IF;
    
    -- Verificar si está bajo el stock mínimo
    UPDATE inventory_products 
    SET low_stock_alert = (current_stock <= minimum_stock)
    WHERE id = NEW.product_id;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_inventory_stock ON inventory_movements;
CREATE TRIGGER trigger_update_inventory_stock
    AFTER INSERT ON inventory_movements
    FOR EACH ROW
    EXECUTE FUNCTION update_inventory_stock();

-- Función para crear alerta de stock bajo
CREATE OR REPLACE FUNCTION create_low_stock_alert()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.low_stock_alert = true AND OLD.low_stock_alert = false THEN
        INSERT INTO inventory_alerts (
            product_id,
            alert_type,
            alert_message,
            severity
        ) VALUES (
            NEW.id,
            CASE 
                WHEN NEW.current_stock <= 0 THEN 'out_of_stock'
                ELSE 'low_stock'
            END,
            'El producto ' || NEW.name || ' tiene stock bajo (' || NEW.current_stock || ' ' || NEW.storage_unit || ')',
            CASE 
                WHEN NEW.current_stock <= 0 THEN 'critical'
                ELSE 'warning'
            END
        );
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_create_low_stock_alert ON inventory_products;
CREATE TRIGGER trigger_create_low_stock_alert
    AFTER UPDATE ON inventory_products
    FOR EACH ROW
    EXECUTE FUNCTION create_low_stock_alert();

-- Función para actualizar costo promedio ponderado
CREATE OR REPLACE FUNCTION update_average_cost()
RETURNS TRIGGER AS $$
DECLARE
    current_stock DECIMAL(12,3);
    current_total_value DECIMAL(12,2);
    new_total_value DECIMAL(12,2);
    new_stock DECIMAL(12,3);
BEGIN
    -- Solo actualizar en compras
    IF NEW.movement_type = 'purchase' THEN
        SELECT 
            ip.current_stock,
            ip.current_stock * ip.average_cost_per_unit
        INTO current_stock, current_total_value
        FROM inventory_products ip
        WHERE ip.id = NEW.product_id;
        
        new_total_value := current_total_value + (NEW.quantity * NEW.unit_cost);
        new_stock := current_stock + NEW.quantity;
        
        UPDATE inventory_products
        SET average_cost_per_unit = new_total_value / NULLIF(new_stock, 0)
        WHERE id = NEW.product_id;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_average_cost ON inventory_movements;
CREATE TRIGGER trigger_update_average_cost
    AFTER INSERT ON inventory_movements
    FOR EACH ROW
    EXECUTE FUNCTION update_average_cost();

-- =====================================================
-- ROW LEVEL SECURITY (RLS)
-- =====================================================

-- Habilitar RLS en todas las tablas
DO $$
DECLARE
    t text;
BEGIN
    FOR t IN 
        SELECT tablename 
        FROM pg_tables 
        WHERE schemaname = 'public' 
        AND tablename IN (
            'expense_categories', 'expenses', 'inventory_products', 
            'product_purchases', 'inventory_movements', 'inventory_alerts',
            'device_types', 'device_type_custom_fields',
            'clients', 'client_locations', 'client_location_devices',
            'client_location_contacts', 'client_service_agreements', 'client_documents',
            'service_types', 'scheduled_services', 'service_recurrence_config',
            'service_executions', 'device_inspections', 'service_product_usage'
        )
    LOOP
        EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY;', t);
    END LOOP;
END $$;

-- Política para global_admin (acceso total)
DO $$
DECLARE
    t text;
BEGIN
    FOR t IN 
        SELECT tablename 
        FROM pg_tables 
        WHERE schemaname = 'public' 
        AND tablename IN (
            'expense_categories', 'expenses', 'inventory_products', 
            'product_purchases', 'inventory_movements', 'inventory_alerts',
            'device_types', 'device_type_custom_fields',
            'clients', 'client_locations', 'client_location_devices',
            'client_location_contacts', 'client_service_agreements', 'client_documents',
            'service_types', 'scheduled_services', 'service_recurrence_config',
            'service_executions', 'device_inspections', 'service_product_usage'
        )
    LOOP
        EXECUTE format('
            CREATE POLICY "global_admin_all_%I" ON %I
                FOR ALL TO authenticated
                USING (
                    EXISTS (
                        SELECT 1 FROM user_profiles 
                        WHERE id = auth.uid() AND role = ''global_admin''
                    )
                )
        ', t, t);
    END LOOP;
END $$;

-- Política para company users (solo su empresa)
DO $$
DECLARE
    t text;
BEGIN
    FOR t IN 
        SELECT tablename 
        FROM pg_tables 
        WHERE schemaname = 'public' 
        AND tablename IN (
            'expense_categories', 'expenses', 'inventory_products', 
            'product_purchases', 'inventory_movements', 'inventory_alerts',
            'clients', 'client_locations', 'client_location_devices',
            'client_location_contacts', 'client_service_agreements', 'client_documents',
            'service_types', 'scheduled_services', 'service_recurrence_config',
            'service_executions', 'device_inspections', 'service_product_usage'
        )
    LOOP
        EXECUTE format('
            CREATE POLICY "company_users_%I" ON %I
                FOR ALL TO authenticated
                USING (
                    company_id IN (
                        SELECT company_id FROM user_profiles 
                        WHERE id = auth.uid() 
                        AND role IN (''admin'', ''manager'', ''technician'')
                    )
                )
        ', t, t);
    END LOOP;
END $$;

-- Políticas especiales para tablas sin company_id directo

-- device_types (puede ser global o por empresa)
CREATE POLICY "company_users_device_types" ON device_types
    FOR ALL TO authenticated
    USING (
        company_id IS NULL OR
        company_id IN (
            SELECT company_id FROM user_profiles 
            WHERE id = auth.uid()
        )
    );

-- device_type_custom_fields (heredado de device_types)
CREATE POLICY "company_users_device_type_custom_fields" ON device_type_custom_fields
    FOR ALL TO authenticated
    USING (
        device_type_id IN (
            SELECT id FROM device_types dt
            WHERE dt.company_id IS NULL OR 
            dt.company_id IN (
                SELECT company_id FROM user_profiles 
                WHERE id = auth.uid()
            )
        )
    );

-- Técnicos pueden ver servicios asignados a ellos
CREATE POLICY "technician_assigned_services" ON scheduled_services
    FOR SELECT TO authenticated
    USING (
        technician_id = auth.uid() OR
        company_id IN (
            SELECT company_id FROM user_profiles 
            WHERE id = auth.uid()
        )
    );

-- Técnicos pueden crear y editar sus ejecuciones
CREATE POLICY "technician_own_executions" ON service_executions
    FOR ALL TO authenticated
    USING (
        technician_id = auth.uid() OR
        EXISTS (
            SELECT 1 FROM user_profiles 
            WHERE id = auth.uid() AND role IN ('admin', 'manager', 'global_admin')
        )
    );

-- =====================================================
-- COMENTARIOS EN TABLAS
-- =====================================================

COMMENT ON TABLE expense_categories IS 'Categorías de egresos configurables por empresa';
COMMENT ON TABLE expenses IS 'Registro de todos los gastos de la empresa';
COMMENT ON TABLE inventory_products IS 'Productos en inventario con control de stock';
COMMENT ON TABLE product_purchases IS 'Compras de productos relacionadas con egresos';
COMMENT ON TABLE inventory_movements IS 'Historial de movimientos de inventario';
COMMENT ON TABLE inventory_alerts IS 'Alertas de stock bajo, productos vencidos, etc.';

COMMENT ON TABLE device_types IS 'Tipos de dispositivos configurables (global o por empresa)';
COMMENT ON TABLE device_type_custom_fields IS 'Campos personalizados para cada tipo de dispositivo';

COMMENT ON TABLE clients IS 'Clientes de cada empresa de control de plagas';
COMMENT ON TABLE client_locations IS 'Sedes/ubicaciones de cada cliente';
COMMENT ON TABLE client_location_devices IS 'Dispositivos instalados en cada sede';
COMMENT ON TABLE client_location_contacts IS 'Contactos adicionales por sede';
COMMENT ON TABLE client_service_agreements IS 'Acuerdos comerciales con clientes';
COMMENT ON TABLE client_documents IS 'Documentos relacionados con clientes';

COMMENT ON TABLE service_types IS 'Tipos de servicio que ofrece cada empresa';
COMMENT ON TABLE scheduled_services IS 'Servicios programados en el calendario';
COMMENT ON TABLE service_recurrence_config IS 'Configuración de recurrencia para servicios';
COMMENT ON TABLE service_executions IS 'Ejecución real de servicios por técnicos';
COMMENT ON TABLE device_inspections IS 'Inspecciones detalladas de dispositivos';
COMMENT ON TABLE service_product_usage IS 'Productos utilizados en cada servicio';
