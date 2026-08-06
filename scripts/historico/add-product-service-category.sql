-- Add service_category to inventory_products for product-service filtering
-- Products can only be used for matching service categories

ALTER TABLE inventory_products
ADD COLUMN IF NOT EXISTS service_category VARCHAR(100);

-- Create index for fast filtering
CREATE INDEX IF NOT EXISTS idx_inventory_products_service_category
ON inventory_products(service_category)
WHERE is_active = true;

COMMENT ON COLUMN inventory_products.service_category IS 'Categoría de servicio: desratizacion, desinsectacion, higienizado, sanitizacion. NULL = aplica a todas.';
