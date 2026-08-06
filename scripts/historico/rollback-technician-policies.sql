-- Rollback problematic RLS policies that are causing recursion
-- This will restore access to user profiles

-- Drop the problematic policies
DROP POLICY IF EXISTS "Company admins can view their technicians" ON user_profiles;
DROP POLICY IF EXISTS "Company admins can insert technician profiles" ON user_profiles;

-- Recreate a simpler policy for company admins to insert technicians
-- This policy doesn't cause recursion because it only checks the role being inserted
CREATE POLICY "Company admins can insert technician profiles" ON user_profiles
FOR INSERT
TO authenticated
WITH CHECK (
    role = 'technician' AND
    EXISTS (
        SELECT 1 FROM user_profiles up
        WHERE up.id = auth.uid() 
        AND up.role IN ('company_admin', 'global_admin')
        AND (up.company_id = company_id OR up.role = 'global_admin')
    )
);

-- Add policy for company admins to view technicians without recursion
-- Using a function with SECURITY DEFINER to avoid recursion
CREATE OR REPLACE FUNCTION get_user_company_id(user_id UUID)
RETURNS UUID
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
    SELECT company_id FROM user_profiles WHERE id = user_id LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION get_user_role(user_id UUID)
RETURNS TEXT
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
    SELECT role FROM user_profiles WHERE id = user_id LIMIT 1;
$$;

-- Now create the policy using these functions to avoid recursion
CREATE POLICY "Company admins can view company technicians" ON user_profiles
FOR SELECT
TO authenticated
USING (
    id = auth.uid() -- Users can always see their own profile
    OR get_user_role(auth.uid()) = 'global_admin' -- Global admins see everything
    OR (
        get_user_role(auth.uid()) = 'company_admin' 
        AND company_id = get_user_company_id(auth.uid())
    ) -- Company admins see their company's users
);
