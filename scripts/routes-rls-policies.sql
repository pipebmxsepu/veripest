-- Enable RLS (it's already enabled by default in Supabase)
ALTER TABLE routes ENABLE ROW LEVEL SECURITY;
ALTER TABLE route_locations ENABLE ROW LEVEL SECURITY;

-- Drop existing policies first (safe to re-run)
DROP POLICY IF EXISTS "Users can view their company routes" ON routes;
DROP POLICY IF EXISTS "Users can insert their company routes" ON routes;
DROP POLICY IF EXISTS "Users can update their company routes" ON routes;
DROP POLICY IF EXISTS "Users can delete their company routes" ON routes;

DROP POLICY IF EXISTS "Users can view their company route_locations" ON route_locations;
DROP POLICY IF EXISTS "Users can insert their company route_locations" ON route_locations;
DROP POLICY IF EXISTS "Users can update their company route_locations" ON route_locations;
DROP POLICY IF EXISTS "Users can delete their company route_locations" ON route_locations;

-- Routes policies
CREATE POLICY "Users can view their company routes" ON routes
  FOR SELECT USING (
    company_id IN (
      SELECT company_id FROM user_profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Users can insert their company routes" ON routes
  FOR INSERT WITH CHECK (
    company_id IN (
      SELECT company_id FROM user_profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Users can update their company routes" ON routes
  FOR UPDATE USING (
    company_id IN (
      SELECT company_id FROM user_profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Users can delete their company routes" ON routes
  FOR DELETE USING (
    company_id IN (
      SELECT company_id FROM user_profiles WHERE id = auth.uid()
    )
  );

-- Route locations policies (access via route's company)
CREATE POLICY "Users can view their company route_locations" ON route_locations
  FOR SELECT USING (
    route_id IN (
      SELECT id FROM routes WHERE company_id IN (
        SELECT company_id FROM user_profiles WHERE id = auth.uid()
      )
    )
  );

CREATE POLICY "Users can insert their company route_locations" ON route_locations
  FOR INSERT WITH CHECK (
    route_id IN (
      SELECT id FROM routes WHERE company_id IN (
        SELECT company_id FROM user_profiles WHERE id = auth.uid()
      )
    )
  );

CREATE POLICY "Users can update their company route_locations" ON route_locations
  FOR UPDATE USING (
    route_id IN (
      SELECT id FROM routes WHERE company_id IN (
        SELECT company_id FROM user_profiles WHERE id = auth.uid()
      )
    )
  );

CREATE POLICY "Users can delete their company route_locations" ON route_locations
  FOR DELETE USING (
    route_id IN (
      SELECT id FROM routes WHERE company_id IN (
        SELECT company_id FROM user_profiles WHERE id = auth.uid()
      )
    )
  );
