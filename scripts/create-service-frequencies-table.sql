-- Tabla de frecuencias de servicio
CREATE TABLE IF NOT EXISTS service_frequencies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) NOT NULL,
  code VARCHAR(50) NOT NULL UNIQUE,
  days_interval INTEGER NOT NULL DEFAULT 0,
  description TEXT,
  is_active BOOLEAN DEFAULT true,
  sort_order INTEGER DEFAULT 0,
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Insertar frecuencias por defecto
INSERT INTO service_frequencies (name, code, days_interval, description, sort_order) VALUES
  ('Una vez', 'once', 0, 'Servicio único sin repetición', 1),
  ('Semanal', 'weekly', 7, 'Se repite cada semana', 2),
  ('Quincenal', 'biweekly', 14, 'Se repite cada 2 semanas', 3),
  ('Mensual', 'monthly', 30, 'Se repite cada mes', 4),
  ('Bimensual', 'bimonthly', 60, 'Se repite cada 2 meses', 5),
  ('Trimestral', 'quarterly', 90, 'Se repite cada 3 meses', 6),
  ('Semestral', 'semiannual', 180, 'Se repite cada 6 meses', 7),
  ('Anual', 'annual', 365, 'Se repite cada año', 8)
ON CONFLICT (code) DO NOTHING;
