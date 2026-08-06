-- =====================================================
-- MIGRACIÓN: stock_requests + device_type_products
-- Agrega tablas faltantes para sistema de solicitudes
-- y predicción de stock por tipo de dispositivo
-- =====================================================

-- =====================================================
-- 1. TABLA: stock_requests
-- Solicitudes de productos de técnicos → admin
-- =====================================================

CREATE TABLE IF NOT EXISTS stock_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    technician_id UUID NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES inventory_products(id) ON DELETE RESTRICT,
    
    quantity_requested DECIMAL(12,3) NOT NULL CHECK (quantity_requested > 0),
    reason TEXT,
    
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    admin_notes TEXT,
    reviewed_by UUID REFERENCES user_profiles(id),
    reviewed_at TIMESTAMP WITH TIME ZONE,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Índices
CREATE INDEX IF NOT EXISTS idx_stock_requests_technician ON stock_requests(technician_id, status);
CREATE INDEX IF NOT EXISTS idx_stock_requests_company ON stock_requests(company_id, status);
CREATE INDEX IF NOT EXISTS idx_stock_requests_status ON stock_requests(status) WHERE status = 'pending';

-- RLS
ALTER TABLE stock_requests ENABLE ROW LEVEL SECURITY;

-- Técnicos: ven sus propias solicitudes
DROP POLICY IF EXISTS "technician_own_requests" ON stock_requests;
CREATE POLICY "technician_own_requests" ON stock_requests
    FOR ALL TO authenticated
    USING (
        technician_id = auth.uid()
    );

-- Admins: ven todas las solicitudes de su empresa
DROP POLICY IF EXISTS "admin_company_requests" ON stock_requests;
CREATE POLICY "admin_company_requests" ON stock_requests
    FOR ALL TO authenticated
    USING (
        company_id IN (
            SELECT company_id FROM user_profiles 
            WHERE id = auth.uid() AND role IN ('company_admin', 'global_admin')
        )
    );

-- Trigger updated_at
CREATE OR REPLACE FUNCTION update_stock_requests_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_stock_requests_updated_at ON stock_requests;
CREATE TRIGGER trigger_update_stock_requests_updated_at
    BEFORE UPDATE ON stock_requests
    FOR EACH ROW
    EXECUTE FUNCTION update_stock_requests_updated_at();

-- =====================================================
-- 2. TABLA: device_type_products
-- Productos típicos por tipo de dispositivo
-- (para predicción de necesidades de stock)
-- =====================================================

CREATE TABLE IF NOT EXISTS device_type_products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    device_type_id UUID NOT NULL REFERENCES device_types(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES inventory_products(id) ON DELETE RESTRICT,
    
    typical_quantity_per_service DECIMAL(10,3) NOT NULL DEFAULT 1,
    unit VARCHAR(20) NOT NULL DEFAULT 'unit',
    
    is_primary BOOLEAN DEFAULT true,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    UNIQUE(device_type_id, product_id)
);

-- Índices
CREATE INDEX IF NOT EXISTS idx_device_type_products_type ON device_type_products(device_type_id);
CREATE INDEX IF NOT EXISTS idx_device_type_products_product ON device_type_products(product_id);

-- RLS
ALTER TABLE device_type_products ENABLE ROW LEVEL SECURITY;

-- Admins: CRUD completo
DROP POLICY IF EXISTS "admin_device_type_products" ON device_type_products;
CREATE POLICY "admin_device_type_products" ON device_type_products
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM user_profiles 
            WHERE id = auth.uid() AND role IN ('company_admin', 'global_admin')
        )
    );

-- Técnicos: solo lectura
DROP POLICY IF EXISTS "technician_read_device_type_products" ON device_type_products;
CREATE POLICY "technician_read_device_type_products" ON device_type_products
    FOR SELECT TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM user_profiles 
            WHERE id = auth.uid() AND role = 'technician'
        )
    );

-- =====================================================
-- COMENTARIOS
-- =====================================================

COMMENT ON TABLE stock_requests IS 'Solicitudes de productos de técnicos. Al aprobarse, se genera transferencia automática.';
COMMENT ON TABLE device_type_products IS 'Productos típicos asociados a cada tipo de dispositivo. Usado para predicción de necesidades de stock.';