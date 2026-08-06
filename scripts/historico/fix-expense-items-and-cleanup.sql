-- =====================================================
-- MIGRACIÓN: expense_items + cleanup
-- Agrega columnas faltantes, corrige FK, elimina código muerto
-- =====================================================

-- 1. Agregar columnas faltantes a expense_items
ALTER TABLE expense_items ADD COLUMN IF NOT EXISTS purchase_unit VARCHAR(50);
ALTER TABLE expense_items ADD COLUMN IF NOT EXISTS content_per_unit DECIMAL(10,3);
ALTER TABLE expense_items ADD COLUMN IF NOT EXISTS quantity_purchased DECIMAL(12,3);
ALTER TABLE expense_items ADD COLUMN IF NOT EXISTS total_to_inventory DECIMAL(12,3);
ALTER TABLE expense_items ADD COLUMN IF NOT EXISTS storage_unit VARCHAR(20);

-- 2. Corregir FK: expense_items.product_id → inventory_products (no products)
-- Primero eliminar la restricción existente si existe
DO $$
BEGIN
    -- Buscar y eliminar la FK existente que apunta a products
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name LIKE '%expense_items%product_id%' 
        AND table_name = 'expense_items'
    ) THEN
        EXECUTE (
            SELECT 'ALTER TABLE expense_items DROP CONSTRAINT ' || constraint_name
            FROM information_schema.table_constraints 
            WHERE constraint_name LIKE '%expense_items%product_id%' 
            AND table_name = 'expense_items'
            LIMIT 1
        );
    END IF;
END $$;

-- Crear nueva FK hacia inventory_products
ALTER TABLE expense_items 
    ADD CONSTRAINT expense_items_product_id_fkey 
    FOREIGN KEY (product_id) REFERENCES inventory_products(id) ON DELETE SET NULL;

-- 3. Eliminar código muerto: trigger sobre product_purchases
DROP TRIGGER IF EXISTS trigger_update_main_warehouse_stock ON product_purchases;
DROP FUNCTION IF EXISTS update_main_warehouse_stock_on_purchase();

-- 4. Agregar company_id a expense_items si no existe (para RLS)
ALTER TABLE expense_items ADD COLUMN IF NOT EXISTS company_id UUID;