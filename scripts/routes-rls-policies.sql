-- RLS POLICIES FOR ROUTES SYSTEM
-- Run this after create-routes-system.sql

-- =====================================================
-- ROUTES
-- =====================================================
ALTER TABLE routes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their company routes" ON routes;
DROP POLICY IF EXISTS "Users can insert their company routes" ON routes;
DROP POLICY IF EXISTS "Users can update their company routes" ON routes;
DROP POLICY IF EXISTS "Users can delete their company routes" ON routes;

CREATE POLICY "Users can view their company routes" ON routes
  FOR SELECT USING (
    company_id IN (SELECT company_id FROM user_profiles WHERE id = auth.uid())
  );

CREATE POLICY "Users can insert their company routes" ON routes
  FOR INSERT WITH CHECK (
    company_id IN (SELECT company_id FROM user_profiles WHERE id = auth.uid())
  );

CREATE POLICY "Users can update their company routes" ON routes
  FOR UPDATE USING (
    company_id IN (SELECT company_id FROM user_profiles WHERE id = auth.uid())
  );

CREATE POLICY "Users can delete their company routes" ON routes
  FOR DELETE USING (
    company_id IN (SELECT company_id FROM user_profiles WHERE id = auth.uid())
  );

-- =====================================================
-- ROUTE LOCATIONS
-- =====================================================
ALTER TABLE route_locations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their company route_locations" ON route_locations;
DROP POLICY IF EXISTS "Users can insert their company route_locations" ON route_locations;
DROP POLICY IF EXISTS "Users can update their company route_locations" ON route_locations;
DROP POLICY IF EXISTS "Users can delete their company route_locations" ON route_locations;

CREATE POLICY "Users can view their company route_locations" ON route_locations
  FOR SELECT USING (
    route_id IN (SELECT id FROM routes WHERE company_id IN (SELECT company_id FROM user_profiles WHERE id = auth.uid()))
  );

CREATE POLICY "Users can insert their company route_locations" ON route_locations
  FOR INSERT WITH CHECK (
    route_id IN (SELECT id FROM routes WHERE company_id IN (SELECT company_id FROM user_profiles WHERE id = auth.uid()))
  );

CREATE POLICY "Users can update their company route_locations" ON route_locations
  FOR UPDATE USING (
    route_id IN (SELECT id FROM routes WHERE company_id IN (SELECT company_id FROM user_profiles WHERE id = auth.uid()))
  );

CREATE POLICY "Users can delete their company route_locations" ON route_locations
  FOR DELETE USING (
    route_id IN (SELECT id FROM routes WHERE company_id IN (SELECT company_id FROM user_profiles WHERE id = auth.uid()))
  );

-- =====================================================
-- SCHEDULED SERVICES (fix broken policies using 'profiles' table)
-- =====================================================
ALTER TABLE scheduled_services ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Company admin can manage their scheduled_services" ON scheduled_services;
DROP POLICY IF EXISTS "company_users_scheduled_services" ON scheduled_services;
DROP POLICY IF EXISTS "technician_assigned_services" ON scheduled_services;
DROP POLICY IF EXISTS "Technician can view their scheduled_services" ON scheduled_services;

-- Company users can manage their company's scheduled_services
CREATE POLICY "company_users_scheduled_services" ON scheduled_services
    FOR ALL TO authenticated
    USING (
        company_id IN (SELECT company_id FROM user_profiles WHERE id = auth.uid())
    )
    WITH CHECK (
        company_id IN (SELECT company_id FROM user_profiles WHERE id = auth.uid())
    );

-- Technicians can view their assigned services
CREATE POLICY "technician_view_assigned_services" ON scheduled_services
    FOR SELECT TO authenticated
    USING (
        technician_id = auth.uid() AND
        company_id IN (SELECT company_id FROM user_profiles WHERE id = auth.uid())
    );
