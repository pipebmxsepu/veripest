-- ============================================
-- SCRIPT LIMPIO PARA SISTEMA DE GASTOS
-- Ejecutar completo de una sola vez
-- ============================================

-- Primero eliminamos todo si existe
DROP TABLE IF EXISTS expense_items CASCADE;
DROP TABLE IF EXISTS expenses CASCADE;
DROP TABLE IF EXISTS expense_categories CASCADE;
DROP TABLE IF EXISTS suppliers CASCADE;

-- ============================================
-- 1. TABLA DE PROVEEDORES
-- ============================================
CREATE TABLE suppliers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  supplier_name VARCHAR(255) NOT NULL,
  supplier_rut VARCHAR(20),
  contact_person VARCHAR(255),
  contact_phone VARCHAR(50),
  contact_email VARCHAR(255),
  address TEXT,
  city VARCHAR(100),
  country VARCHAR(100) DEFAULT 'Chile',
  payment_terms TEXT,
  notes TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- 2. TABLA DE CATEGORÍAS DE GASTOS
-- ============================================
CREATE TABLE expense_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  category_name VARCHAR(100) NOT NULL,
  category_code VARCHAR(50) NOT NULL,
  description TEXT,
  updates_inventory BOOLEAN DEFAULT false,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(company_id, category_code)
);

-- ============================================
-- 3. TABLA DE GASTOS
-- ============================================
CREATE TABLE expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES expense_categories(id) ON DELETE RESTRICT,
  supplier_id UUID REFERENCES suppliers(id) ON DELETE SET NULL,
  expense_number VARCHAR(50),
  invoice_number VARCHAR(100),
  invoice_date DATE,
  due_date DATE,
  payment_date DATE,
  total_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  payment_method VARCHAR(50),
  payment_status VARCHAR(20) DEFAULT 'pending',
  notes TEXT,
  invoice_document_url TEXT,
  payment_receipt_url TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT valid_payment_status CHECK (payment_status IN ('pending', 'paid', 'overdue', 'cancelled'))
);

-- ============================================
-- 4. TABLA DE ITEMS DE GASTOS
-- ============================================
CREATE TABLE expense_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  expense_id UUID NOT NULL REFERENCES expenses(id) ON DELETE CASCADE,
  product_id UUID REFERENCES products(id) ON DELETE SET NULL,
  item_description VARCHAR(255) NOT NULL,
  quantity NUMERIC(10,2) NOT NULL,
  unit_price NUMERIC(10,2) NOT NULL,
  subtotal NUMERIC(12,2) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- 5. ÍNDICES
-- ============================================
CREATE INDEX idx_suppliers_company ON suppliers(company_id);
CREATE INDEX idx_suppliers_active ON suppliers(is_active);
CREATE INDEX idx_expense_categories_company ON expense_categories(company_id);
CREATE INDEX idx_expense_categories_code ON expense_categories(category_code);
CREATE INDEX idx_expenses_company ON expenses(company_id);
CREATE INDEX idx_expenses_category ON expenses(category_id);
CREATE INDEX idx_expenses_supplier ON expenses(supplier_id);
CREATE INDEX idx_expenses_status ON expenses(payment_status);
CREATE INDEX idx_expenses_due_date ON expenses(due_date);
CREATE INDEX idx_expense_items_expense ON expense_items(expense_id);
CREATE INDEX idx_expense_items_product ON expense_items(product_id);

-- ============================================
-- 6. DATOS INICIALES
-- ============================================
INSERT INTO expense_categories (company_id, category_name, category_code, description, updates_inventory)
SELECT 
  c.id,
  'Productos Químicos',
  'CHEM_PRODUCTS',
  'Compra de productos químicos para tratamientos',
  true
FROM companies c
ON CONFLICT (company_id, category_code) DO NOTHING;

INSERT INTO expense_categories (company_id, category_name, category_code, description, updates_inventory)
SELECT 
  c.id,
  'Insumos de Oficina',
  'OFFICE_SUPPLIES',
  'Materiales y suministros de oficina',
  false
FROM companies c
ON CONFLICT (company_id, category_code) DO NOTHING;

INSERT INTO expense_categories (company_id, category_name, category_code, description, updates_inventory)
SELECT 
  c.id,
  'Mantenciones',
  'MAINTENANCE',
  'Mantención de equipos y vehículos',
  false
FROM companies c
ON CONFLICT (company_id, category_code) DO NOTHING;

INSERT INTO expense_categories (company_id, category_name, category_code, description, updates_inventory)
SELECT 
  c.id,
  'Combustible',
  'FUEL',
  'Combustible para vehículos',
  false
FROM companies c
ON CONFLICT (company_id, category_code) DO NOTHING;

INSERT INTO expense_categories (company_id, category_name, category_code, description, updates_inventory)
SELECT 
  c.id,
  'Servicios Profesionales',
  'PROF_SERVICES',
  'Contadores, abogados, consultores',
  false
FROM companies c
ON CONFLICT (company_id, category_code) DO NOTHING;

INSERT INTO expense_categories (company_id, category_name, category_code, description, updates_inventory)
SELECT 
  c.id,
  'Otros Gastos',
  'OTHER',
  'Gastos varios no categorizados',
  false
FROM companies c
ON CONFLICT (company_id, category_code) DO NOTHING;

-- ============================================
-- 7. ROW LEVEL SECURITY
-- ============================================
ALTER TABLE suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE expense_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE expense_items ENABLE ROW LEVEL SECURITY;

-- Políticas para suppliers
CREATE POLICY "Users can view suppliers from their company"
  ON suppliers FOR SELECT
  USING (company_id IN (SELECT company_id FROM user_profiles WHERE id = auth.uid()));

CREATE POLICY "Users can insert suppliers in their company"
  ON suppliers FOR INSERT
  WITH CHECK (company_id IN (SELECT company_id FROM user_profiles WHERE id = auth.uid()));

CREATE POLICY "Users can update suppliers in their company"
  ON suppliers FOR UPDATE
  USING (company_id IN (SELECT company_id FROM user_profiles WHERE id = auth.uid()));

-- Políticas para expense_categories
CREATE POLICY "Users can view expense categories from their company"
  ON expense_categories FOR SELECT
  USING (company_id IN (SELECT company_id FROM user_profiles WHERE id = auth.uid()));

CREATE POLICY "Users can insert expense categories in their company"
  ON expense_categories FOR INSERT
  WITH CHECK (company_id IN (SELECT company_id FROM user_profiles WHERE id = auth.uid()));

CREATE POLICY "Users can update expense categories in their company"
  ON expense_categories FOR UPDATE
  USING (company_id IN (SELECT company_id FROM user_profiles WHERE id = auth.uid()));

-- Políticas para expenses
CREATE POLICY "Users can view expenses from their company"
  ON expenses FOR SELECT
  USING (company_id IN (SELECT company_id FROM user_profiles WHERE id = auth.uid()));

CREATE POLICY "Users can insert expenses in their company"
  ON expenses FOR INSERT
  WITH CHECK (company_id IN (SELECT company_id FROM user_profiles WHERE id = auth.uid()));

CREATE POLICY "Users can update expenses in their company"
  ON expenses FOR UPDATE
  USING (company_id IN (SELECT company_id FROM user_profiles WHERE id = auth.uid()));

-- Políticas para expense_items
CREATE POLICY "Users can view expense items from their company"
  ON expense_items FOR SELECT
  USING (expense_id IN (SELECT id FROM expenses WHERE company_id IN (SELECT company_id FROM user_profiles WHERE id = auth.uid())));

CREATE POLICY "Users can insert expense items in their company"
  ON expense_items FOR INSERT
  WITH CHECK (expense_id IN (SELECT id FROM expenses WHERE company_id IN (SELECT company_id FROM user_profiles WHERE id = auth.uid())));

CREATE POLICY "Users can update expense items in their company"
  ON expense_items FOR UPDATE
  USING (expense_id IN (SELECT id FROM expenses WHERE company_id IN (SELECT company_id FROM user_profiles WHERE id = auth.uid())));
