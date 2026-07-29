-- =====================================================
-- FIX: RLS policy on technician_warehouse_stock
-- Agrega 'company_admin' al rol permitido para transferencias
-- =====================================================

DROP POLICY IF EXISTS "technician_own_warehouse" ON technician_warehouse_stock;

CREATE POLICY "technician_own_warehouse" ON technician_warehouse_stock
    FOR ALL TO authenticated
    USING (
        warehouse_id IN (
            SELECT id FROM technician_warehouses 
            WHERE technician_id = auth.uid()
        )
        OR EXISTS (
            SELECT 1 FROM user_profiles 
            WHERE id = auth.uid() AND role IN ('company_admin', 'admin', 'manager', 'global_admin')
        )
    );