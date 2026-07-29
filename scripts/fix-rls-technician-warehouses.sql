-- =====================================================
-- FIX: RLS policies for technician_warehouses
-- Las políticas dinámicas del script original pueden 
-- no haberse creado correctamente.
-- =====================================================

-- Eliminar políticas existentes (si las hay)
DO $$
DECLARE
    pol RECORD;
BEGIN
    FOR pol IN 
        SELECT policyname FROM pg_policies 
        WHERE tablename = 'technician_warehouses'
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS "%I" ON technician_warehouses', pol.policyname);
    END LOOP;
END $$;

-- Habilitar RLS
ALTER TABLE technician_warehouses ENABLE ROW LEVEL SECURITY;

-- Policy: company_admin y global_admin ven todo
CREATE POLICY "technician_warehouses_admin_all" ON technician_warehouses
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM user_profiles 
            WHERE id = auth.uid() AND role IN ('company_admin', 'global_admin')
        )
    );

-- Policy: technicians ven solo su propia bodega
CREATE POLICY "technician_warehouses_own" ON technician_warehouses
    FOR SELECT TO authenticated
    USING (
        technician_id = auth.uid()
    );