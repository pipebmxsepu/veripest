-- Fix RLS policies to allow all company users to manage location services

-- Drop existing restrictive policies
DROP POLICY IF EXISTS "Company users can view their location services" ON client_location_services;
DROP POLICY IF EXISTS "Company admin can manage their location services" ON client_location_services;

-- Create new policy that allows SELECT for all company users
CREATE POLICY "Company users can view their location services" ON client_location_services 
FOR SELECT TO authenticated 
USING (
    EXISTS (
        SELECT 1 FROM client_locations cl
        JOIN clients c ON cl.client_id = c.id
        JOIN user_profiles p ON c.company_id = p.company_id
        WHERE cl.id = client_location_services.location_id 
        AND p.id = auth.uid()
    )
);

-- Allow INSERT/UPDATE/DELETE for all company users (not just admins)
CREATE POLICY "Company users can manage their location services" ON client_location_services 
FOR ALL TO authenticated 
USING (
    EXISTS (
        SELECT 1 FROM client_locations cl
        JOIN clients c ON cl.client_id = c.id
        JOIN user_profiles p ON c.company_id = p.company_id
        WHERE cl.id = client_location_services.location_id 
        AND p.id = auth.uid()
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM client_locations cl
        JOIN clients c ON cl.client_id = c.id
        JOIN user_profiles p ON c.company_id = p.company_id
        WHERE cl.id = client_location_services.location_id 
        AND p.id = auth.uid()
    )
);

COMMENT ON POLICY "Company users can manage their location services" ON client_location_services IS 
'Permite a todos los usuarios de la empresa (no solo admins) gestionar servicios de sus ubicaciones';
