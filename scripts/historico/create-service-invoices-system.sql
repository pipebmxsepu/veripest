-- Sistema de Facturación y Cobranza de Servicios
-- Gestión completa de facturas, pagos y cobranza para servicios de control de plagas

-- Tabla principal de facturas de servicios
CREATE TABLE IF NOT EXISTS service_invoices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
    
    -- Relación con servicio ejecutado
    service_execution_id UUID NOT NULL REFERENCES service_executions(id) ON DELETE RESTRICT,
    scheduled_service_id UUID NOT NULL REFERENCES scheduled_services(id) ON DELETE RESTRICT,
    client_id UUID NOT NULL REFERENCES clients(id) ON DELETE RESTRICT,
    location_id UUID REFERENCES client_locations(id) ON DELETE SET NULL,
    
    -- Datos de la factura
    invoice_number VARCHAR(100) NOT NULL, -- Folio de la factura
    invoice_date DATE NOT NULL, -- Fecha de emisión
    due_date DATE NOT NULL, -- Fecha de vencimiento
    
    -- Montos
    subtotal DECIMAL(12,2) NOT NULL DEFAULT 0,
    tax_amount DECIMAL(12,2) NOT NULL DEFAULT 0, -- IVA
    total_amount DECIMAL(12,2) NOT NULL,
    
    currency VARCHAR(10) DEFAULT 'CLP' CHECK (currency IN ('CLP', 'UF', 'USD')),
    
    -- Estado de la factura
    status VARCHAR(50) DEFAULT 'pending' CHECK (status IN (
        'pending',    -- Pendiente de pago
        'paid',       -- Pagada
        'overdue',    -- Vencida
        'cancelled'   -- Anulada
    )),
    
    -- Días de mora (calculado automáticamente)
    days_overdue INTEGER DEFAULT 0,
    
    -- Notas y observaciones
    notes TEXT,
    internal_notes TEXT, -- Notas internas no visibles para cliente
    
    -- PDF de la factura (si se sube)
    pdf_url TEXT,
    pdf_filename VARCHAR(255),
    
    -- Metadatos
    created_by UUID REFERENCES user_profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Índices únicos
    UNIQUE(company_id, invoice_number)
);

-- Tabla de pagos de facturas
CREATE TABLE IF NOT EXISTS service_invoice_payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
    invoice_id UUID NOT NULL REFERENCES service_invoices(id) ON DELETE CASCADE,
    
    -- Datos del pago
    payment_date DATE NOT NULL,
    amount DECIMAL(12,2) NOT NULL,
    payment_method VARCHAR(50) CHECK (payment_method IN (
        'cash',           -- Efectivo
        'transfer',       -- Transferencia
        'check',          -- Cheque
        'credit_card',    -- Tarjeta de crédito
        'debit_card',     -- Tarjeta de débito
        'other'           -- Otro
    )),
    
    -- Referencia del pago (número de transferencia, cheque, etc)
    payment_reference VARCHAR(255),
    
    -- Notas del pago
    notes TEXT,
    
    -- Metadatos
    recorded_by UUID REFERENCES user_profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabla de recordatorios de pago enviados
CREATE TABLE IF NOT EXISTS service_invoice_reminders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
    invoice_id UUID NOT NULL REFERENCES service_invoices(id) ON DELETE CASCADE,
    
    -- Tipo de recordatorio
    reminder_type VARCHAR(50) CHECK (reminder_type IN (
        'preventive',     -- 3 días antes de vencer
        'due_date',       -- Día de vencimiento
        'overdue_7',      -- 7 días de mora
        'overdue_15',     -- 15 días de mora
        'overdue_30',     -- 30 días de mora
        'manual'          -- Recordatorio manual
    )),
    
    -- Canal de envío
    channel VARCHAR(50) CHECK (channel IN (
        'email',
        'whatsapp',
        'sms',
        'phone'
    )),
    
    -- Datos del envío
    sent_to VARCHAR(255), -- Email o teléfono
    sent_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Estado del envío
    status VARCHAR(50) DEFAULT 'sent' CHECK (status IN (
        'sent',
        'delivered',
        'failed',
        'opened'
    )),
    
    message_content TEXT,
    
    -- Metadatos
    sent_by UUID REFERENCES user_profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Índices para mejorar performance
CREATE INDEX IF NOT EXISTS idx_service_invoices_company ON service_invoices(company_id);
CREATE INDEX IF NOT EXISTS idx_service_invoices_client ON service_invoices(client_id);
CREATE INDEX IF NOT EXISTS idx_service_invoices_service ON service_invoices(service_execution_id);
CREATE INDEX IF NOT EXISTS idx_service_invoices_status ON service_invoices(status);
CREATE INDEX IF NOT EXISTS idx_service_invoices_due_date ON service_invoices(due_date);
CREATE INDEX IF NOT EXISTS idx_service_invoices_invoice_number ON service_invoices(invoice_number);

CREATE INDEX IF NOT EXISTS idx_invoice_payments_invoice ON service_invoice_payments(invoice_id);
CREATE INDEX IF NOT EXISTS idx_invoice_payments_company ON service_invoice_payments(company_id);

CREATE INDEX IF NOT EXISTS idx_invoice_reminders_invoice ON service_invoice_reminders(invoice_id);
CREATE INDEX IF NOT EXISTS idx_invoice_reminders_company ON service_invoice_reminders(company_id);

-- Función para actualizar el estado de la factura basándose en pagos
CREATE OR REPLACE FUNCTION update_invoice_status_on_payment()
RETURNS TRIGGER AS $$
DECLARE
    total_paid DECIMAL(12,2);
    invoice_total DECIMAL(12,2);
BEGIN
    -- Calcular total pagado
    SELECT COALESCE(SUM(amount), 0)
    INTO total_paid
    FROM service_invoice_payments
    WHERE invoice_id = NEW.invoice_id;
    
    -- Obtener total de la factura
    SELECT total_amount
    INTO invoice_total
    FROM service_invoices
    WHERE id = NEW.invoice_id;
    
    -- Actualizar estado si está completamente pagada
    IF total_paid >= invoice_total THEN
        UPDATE service_invoices
        SET 
            status = 'paid',
            updated_at = NOW()
        WHERE id = NEW.invoice_id;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger para actualizar estado al registrar pago
CREATE TRIGGER trigger_update_invoice_status_on_payment
    AFTER INSERT ON service_invoice_payments
    FOR EACH ROW
    EXECUTE FUNCTION update_invoice_status_on_payment();

-- Función para calcular días de mora automáticamente
CREATE OR REPLACE FUNCTION calculate_days_overdue()
RETURNS TRIGGER AS $$
BEGIN
    -- Solo calcular si está pendiente o vencida
    IF NEW.status IN ('pending', 'overdue') THEN
        NEW.days_overdue := GREATEST(0, CURRENT_DATE - NEW.due_date);
        
        -- Actualizar estado a overdue si pasó la fecha de vencimiento
        IF NEW.days_overdue > 0 AND NEW.status = 'pending' THEN
            NEW.status := 'overdue';
        END IF;
    ELSE
        NEW.days_overdue := 0;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger para calcular días de mora al insertar o actualizar
CREATE TRIGGER trigger_calculate_days_overdue
    BEFORE INSERT OR UPDATE ON service_invoices
    FOR EACH ROW
    EXECUTE FUNCTION calculate_days_overdue();

-- Función para actualizar updated_at
CREATE OR REPLACE FUNCTION update_service_invoices_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers para updated_at
CREATE TRIGGER trigger_service_invoices_updated_at
    BEFORE UPDATE ON service_invoices
    FOR EACH ROW
    EXECUTE FUNCTION update_service_invoices_updated_at();

CREATE TRIGGER trigger_invoice_payments_updated_at
    BEFORE UPDATE ON service_invoice_payments
    FOR EACH ROW
    EXECUTE FUNCTION update_service_invoices_updated_at();

-- Row Level Security (RLS)
ALTER TABLE service_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_invoice_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_invoice_reminders ENABLE ROW LEVEL SECURITY;

-- Políticas RLS para service_invoices
CREATE POLICY service_invoices_company_isolation ON service_invoices
    FOR ALL
    USING (company_id = current_setting('app.current_company_id')::uuid);

CREATE POLICY service_invoice_payments_company_isolation ON service_invoice_payments
    FOR ALL
    USING (company_id = current_setting('app.current_company_id')::uuid);

CREATE POLICY service_invoice_reminders_company_isolation ON service_invoice_reminders
    FOR ALL
    USING (company_id = current_setting('app.current_company_id')::uuid);

-- Vista para análisis de cobranza
CREATE OR REPLACE VIEW v_collection_summary AS
SELECT 
    si.company_id,
    si.status,
    COUNT(*) as invoice_count,
    SUM(si.total_amount) as total_amount,
    AVG(si.days_overdue) as avg_days_overdue,
    SUM(CASE WHEN si.days_overdue BETWEEN 1 AND 7 THEN si.total_amount ELSE 0 END) as overdue_1_7_days,
    SUM(CASE WHEN si.days_overdue BETWEEN 8 AND 15 THEN si.total_amount ELSE 0 END) as overdue_8_15_days,
    SUM(CASE WHEN si.days_overdue BETWEEN 16 AND 30 THEN si.total_amount ELSE 0 END) as overdue_16_30_days,
    SUM(CASE WHEN si.days_overdue > 30 THEN si.total_amount ELSE 0 END) as overdue_30_plus_days
FROM service_invoices si
GROUP BY si.company_id, si.status;
