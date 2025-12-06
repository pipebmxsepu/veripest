-- Crear tabla de proveedores
CREATE TABLE IF NOT EXISTS suppliers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  supplier_name VARCHAR(200) NOT NULL,
  supplier_rut VARCHAR(20),
  contact_person VARCHAR(100),
  contact_phone VARCHAR(20),
  contact_email VARCHAR(100),
  address TEXT,
  city VARCHAR(100),
  region VARCHAR(100),
  payment_terms VARCHAR(100),
  notes TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Crear tabla de categorías de gastos
CREATE TABLE IF NOT EXISTS expense_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  category_name VARCHAR(100) NOT NULL,
  category_code VARCHAR(50) NOT NULL,
  updates_inventory BOOLEAN DEFAULT false,
  description TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(company_id, category_code)
);

-- Crear tabla de gastos
CREATE TABLE IF NOT EXISTS expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  expense_category_id UUID NOT NULL REFERENCES expense_categories(id) ON DELETE RESTRICT,
  supplier_id UUID REFERENCES suppliers(id) ON DELETE SET NULL,
  invoice_number VARCHAR(100),
  invoice_date DATE NOT NULL,
  payment_due_date DATE,
  payment_date DATE,
  total_amount NUMERIC(10, 2) NOT NULL,
  payment_status VARCHAR(20) DEFAULT 'pendiente',
  payment_method VARCHAR(50),
  description TEXT,
  invoice_document_url TEXT,
  payment_receipt_url TEXT,
  notes TEXT,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Crear tabla de items de gastos
CREATE TABLE IF NOT EXISTS expense_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  expense_id UUID NOT NULL REFERENCES expenses(id) ON DELETE CASCADE,
  product_id UUID REFERENCES inventory_products(id) ON DELETE SET NULL,
  item_description VARCHAR(200) NOT NULL,
  quantity NUMERIC(10, 2) NOT NULL,
  unit_price NUMERIC(10, 2) NOT NULL,
  subtotal NUMERIC(10, 2) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Crear todos los índices DESPUÉS de que las tablas existan
CREATE INDEX IF NOT EXISTS idx_suppliers_company ON suppliers(company_id);
CREATE INDEX IF NOT EXISTS idx_suppliers_name ON suppliers(supplier_name);

CREATE INDEX IF NOT EXISTS idx_expense_categories_company ON expense_categories(company_id);
CREATE INDEX IF NOT EXISTS idx_expense_categories_code ON expense_categories(category_code);

CREATE INDEX IF NOT EXISTS idx_expenses_company ON expenses(company_id);
CREATE INDEX IF NOT EXISTS idx_expenses_category ON expenses(expense_category_id);
CREATE INDEX IF NOT EXISTS idx_expenses_supplier ON expenses(supplier_id);
CREATE INDEX IF NOT EXISTS idx_expenses_payment_status ON expenses(payment_status);
CREATE INDEX IF NOT EXISTS idx_expenses_payment_due_date ON expenses(payment_due_date);
CREATE INDEX IF NOT EXISTS idx_expenses_invoice_date ON expenses(invoice_date);

CREATE INDEX IF NOT EXISTS idx_expense_items_expense ON expense_items(expense_id);
CREATE INDEX IF NOT EXISTS idx_expense_items_product ON expense_items(product_id);

-- Insertar categorías por defecto
INSERT INTO expense_categories (company_id, category_name, category_code, updates_inventory, description)
SELECT 
  id,
  'Productos Químicos',
  'productos_quimicos',
  true,
  'Compras de productos químicos que se agregan al inventario'
FROM companies
WHERE NOT EXISTS (
  SELECT 1 FROM expense_categories 
  WHERE company_id = companies.id AND category_code = 'productos_quimicos'
);

INSERT INTO expense_categories (company_id, category_name, category_code, updates_inventory, description)
SELECT 
  id,
  'Insumos de Oficina',
  'insumos_oficina',
  false,
  'Papelería, útiles de oficina y materiales de uso general'
FROM companies
WHERE NOT EXISTS (
  SELECT 1 FROM expense_categories 
  WHERE company_id = companies.id AND category_code = 'insumos_oficina'
);

INSERT INTO expense_categories (company_id, category_name, category_code, updates_inventory, description)
SELECT 
  id,
  'Mantenciones',
  'mantenciones',
  false,
  'Mantención de vehículos, equipos e infraestructura'
FROM companies
WHERE NOT EXISTS (
  SELECT 1 FROM expense_categories 
  WHERE company_id = companies.id AND category_code = 'mantenciones'
);

INSERT INTO expense_categories (company_id, category_name, category_code, updates_inventory, description)
SELECT 
  id,
  'Servicios Básicos',
  'servicios_basicos',
  false,
  'Agua, luz, internet, teléfono'
FROM companies
WHERE NOT EXISTS (
  SELECT 1 FROM expense_categories 
  WHERE company_id = companies.id AND category_code = 'servicios_basicos'
);

INSERT INTO expense_categories (company_id, category_name, category_code, updates_inventory, description)
SELECT 
  id,
  'Combustible',
  'combustible',
  false,
  'Combustible para vehículos de la empresa'
FROM companies
WHERE NOT EXISTS (
  SELECT 1 FROM expense_categories 
  WHERE company_id = companies.id AND category_code = 'combustible'
);

INSERT INTO expense_categories (company_id, category_name, category_code, updates_inventory, description)
SELECT 
  id,
  'Otros',
  'otros',
  false,
  'Otros gastos no categorizados'
FROM companies
WHERE NOT EXISTS (
  SELECT 1 FROM expense_categories 
  WHERE company_id = companies.id AND category_code = 'otros'
);

-- Habilitar RLS
ALTER TABLE suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE expense_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE expense_items ENABLE ROW LEVEL SECURITY;

-- Políticas RLS para suppliers
CREATE POLICY "Users can view suppliers from their company"
  ON suppliers FOR SELECT
  USING (company_id IN (SELECT company_id FROM users WHERE id = auth.uid()));

CREATE POLICY "Users can insert suppliers to their company"
  ON suppliers FOR INSERT
  WITH CHECK (company_id IN (SELECT company_id FROM users WHERE id = auth.uid()));

CREATE POLICY "Users can update suppliers from their company"
  ON suppliers FOR UPDATE
  USING (company_id IN (SELECT company_id FROM users WHERE id = auth.uid()));

CREATE POLICY "Users can delete suppliers from their company"
  ON suppliers FOR DELETE
  USING (company_id IN (SELECT company_id FROM users WHERE id = auth.uid()));

-- Políticas RLS para expense_categories
CREATE POLICY "Users can view expense categories from their company"
  ON expense_categories FOR SELECT
  USING (company_id IN (SELECT company_id FROM users WHERE id = auth.uid()));

CREATE POLICY "Users can insert expense categories to their company"
  ON expense_categories FOR INSERT
  WITH CHECK (company_id IN (SELECT company_id FROM users WHERE id = auth.uid()));

CREATE POLICY "Users can update expense categories from their company"
  ON expense_categories FOR UPDATE
  USING (company_id IN (SELECT company_id FROM users WHERE id = auth.uid()));

-- Políticas RLS para expenses
CREATE POLICY "Users can view expenses from their company"
  ON expenses FOR SELECT
  USING (company_id IN (SELECT company_id FROM users WHERE id = auth.uid()));

CREATE POLICY "Users can insert expenses to their company"
  ON expenses FOR INSERT
  WITH CHECK (company_id IN (SELECT company_id FROM users WHERE id = auth.uid()));

CREATE POLICY "Users can update expenses from their company"
  ON expenses FOR UPDATE
  USING (company_id IN (SELECT company_id FROM users WHERE id = auth.uid()));

CREATE POLICY "Users can delete expenses from their company"
  ON expenses FOR DELETE
  USING (company_id IN (SELECT company_id FROM users WHERE id = auth.uid()));

-- Políticas RLS para expense_items
CREATE POLICY "Users can view expense items from their company"
  ON expense_items FOR SELECT
  USING (expense_id IN (SELECT id FROM expenses WHERE company_id IN (SELECT company_id FROM users WHERE id = auth.uid())));

CREATE POLICY "Users can insert expense items to their company"
  ON expense_items FOR INSERT
  WITH CHECK (expense_id IN (SELECT id FROM expenses WHERE company_id IN (SELECT company_id FROM users WHERE id = auth.uid())));

CREATE POLICY "Users can update expense items from their company"
  ON expense_items FOR UPDATE
  USING (expense_id IN (SELECT id FROM expenses WHERE company_id IN (SELECT company_id FROM users WHERE id = auth.uid())));

CREATE POLICY "Users can delete expense items from their company"
  ON expense_items FOR DELETE
  USING (expense_id IN (SELECT id FROM expenses WHERE company_id IN (SELECT company_id FROM users WHERE id = auth.uid())));
