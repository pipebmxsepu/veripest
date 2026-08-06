-- Crear tablas para el sistema de facturación
-- Ejecutar en Supabase SQL Editor

-- 1. PLANES (flexibles para el futuro)
CREATE TABLE IF NOT EXISTS plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  suggested_price DECIMAL(10,2), -- Precio sugerido, no obligatorio
  billing_cycle TEXT CHECK (billing_cycle IN ('monthly', 'yearly')) DEFAULT 'monthly',
  features JSONB DEFAULT '[]'::jsonb, -- Array de características
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. SUSCRIPCIONES POR EMPRESA (precios reales y personalizados)
CREATE TABLE IF NOT EXISTS company_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  plan_id UUID REFERENCES plans(id),
  
  -- PRECIOS REALES (lo que realmente pagarán)
  monthly_price DECIMAL(10,2) NOT NULL,
  yearly_price DECIMAL(10,2), -- NULL si no ofrecemos pago anual
  setup_fee DECIMAL(10,2) DEFAULT 0,
  
  -- DESCUENTOS
  discount_percentage DECIMAL(5,2) DEFAULT 0,
  discount_reason TEXT, -- "Pago anual", "Cliente fundador", etc.
  
  -- FECHAS
  start_date DATE NOT NULL DEFAULT CURRENT_DATE,
  end_date DATE, -- NULL = indefinido
  next_billing_date DATE NOT NULL,
  
  -- ESTADO
  status TEXT CHECK (status IN ('active', 'paused', 'cancelled')) DEFAULT 'active',
  
  -- NOTAS INTERNAS
  notes TEXT,
  
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. FACTURAS (solo registro y seguimiento, NO generación)
CREATE TABLE IF NOT EXISTS invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  subscription_id UUID REFERENCES company_subscriptions(id),
  
  -- DATOS DE LA FACTURA DEL SII
  invoice_number TEXT, -- Número de factura del SII
  amount DECIMAL(10,2) NOT NULL, -- Monto neto
  tax_amount DECIMAL(10,2) DEFAULT 0, -- IVA
  total_amount DECIMAL(10,2) NOT NULL, -- Total con IVA
  
  -- PERÍODO FACTURADO
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  
  -- FECHAS IMPORTANTES
  issue_date DATE NOT NULL DEFAULT CURRENT_DATE,
  due_date DATE NOT NULL, -- Automáticamente +30 días
  paid_date DATE, -- NULL = no pagada aún
  
  -- ARCHIVO PDF DEL SII
  sii_pdf_url TEXT, -- URL del PDF subido
  sii_pdf_filename TEXT, -- Nombre original del archivo
  
  -- ESTADO
  status TEXT CHECK (status IN ('pending', 'paid', 'overdue', 'cancelled')) DEFAULT 'pending',
  
  -- NOTAS
  notes TEXT,
  
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. ÍNDICES PARA RENDIMIENTO
CREATE INDEX IF NOT EXISTS idx_company_subscriptions_company_id ON company_subscriptions(company_id);
CREATE INDEX IF NOT EXISTS idx_company_subscriptions_status ON company_subscriptions(status);
CREATE INDEX IF NOT EXISTS idx_invoices_company_id ON invoices(company_id);
CREATE INDEX IF NOT EXISTS idx_invoices_status ON invoices(status);
CREATE INDEX IF NOT EXISTS idx_invoices_due_date ON invoices(due_date);
CREATE INDEX IF NOT EXISTS idx_invoices_issue_date ON invoices(issue_date);

-- 5. FUNCIÓN PARA ACTUALIZAR updated_at AUTOMÁTICAMENTE
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- 6. TRIGGERS PARA updated_at
DROP TRIGGER IF EXISTS update_plans_updated_at ON plans;
CREATE TRIGGER update_plans_updated_at
    BEFORE UPDATE ON plans
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_company_subscriptions_updated_at ON company_subscriptions;
CREATE TRIGGER update_company_subscriptions_updated_at
    BEFORE UPDATE ON company_subscriptions
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_invoices_updated_at ON invoices;
CREATE TRIGGER update_invoices_updated_at
    BEFORE UPDATE ON invoices
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- 7. FUNCIÓN PARA CALCULAR FECHA DE VENCIMIENTO (+30 días)
CREATE OR REPLACE FUNCTION set_due_date()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.due_date IS NULL THEN
        NEW.due_date = NEW.issue_date + INTERVAL '30 days';
    END IF;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- 8. TRIGGER PARA FECHA DE VENCIMIENTO AUTOMÁTICA
DROP TRIGGER IF EXISTS set_invoice_due_date ON invoices;
CREATE TRIGGER set_invoice_due_date
    BEFORE INSERT ON invoices
    FOR EACH ROW
    EXECUTE FUNCTION set_due_date();

-- 9. COMENTARIOS PARA DOCUMENTACIÓN
COMMENT ON TABLE plans IS 'Planes de servicio disponibles (flexibles para el futuro)';
COMMENT ON TABLE company_subscriptions IS 'Suscripciones activas con precios personalizados por empresa';
COMMENT ON TABLE invoices IS 'Registro de facturas emitidas (PDFs del SII subidos manualmente)';

COMMENT ON COLUMN company_subscriptions.monthly_price IS 'Precio real mensual que paga esta empresa';
COMMENT ON COLUMN company_subscriptions.discount_reason IS 'Razón del descuento aplicado';
COMMENT ON COLUMN invoices.sii_pdf_url IS 'URL del PDF de la factura generada en SII';
COMMENT ON COLUMN invoices.status IS 'pending: no pagada, paid: pagada, overdue: vencida, cancelled: anulada';
