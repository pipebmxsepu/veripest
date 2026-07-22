-- Routes System: logical grouping of locations for optimized daily visits
-- Each route belongs to a company, can have an assigned technician and day

CREATE TABLE IF NOT EXISTS routes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  color VARCHAR(7) NOT NULL DEFAULT '#3b82f6',
  day_of_week INTEGER, -- 0=Sunday, 1=Monday, ..., 6=Saturday (null = flexible)
  technician_id UUID REFERENCES user_profiles(id) ON DELETE SET NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  optimized_order JSONB, -- cached optimized visit order: [{location_id, visit_order, estimated_minutes}]
  total_estimated_minutes INTEGER,
  total_distance_km DECIMAL(10,2),
  last_optimized_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  UNIQUE(company_id, name)
);

CREATE TABLE IF NOT EXISTS route_locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  route_id UUID NOT NULL REFERENCES routes(id) ON DELETE CASCADE,
  location_id UUID NOT NULL REFERENCES client_locations(id) ON DELETE CASCADE,
  visit_order INTEGER NOT NULL DEFAULT 0,
  estimated_travel_minutes INTEGER DEFAULT 0,
  estimated_service_minutes INTEGER DEFAULT 60,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  UNIQUE(route_id, location_id)
);

CREATE INDEX IF NOT EXISTS idx_routes_company ON routes(company_id, is_active);
CREATE INDEX IF NOT EXISTS idx_routes_technician ON routes(technician_id);
CREATE INDEX IF NOT EXISTS idx_route_locations_route ON route_locations(route_id);
CREATE INDEX IF NOT EXISTS idx_route_locations_location ON route_locations(location_id);

-- Add route_id to scheduled_services for tracking which route a service belongs to
ALTER TABLE scheduled_services ADD COLUMN IF NOT EXISTS route_id UUID REFERENCES routes(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_scheduled_services_route ON scheduled_services(route_id);

-- Function to auto-update updated_at
CREATE OR REPLACE FUNCTION update_routes_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_routes_updated_at ON routes;
CREATE TRIGGER trigger_routes_updated_at
  BEFORE UPDATE ON routes
  FOR EACH ROW EXECUTE FUNCTION update_routes_updated_at();
