-- Tabla de unidades de medida
CREATE TABLE IF NOT EXISTS units_of_measure (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) NOT NULL,
  code VARCHAR(20) NOT NULL UNIQUE,
  symbol VARCHAR(10),
  description TEXT,
  is_active BOOLEAN DEFAULT true,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Insertar unidades de medida por defecto
INSERT INTO units_of_measure (name, code, symbol, description, sort_order) VALUES
  ('Unidad', 'unit', 'u', 'Unidad individual', 1),
  ('Kilogramo', 'kg', 'kg', 'Kilogramos', 2),
  ('Gramo', 'g', 'g', 'Gramos', 3),
  ('Litro', 'l', 'L', 'Litros', 4),
  ('Mililitro', 'ml', 'ml', 'Mililitros', 5),
  ('Metro', 'm', 'm', 'Metros', 6),
  ('Caja', 'box', 'caja', 'Caja de productos', 7),
  ('Bolsa', 'bag', 'bolsa', 'Bolsa de productos', 8)
ON CONFLICT (code) DO NOTHING;
