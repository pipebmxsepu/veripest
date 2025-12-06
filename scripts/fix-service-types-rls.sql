-- Fix RLS policies for service_types table

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Users can view service types from their company" ON service_types;
DROP POLICY IF EXISTS "Users can insert service types for their company" ON service_types;
DROP POLICY IF EXISTS "Users can update service types from their company" ON service_types;
DROP POLICY IF EXISTS "Users can delete service types from their company" ON service_types;

-- Enable RLS
ALTER TABLE service_types ENABLE ROW LEVEL SECURITY;

-- Create new policies
CREATE POLICY "Users can view service types from their company"
ON service_types FOR SELECT
TO authenticated
USING (
  company_id IN (
    SELECT company_id 
    FROM user_profiles 
    WHERE id = auth.uid()
  )
);

CREATE POLICY "Users can insert service types for their company"
ON service_types FOR INSERT
TO authenticated
WITH CHECK (
  company_id IN (
    SELECT company_id 
    FROM user_profiles 
    WHERE id = auth.uid()
  )
);

CREATE POLICY "Users can update service types from their company"
ON service_types FOR UPDATE
TO authenticated
USING (
  company_id IN (
    SELECT company_id 
    FROM user_profiles 
    WHERE id = auth.uid()
  )
);

CREATE POLICY "Users can delete service types from their company"
ON service_types FOR DELETE
TO authenticated
USING (
  company_id IN (
    SELECT company_id 
    FROM user_profiles 
    WHERE id = auth.uid()
  )
);
