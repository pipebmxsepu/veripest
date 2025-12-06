-- Paso 3: Insertar categorías predefinidas
-- =====================================================
-- CATEGORÍAS PREDEFINIDAS
-- =====================================================
INSERT INTO expense_categories (company_id, category_code, category_name, description, updates_inventory)
SELECT 
  c.id,
  'PRODUCTOS_QUIMICOS',
  'Productos Químicos',
  'Compra de productos químicos para servicios. Actualiza inventario automáticamente.',
  true
FROM companies c
WHERE NOT EXISTS (
  SELECT 1 FROM expense_categories 
  WHERE company_id = c.id AND category_code = 'PRODUCTOS_QUIMICOS'
);

INSERT INTO expense_categories (company_id, category_code, category_name, description, updates_inventory)
SELECT 
  c.id,
  'INSUMOS_OFICINA',
  'Insumos de Oficina',
  'Materiales y suministros para oficina.',
  false
FROM companies c
WHERE NOT EXISTS (
  SELECT 1 FROM expense_categories 
  WHERE company_id = c.id AND category_code = 'INSUMOS_OFICINA'
);

INSERT INTO expense_categories (company_id, category_code, category_name, description, updates_inventory)
SELECT 
  c.id,
  'MANTENCIONES',
  'Mantenciones',
  'Gastos en mantención de equipos y vehículos.',
  false
FROM companies c
WHERE NOT EXISTS (
  SELECT 1 FROM expense_categories 
  WHERE company_id = c.id AND category_code = 'MANTENCIONES'
);

INSERT INTO expense_categories (company_id, category_code, category_name, description, updates_inventory)
SELECT 
  c.id,
  'COMBUSTIBLE',
  'Combustible',
  'Gastos en combustible para vehículos.',
  false
FROM companies c
WHERE NOT EXISTS (
  SELECT 1 FROM expense_categories 
  WHERE company_id = c.id AND category_code = 'COMBUSTIBLE'
);

INSERT INTO expense_categories (company_id, category_code, category_name, description, updates_inventory)
SELECT 
  c.id,
  'SERVICIOS_BASICOS',
  'Servicios Básicos',
  'Agua, luz, internet, teléfono, etc.',
  false
FROM companies c
WHERE NOT EXISTS (
  SELECT 1 FROM expense_categories 
  WHERE company_id = c.id AND category_code = 'SERVICIOS_BASICOS'
);

INSERT INTO expense_categories (company_id, category_code, category_name, description, updates_inventory)
SELECT 
  c.id,
  'OTROS',
  'Otros',
  'Otros gastos generales.',
  false
FROM companies c
WHERE NOT EXISTS (
  SELECT 1 FROM expense_categories 
  WHERE company_id = c.id AND category_code = 'OTROS'
);
