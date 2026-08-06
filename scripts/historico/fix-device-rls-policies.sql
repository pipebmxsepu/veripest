-- =====================================================
-- CORRECCIÓN DE POLÍTICAS RLS EN client_location_devices
-- Las políticas actuales usan user_profiles.user_id
-- pero la columna correcta es user_profiles.id
-- =====================================================

DROP POLICY IF EXISTS "Users can view devices from their company" ON client_location_devices;
CREATE POLICY "Users can view devices from their company" ON client_location_devices
  FOR SELECT USING (
    location_id IN (
      SELECT cl.id FROM client_locations cl
      JOIN clients c ON c.id = cl.client_id
      WHERE c.company_id = (SELECT company_id FROM user_profiles WHERE id = auth.uid())
    )
  );

DROP POLICY IF EXISTS "Users can insert devices in their company" ON client_location_devices;
CREATE POLICY "Users can insert devices in their company" ON client_location_devices
  FOR INSERT WITH CHECK (
    location_id IN (
      SELECT cl.id FROM client_locations cl
      JOIN clients c ON c.id = cl.client_id
      WHERE c.company_id = (SELECT company_id FROM user_profiles WHERE id = auth.uid())
    )
  );

DROP POLICY IF EXISTS "Users can update devices in their company" ON client_location_devices;
CREATE POLICY "Users can update devices in their company" ON client_location_devices
  FOR UPDATE USING (
    location_id IN (
      SELECT cl.id FROM client_locations cl
      JOIN clients c ON c.id = cl.client_id
      WHERE c.company_id = (SELECT company_id FROM user_profiles WHERE id = auth.uid())
    )
  );

DROP POLICY IF EXISTS "Users can delete devices in their company" ON client_location_devices;
CREATE POLICY "Users can delete devices in their company" ON client_location_devices
  FOR DELETE USING (
    location_id IN (
      SELECT cl.id FROM client_locations cl
      JOIN clients c ON c.id = cl.client_id
      WHERE c.company_id = (SELECT company_id FROM user_profiles WHERE id = auth.uid())
    )
  );
