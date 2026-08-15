-- createInventoryProduct (actions/inventory.ts) y el formulario de "Agregar
-- Producto" (create-product-dialog.tsx) leen/escriben formulation, dose,
-- isp_link, manufacturer_link y service_categories, pero estas columnas
-- nunca existieron en inventory_products -- cualquier producto creado con
-- esos campos llenos fallaba siempre con
-- "Could not find the 'dose' column of 'inventory_products' in the schema cache".
ALTER TABLE public.inventory_products
  ADD COLUMN IF NOT EXISTS formulation character varying(50),
  ADD COLUMN IF NOT EXISTS dose character varying(100),
  ADD COLUMN IF NOT EXISTS isp_link text,
  ADD COLUMN IF NOT EXISTS manufacturer_link text,
  ADD COLUMN IF NOT EXISTS service_categories text[];
