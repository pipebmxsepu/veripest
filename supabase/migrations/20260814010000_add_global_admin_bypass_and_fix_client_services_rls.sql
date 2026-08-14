-- Mismo patron que expenses_global_admin: estas tablas solo tenian
-- policies scopeadas a company_id = user_profiles.company_id del usuario
-- actual. Un global_admin tiene company_id NULL, y NULL = NULL evalua a
-- NULL (no true) en SQL, asi que estas consultas siempre devolvian 0
-- filas para el admin global, sin ningun error visible.
CREATE POLICY "expense_categories_global_admin" ON expense_categories
  FOR ALL USING (is_global_admin()) WITH CHECK (is_global_admin());

CREATE POLICY "expense_items_global_admin" ON expense_items
  FOR ALL USING (is_global_admin()) WITH CHECK (is_global_admin());

CREATE POLICY "financial_income_reminders_global_admin" ON financial_income_reminders
  FOR ALL USING (is_global_admin()) WITH CHECK (is_global_admin());

CREATE POLICY "gps_anomalies_global_admin" ON gps_anomalies
  FOR ALL USING (is_global_admin()) WITH CHECK (is_global_admin());

CREATE POLICY "route_locations_global_admin" ON route_locations
  FOR ALL USING (is_global_admin()) WITH CHECK (is_global_admin());

CREATE POLICY "suppliers_global_admin" ON suppliers
  FOR ALL USING (is_global_admin()) WITH CHECK (is_global_admin());

CREATE POLICY "technician_absences_global_admin" ON technician_absences
  FOR ALL USING (is_global_admin()) WITH CHECK (is_global_admin());

CREATE POLICY "technician_availability_global_admin" ON technician_availability
  FOR ALL USING (is_global_admin()) WITH CHECK (is_global_admin());

CREATE POLICY "technician_certifications_global_admin" ON technician_certifications
  FOR ALL USING (is_global_admin()) WITH CHECK (is_global_admin());

CREATE POLICY "technician_performance_global_admin" ON technician_performance
  FOR ALL USING (is_global_admin()) WITH CHECK (is_global_admin());

CREATE POLICY "technician_specialties_global_admin" ON technician_specialties
  FOR ALL USING (is_global_admin()) WITH CHECK (is_global_admin());

CREATE POLICY "service_execution_route_global_admin" ON service_execution_route
  FOR ALL USING (is_global_admin()) WITH CHECK (is_global_admin());

CREATE POLICY "device_inspection_gps_global_admin" ON device_inspection_gps
  FOR ALL USING (is_global_admin()) WITH CHECK (is_global_admin());

CREATE POLICY "notifications_global_admin" ON notifications
  FOR ALL USING (is_global_admin()) WITH CHECK (is_global_admin());

-- client_services tenia RLS activado pero CERO policies -- eso bloquea a
-- TODOS los usuarios (no solo al admin global), pese a que
-- upcoming-services.tsx si consulta esta tabla. Se agregan las policies
-- que le faltaban, en el mismo patron usado en clients/client_locations
-- (via clients.company_id, ya que client_services no tiene company_id
-- propio) mas el bypass de admin global.
CREATE POLICY "client_services_company_isolation" ON client_services
  FOR ALL USING (
    client_id IN (
      SELECT id FROM clients WHERE company_id = (
        SELECT company_id FROM user_profiles WHERE id = auth.uid()
      )
    )
  )
  WITH CHECK (
    client_id IN (
      SELECT id FROM clients WHERE company_id = (
        SELECT company_id FROM user_profiles WHERE id = auth.uid()
      )
    )
  );

CREATE POLICY "client_services_global_admin" ON client_services
  FOR ALL USING (is_global_admin()) WITH CHECK (is_global_admin());
