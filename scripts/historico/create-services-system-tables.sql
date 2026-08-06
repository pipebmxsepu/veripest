-- =====================================================
-- SISTEMA DE SERVICIOS - CORE FINANCIERO
-- =====================================================

-- Tipos de servicios (catálogo)
CREATE TABLE IF NOT EXISTS service_types (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    category VARCHAR(50) NOT NULL CHECK (category IN ('fumigacion', 'desratizacion', 'control_aves', 'desinsectacion', 'sanitizacion')),
    base_price DECIMAL(10,2) NOT NULL DEFAULT 0,
    estimated_duration_minutes INTEGER NOT NULL DEFAULT 60,
    requires_certification BOOLEAN DEFAULT false,
    chemical_products_required BOOLEAN DEFAULT true,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Clientes por empresa
CREATE TABLE IF NOT EXISTS company_clients (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
    client_name VARCHAR(255) NOT NULL,
    client_rut VARCHAR(20),
    contact_person VARCHAR(255),
    contact_email VARCHAR(255),
    contact_phone VARCHAR(50),
    address TEXT NOT NULL,
    city VARCHAR(100),
    region VARCHAR(100),
    -- FINANCIERO
    monthly_contract_value DECIMAL(10,2) NOT NULL DEFAULT 0,
    payment_terms INTEGER NOT NULL DEFAULT 30, -- días
    payment_method VARCHAR(20) NOT NULL DEFAULT 'transfer' CHECK (payment_method IN ('transfer', 'check', 'cash', 'invoice')),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Sedes de clientes
CREATE TABLE IF NOT EXISTS client_locations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_id UUID REFERENCES company_clients(id) ON DELETE CASCADE,
    location_name VARCHAR(255) NOT NULL,
    address TEXT NOT NULL,
    contact_person VARCHAR(255),
    contact_phone VARCHAR(50),
    location_type VARCHAR(100),
    square_meters DECIMAL(8,2),
    special_instructions TEXT,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Servicios programados
CREATE TABLE IF NOT EXISTS scheduled_services (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
    client_id UUID REFERENCES company_clients(id) ON DELETE CASCADE,
    location_id UUID REFERENCES client_locations(id) ON DELETE CASCADE,
    technician_id UUID REFERENCES profiles(id) ON DELETE RESTRICT,
    service_type_id UUID REFERENCES service_types(id) ON DELETE RESTRICT,
    
    -- Programación
    scheduled_date DATE NOT NULL,
    scheduled_time TIME,
    estimated_duration_minutes INTEGER NOT NULL DEFAULT 60,
    
    -- Recurrencia
    is_recurring BOOLEAN DEFAULT false,
    recurrence_type VARCHAR(20) CHECK (recurrence_type IN ('weekly', 'monthly', 'quarterly', 'yearly')),
    recurrence_interval INTEGER DEFAULT 1,
    recurrence_day_of_week INTEGER CHECK (recurrence_day_of_week BETWEEN 0 AND 6),
    recurrence_week_of_month INTEGER CHECK (recurrence_week_of_month BETWEEN 1 AND 4),
    recurrence_end_date DATE,
    
    -- Financiero
    service_price DECIMAL(10,2) NOT NULL DEFAULT 0,
    additional_costs DECIMAL(10,2) DEFAULT 0,
    total_service_cost DECIMAL(10,2) GENERATED ALWAYS AS (service_price + COALESCE(additional_costs, 0)) STORED,
    
    -- Estado
    status VARCHAR(20) NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'in_progress', 'completed', 'cancelled')),
    special_instructions TEXT,
    admin_notes TEXT,
    
    -- Auditoría
    created_by UUID REFERENCES profiles(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Ejecuciones de servicios
CREATE TABLE IF NOT EXISTS service_executions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    scheduled_service_id UUID REFERENCES scheduled_services(id) ON DELETE CASCADE,
    
    -- Tiempos
    started_at TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE,
    actual_duration_minutes INTEGER,
    
    -- Trabajo
    work_description TEXT,
    areas_treated TEXT[],
    techniques_used TEXT[],
    observations TEXT,
    recommendations TEXT,
    
    -- Firma cliente
    client_signature_url TEXT,
    client_name_signed VARCHAR(255),
    client_position VARCHAR(255),
    client_satisfaction_rating INTEGER CHECK (client_satisfaction_rating BETWEEN 1 AND 5),
    
    -- Fotos
    before_photos TEXT[],
    during_photos TEXT[],
    after_photos TEXT[],
    
    -- Financiero
    payment_status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'paid', 'overdue')),
    payment_date DATE,
    payment_method VARCHAR(20) CHECK (payment_method IN ('transfer', 'check', 'cash', 'invoice')),
    payment_reference VARCHAR(255),
    payment_proof_url TEXT,
    
    -- Certificación
    certificate_generated BOOLEAN DEFAULT false,
    certificate_url TEXT,
    certificate_sent_at TIMESTAMP WITH TIME ZONE,
    
    -- Auditoría
    executed_by UUID REFERENCES profiles(id) NOT NULL,
    verified_by UUID REFERENCES profiles(id),
    verified_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Unidades tratadas
CREATE TABLE IF NOT EXISTS service_units (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_execution_id UUID REFERENCES service_executions(id) ON DELETE CASCADE,
    unit_type VARCHAR(100) NOT NULL,
    unit_name VARCHAR(255) NOT NULL,
    square_meters DECIMAL(8,2),
    treatment_applied TEXT,
    severity_level INTEGER CHECK (severity_level BETWEEN 1 AND 5),
    products_used TEXT[],
    observations TEXT,
    before_photo_url TEXT,
    after_photo_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Aplicación de productos
CREATE TABLE IF NOT EXISTS service_product_applications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_execution_id UUID REFERENCES service_executions(id) ON DELETE CASCADE,
    product_id UUID, -- Referencia a tabla de productos (por crear)
    product_name VARCHAR(255) NOT NULL,
    quantity_used DECIMAL(8,2) NOT NULL,
    unit_cost DECIMAL(10,2) NOT NULL DEFAULT 0,
    total_cost DECIMAL(10,2) GENERATED ALWAYS AS (quantity_used * unit_cost) STORED,
    application_method VARCHAR(255),
    target_pest VARCHAR(255),
    applied_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Índices para optimización
CREATE INDEX IF NOT EXISTS idx_scheduled_services_company_date ON scheduled_services(company_id, scheduled_date);
CREATE INDEX IF NOT EXISTS idx_scheduled_services_technician ON scheduled_services(technician_id);
CREATE INDEX IF NOT EXISTS idx_scheduled_services_status ON scheduled_services(status);
CREATE INDEX IF NOT EXISTS idx_service_executions_payment_status ON service_executions(payment_status);
CREATE INDEX IF NOT EXISTS idx_service_executions_completed ON service_executions(completed_at);
CREATE INDEX IF NOT EXISTS idx_company_clients_company ON company_clients(company_id);

-- Triggers para updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_service_types_updated_at BEFORE UPDATE ON service_types FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_company_clients_updated_at BEFORE UPDATE ON company_clients FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_scheduled_services_updated_at BEFORE UPDATE ON scheduled_services FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_service_executions_updated_at BEFORE UPDATE ON service_executions FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- RLS Policies
ALTER TABLE service_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE company_clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE client_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE scheduled_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_executions ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_units ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_product_applications ENABLE ROW LEVEL SECURITY;

-- Políticas para global_admin (acceso total)
CREATE POLICY "Global admin can manage all service_types" ON service_types FOR ALL TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'global_admin')
);

CREATE POLICY "Global admin can manage all company_clients" ON company_clients FOR ALL TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'global_admin')
);

CREATE POLICY "Global admin can manage all client_locations" ON client_locations FOR ALL TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'global_admin')
);

CREATE POLICY "Global admin can manage all scheduled_services" ON scheduled_services FOR ALL TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'global_admin')
);

CREATE POLICY "Global admin can manage all service_executions" ON service_executions FOR ALL TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'global_admin')
);

CREATE POLICY "Global admin can manage all service_units" ON service_units FOR ALL TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'global_admin')
);

CREATE POLICY "Global admin can manage all service_product_applications" ON service_product_applications FOR ALL TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'global_admin')
);

-- Políticas para company_admin (solo su empresa)
CREATE POLICY "Company admin can manage their service_types" ON service_types FOR ALL TO authenticated USING (
    company_id IN (SELECT company_id FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'company_admin')
);

CREATE POLICY "Company admin can manage their company_clients" ON company_clients FOR ALL TO authenticated USING (
    company_id IN (SELECT company_id FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'company_admin')
);

CREATE POLICY "Company admin can manage their scheduled_services" ON scheduled_services FOR ALL TO authenticated USING (
    company_id IN (SELECT company_id FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'company_admin')
);

-- Políticas para technician (solo sus servicios asignados)
CREATE POLICY "Technician can view their scheduled_services" ON scheduled_services FOR SELECT TO authenticated USING (
    technician_id = auth.uid() OR 
    EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('global_admin', 'company_admin'))
);

CREATE POLICY "Technician can manage their service_executions" ON service_executions FOR ALL TO authenticated USING (
    executed_by = auth.uid() OR
    EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('global_admin', 'company_admin'))
);

COMMENT ON TABLE service_types IS 'Catálogo de tipos de servicios por empresa';
COMMENT ON TABLE company_clients IS 'Clientes de cada empresa con información financiera';
COMMENT ON TABLE client_locations IS 'Sedes/ubicaciones de los clientes';
COMMENT ON TABLE scheduled_services IS 'Servicios programados - core del sistema financiero';
COMMENT ON TABLE service_executions IS 'Ejecución real de los servicios por técnicos';
COMMENT ON TABLE service_units IS 'Unidades específicas tratadas en cada servicio';
COMMENT ON TABLE service_product_applications IS 'Productos aplicados en cada servicio';
