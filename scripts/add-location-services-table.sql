-- Create table to store services available at each location
CREATE TABLE IF NOT EXISTS client_location_services (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    location_id UUID REFERENCES client_locations(id) ON DELETE CASCADE,
    service_category VARCHAR(50) NOT NULL CHECK (service_category IN ('desratizacion', 'desinsectacion', 'higienizado', 'sanitizado')),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(location_id, service_category)
);

-- Index for faster queries
CREATE INDEX IF NOT EXISTS idx_location_services_location ON client_location_services(location_id);
CREATE INDEX IF NOT EXISTS idx_location_services_active ON client_location_services(is_active);

-- RLS Policies
ALTER TABLE client_location_services ENABLE ROW LEVEL SECURITY;

-- Added DROP POLICY IF EXISTS to prevent duplicate policy errors
DROP POLICY IF EXISTS "Global admin can manage all location services" ON client_location_services;
CREATE POLICY "Global admin can manage all location services" ON client_location_services 
FOR ALL TO authenticated 
USING (
    EXISTS (SELECT 1 FROM user_profiles WHERE user_profiles.id = auth.uid() AND user_profiles.role = 'global_admin')
);

DROP POLICY IF EXISTS "Company users can view their location services" ON client_location_services;
CREATE POLICY "Company users can view their location services" ON client_location_services 
FOR SELECT TO authenticated 
USING (
    EXISTS (
        SELECT 1 FROM client_locations cl
        JOIN company_clients cc ON cl.client_id = cc.id
        JOIN user_profiles p ON cc.company_id = p.company_id
        WHERE cl.id = client_location_services.location_id 
        AND p.id = auth.uid()
    )
);

DROP POLICY IF EXISTS "Company admin can manage their location services" ON client_location_services;
CREATE POLICY "Company admin can manage their location services" ON client_location_services 
FOR ALL TO authenticated 
USING (
    EXISTS (
        SELECT 1 FROM client_locations cl
        JOIN company_clients cc ON cl.client_id = cc.id
        JOIN user_profiles p ON cc.company_id = p.company_id
        WHERE cl.id = client_location_services.location_id 
        AND p.id = auth.uid()
        AND p.role = 'company_admin'
    )
);

COMMENT ON TABLE client_location_services IS 'Servicios disponibles en cada sede del cliente';
