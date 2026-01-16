-- =====================================================
-- TABLAS DE CONFIGURACIÓN DEL SISTEMA
-- Datos que antes estaban hardcodeados
-- =====================================================

-- 1. FRECUENCIAS DE SERVICIO
CREATE TABLE IF NOT EXISTS service_frequencies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  code VARCHAR(50) NOT NULL,
  months_interval INTEGER NOT NULL DEFAULT 1,
  description TEXT,
  is_active BOOLEAN DEFAULT true,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(company_id, code)
);

-- Datos iniciales de frecuencias
INSERT INTO service_frequencies (company_id, name, code, months_interval, description, sort_order) VALUES
(NULL, 'Una vez', 'once', 0, 'Servicio único sin recurrencia', 1),
(NULL, 'Mensual', 'monthly', 1, 'Se repite cada mes', 2),
(NULL, 'Bimensual', 'bimonthly', 2, 'Se repite cada 2 meses', 3),
(NULL, 'Trimestral', 'quarterly', 3, 'Se repite cada 3 meses', 4),
(NULL, 'Cuatrimestral', 'fourmonthly', 4, 'Se repite cada 4 meses', 5),
(NULL, 'Semestral', 'semiannual', 6, 'Se repite cada 6 meses', 6),
(NULL, 'Anual', 'annual', 12, 'Se repite cada año', 7);

-- 2. ESTADOS DE SERVICIO
CREATE TABLE IF NOT EXISTS service_statuses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  code VARCHAR(50) NOT NULL,
  color VARCHAR(20) DEFAULT '#6B7280',
  icon VARCHAR(50),
  description TEXT,
  is_final BOOLEAN DEFAULT false,
  allows_edit BOOLEAN DEFAULT true,
  sort_order INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(company_id, code)
);

-- Datos iniciales de estados
INSERT INTO service_statuses (company_id, name, code, color, icon, description, is_final, allows_edit, sort_order) VALUES
(NULL, 'Programado', 'scheduled', '#3B82F6', 'Calendar', 'Servicio agendado pendiente de ejecución', false, true, 1),
(NULL, 'En Progreso', 'in_progress', '#F59E0B', 'Play', 'Técnico ejecutando el servicio', false, false, 2),
(NULL, 'Pausado', 'paused', '#8B5CF6', 'Pause', 'Servicio pausado temporalmente', false, true, 3),
(NULL, 'Por Validar', 'pending_validation', '#F97316', 'ClipboardCheck', 'Pendiente de validación por supervisor', false, false, 4),
(NULL, 'Completado', 'completed', '#10B981', 'CheckCircle', 'Servicio finalizado exitosamente', true, false, 5),
(NULL, 'Cancelado', 'cancelled', '#EF4444', 'XCircle', 'Servicio cancelado', true, false, 6),
(NULL, 'Reprogramado', 'rescheduled', '#6366F1', 'RefreshCw', 'Servicio movido a otra fecha', false, true, 7);

-- 3. ESTADOS DE CLIENTE
CREATE TABLE IF NOT EXISTS client_statuses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  code VARCHAR(50) NOT NULL,
  color VARCHAR(20) DEFAULT '#6B7280',
  description TEXT,
  sort_order INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(company_id, code)
);

-- Datos iniciales de estados de cliente
INSERT INTO client_statuses (company_id, name, code, color, description, sort_order) VALUES
(NULL, 'Activo', 'active', '#10B981', 'Cliente con contrato vigente', 1),
(NULL, 'Inactivo', 'inactive', '#6B7280', 'Cliente sin actividad reciente', 2),
(NULL, 'Prospecto', 'prospect', '#3B82F6', 'Cliente potencial en negociación', 3),
(NULL, 'Suspendido', 'suspended', '#F59E0B', 'Cliente con servicios suspendidos', 4),
(NULL, 'Cancelado', 'cancelled', '#EF4444', 'Cliente que terminó relación comercial', 5);

-- 4. UNIDADES DE MEDIDA
CREATE TABLE IF NOT EXISTS units_of_measure (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  code VARCHAR(20) NOT NULL,
  symbol VARCHAR(10),
  type VARCHAR(50), -- 'volume', 'weight', 'length', 'unit', 'area'
  conversion_factor DECIMAL(10,4) DEFAULT 1,
  base_unit_id UUID REFERENCES units_of_measure(id),
  is_active BOOLEAN DEFAULT true,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(company_id, code)
);

-- Datos iniciales de unidades
INSERT INTO units_of_measure (company_id, name, code, symbol, type, sort_order) VALUES
(NULL, 'Unidad', 'unit', 'u', 'unit', 1),
(NULL, 'Kilogramo', 'kg', 'kg', 'weight', 2),
(NULL, 'Gramo', 'g', 'g', 'weight', 3),
(NULL, 'Litro', 'l', 'L', 'volume', 4),
(NULL, 'Mililitro', 'ml', 'ml', 'volume', 5),
(NULL, 'Metro', 'm', 'm', 'length', 6),
(NULL, 'Centímetro', 'cm', 'cm', 'length', 7),
(NULL, 'Metro cuadrado', 'm2', 'm²', 'area', 8),
(NULL, 'Caja', 'box', 'caja', 'unit', 9),
(NULL, 'Bolsa', 'bag', 'bolsa', 'unit', 10);

-- 5. MÉTODOS DE PAGO
CREATE TABLE IF NOT EXISTS payment_methods (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  code VARCHAR(50) NOT NULL,
  icon VARCHAR(50),
  requires_reference BOOLEAN DEFAULT false,
  is_active BOOLEAN DEFAULT true,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(company_id, code)
);

-- Datos iniciales de métodos de pago
INSERT INTO payment_methods (company_id, name, code, icon, requires_reference, sort_order) VALUES
(NULL, 'Efectivo', 'cash', 'Banknote', false, 1),
(NULL, 'Transferencia Bancaria', 'transfer', 'Building', true, 2),
(NULL, 'Tarjeta de Crédito', 'credit_card', 'CreditCard', true, 3),
(NULL, 'Tarjeta de Débito', 'debit_card', 'CreditCard', true, 4),
(NULL, 'Cheque', 'check', 'FileText', true, 5),
(NULL, 'Crédito (30 días)', 'credit_30', 'Clock', false, 6),
(NULL, 'Crédito (60 días)', 'credit_60', 'Clock', false, 7);

-- 6. CONDICIONES DE PLAGAS (para inspecciones)
CREATE TABLE IF NOT EXISTS pest_conditions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  code VARCHAR(50) NOT NULL,
  severity INTEGER DEFAULT 1, -- 1=bajo, 2=medio, 3=alto, 4=crítico
  color VARCHAR(20) DEFAULT '#6B7280',
  description TEXT,
  requires_action BOOLEAN DEFAULT false,
  is_active BOOLEAN DEFAULT true,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(company_id, code)
);

-- Datos iniciales de condiciones
INSERT INTO pest_conditions (company_id, name, code, severity, color, description, requires_action, sort_order) VALUES
(NULL, 'Sin Actividad', 'no_activity', 1, '#10B981', 'No se detecta presencia de plagas', false, 1),
(NULL, 'Actividad Baja', 'low_activity', 2, '#84CC16', 'Indicios mínimos de actividad', false, 2),
(NULL, 'Actividad Media', 'medium_activity', 3, '#F59E0B', 'Actividad moderada detectada', true, 3),
(NULL, 'Actividad Alta', 'high_activity', 4, '#EF4444', 'Alta presencia de plagas, requiere acción inmediata', true, 4),
(NULL, 'Infestación', 'infestation', 5, '#DC2626', 'Infestación severa, intervención urgente', true, 5);

-- 7. TIPOS DE DOCUMENTO
CREATE TABLE IF NOT EXISTS document_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  code VARCHAR(50) NOT NULL,
  category VARCHAR(50), -- 'legal', 'commercial', 'operational', 'financial'
  requires_expiry BOOLEAN DEFAULT false,
  is_active BOOLEAN DEFAULT true,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(company_id, code)
);

-- Datos iniciales de tipos de documento
INSERT INTO document_types (company_id, name, code, category, requires_expiry, sort_order) VALUES
(NULL, 'Contrato de Servicio', 'service_contract', 'commercial', true, 1),
(NULL, 'Propuesta Comercial', 'proposal', 'commercial', true, 2),
(NULL, 'Certificado de Servicio', 'service_certificate', 'operational', false, 3),
(NULL, 'Ficha de Seguridad', 'safety_sheet', 'legal', true, 4),
(NULL, 'Resolución Sanitaria', 'sanitary_resolution', 'legal', true, 5),
(NULL, 'Factura', 'invoice', 'financial', false, 6),
(NULL, 'Orden de Compra', 'purchase_order', 'financial', false, 7);

-- 8. DÍAS DE LA SEMANA (para programación)
CREATE TABLE IF NOT EXISTS week_days (
  id SERIAL PRIMARY KEY,
  name VARCHAR(20) NOT NULL,
  short_name VARCHAR(3) NOT NULL,
  iso_number INTEGER NOT NULL, -- 1=Lunes, 7=Domingo (ISO 8601)
  is_workday BOOLEAN DEFAULT true
);

INSERT INTO week_days (name, short_name, iso_number, is_workday) VALUES
('Lunes', 'Lun', 1, true),
('Martes', 'Mar', 2, true),
('Miércoles', 'Mié', 3, true),
('Jueves', 'Jue', 4, true),
('Viernes', 'Vie', 5, true),
('Sábado', 'Sáb', 6, false),
('Domingo', 'Dom', 7, false);

-- =====================================================
-- ÍNDICES PARA MEJOR RENDIMIENTO
-- =====================================================
CREATE INDEX IF NOT EXISTS idx_service_frequencies_company ON service_frequencies(company_id);
CREATE INDEX IF NOT EXISTS idx_service_statuses_company ON service_statuses(company_id);
CREATE INDEX IF NOT EXISTS idx_client_statuses_company ON client_statuses(company_id);
CREATE INDEX IF NOT EXISTS idx_units_of_measure_company ON units_of_measure(company_id);
CREATE INDEX IF NOT EXISTS idx_payment_methods_company ON payment_methods(company_id);
CREATE INDEX IF NOT EXISTS idx_pest_conditions_company ON pest_conditions(company_id);
CREATE INDEX IF NOT EXISTS idx_document_types_company ON document_types(company_id);

-- =====================================================
-- TRIGGERS PARA UPDATED_AT
-- =====================================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_service_frequencies_updated_at
    BEFORE UPDATE ON service_frequencies
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
