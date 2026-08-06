-- Fix device_types RLS policy to allow viewing global device types (company_id IS NULL)
-- and company-specific device types

-- Drop existing policy
DROP POLICY IF EXISTS "company_users_device_types" ON device_types;

-- Create new policy that allows:
-- 1. Global device types (company_id IS NULL)
-- 2. Company-specific device types (company_id = user's company_id)
CREATE POLICY "company_users_device_types" ON device_types
    FOR ALL TO authenticated
    USING (
        company_id IS NULL 
        OR company_id IN (SELECT company_id FROM user_profiles WHERE id = auth.uid())
    );

-- Verify the policy was created
SELECT 
    schemaname,
    tablename,
    policyname,
    permissive,
    roles,
    cmd,
    qual
FROM pg_policies
WHERE tablename = 'device_types'
AND policyname = 'company_users_device_types';
