-- Fix RLS policies to allow updating signature_url for technicians
-- This script ensures company admins can update technician signatures

-- Drop existing problematic policies if they exist
DROP POLICY IF EXISTS "Company admins can update their technicians" ON user_profiles;

-- Create a function to check if user is company admin
CREATE OR REPLACE FUNCTION is_company_admin_for_user(target_user_id UUID)
RETURNS BOOLEAN AS $$
DECLARE
  current_user_company_id UUID;
  current_user_role TEXT;
  target_user_company_id UUID;
BEGIN
  -- Get current user's company_id and role
  SELECT company_id, role INTO current_user_company_id, current_user_role
  FROM user_profiles
  WHERE id = auth.uid();
  
  -- Get target user's company_id
  SELECT company_id INTO target_user_company_id
  FROM user_profiles
  WHERE id = target_user_id;
  
  -- Check if current user is company_admin or global_admin and in same company
  RETURN (
    (current_user_role = 'company_admin' AND current_user_company_id = target_user_company_id)
    OR current_user_role = 'global_admin'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create policy to allow company admins to update technicians in their company
CREATE POLICY "Company admins can update their technicians"
ON user_profiles
FOR UPDATE
TO authenticated
USING (
  is_company_admin_for_user(id)
)
WITH CHECK (
  is_company_admin_for_user(id)
);

-- Ensure the policy allows updating all fields including signature_url
COMMENT ON POLICY "Company admins can update their technicians" ON user_profiles IS 
'Allows company admins to update technician profiles including signature_url in their company';
