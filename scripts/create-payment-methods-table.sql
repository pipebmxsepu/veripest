-- Tabla de métodos de pago
CREATE TABLE IF NOT EXISTS payment_methods (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) NOT NULL,
  code VARCHAR(50) NOT NULL UNIQUE,
  description TEXT,
  is_active BOOLEAN DEFAULT true,
  sort_order INTEGER DEFAULT 0,
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Insertar métodos de pago por defecto
INSERT INTO payment_methods (name, code, description, sort_order) VALUES
  ('Efectivo', 'cash', 'Pago en efectivo', 1),
  ('Transferencia', 'transfer', 'Transferencia bancaria', 2),
  ('Tarjeta de Crédito', 'credit_card', 'Pago con tarjeta de crédito', 3),
  ('Tarjeta de Débito', 'debit_card', 'Pago con tarjeta de débito', 4),
  ('Cheque', 'check', 'Pago con cheque', 5),
  ('Crédito 30 días', 'credit_30', 'Crédito a 30 días', 6),
  ('Crédito 60 días', 'credit_60', 'Crédito a 60 días', 7)
ON CONFLICT (code) DO NOTHING;
