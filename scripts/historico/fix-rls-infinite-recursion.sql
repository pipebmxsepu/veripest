-- Fix infinite recursion in user_profiles RLS policies
-- This script removes the problematic policies and creates new ones without recursion

-- Step 1: Drop all existing policies on user_profiles
DROP POLICY IF EXISTS "Allow authenticated users to read profiles" ON user_profiles;
DROP POLICY IF EXISTS "Allow authenticated users to insert profiles" ON user_profiles;
DROP POLICY IF EXISTS "Allow authenticated users to update own profile" ON user_profiles;
DROP POLICY IF EXISTS "Users can view own profile" ON user_profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON user_profiles;
DROP POLICY IF EXISTS "Global admins can view all profiles" ON user_profiles;
DROP POLICY IF EXISTS "Global admins can insert profiles" ON user_profiles;
DROP POLICY IF EXISTS "Global admins can update all profiles" ON user_profiles;
DROP POLICY IF EXISTS "Global admins can delete profiles" ON user_profiles;

-- Step 2: Create a function to check if user is global admin (without recursion)
-- This function uses SECURITY DEFINER to bypass RLS
CREATE OR REPLACE FUNCTION is_global_admin(user_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  user_role text;
BEGIN
  SELECT role INTO user_role
  FROM user_profiles
  WHERE id = user_id;
  
  RETURN user_role = 'global_admin';
END;
$$;

-- Step 3: Create new policies without recursion

-- Policy 1: Users can view their own profile
CREATE POLICY "Users can view own profile"
ON user_profiles
FOR SELECT
TO public
USING (auth.uid() = id);

-- Policy 2: Global admins can view all profiles (using the function)
CREATE POLICY "Global admins can view all profiles"
ON user_profiles
FOR SELECT
TO public
USING (is_global_admin(auth.uid()));

-- Policy 3: Users can update their own profile
CREATE POLICY "Users can update own profile"
ON user_profiles
FOR UPDATE
TO public
USING (auth.uid() = id);

-- Policy 4: Global admins can update all profiles (using the function)
CREATE POLICY "Global admins can update all profiles"
ON user_profiles
FOR UPDATE
TO public
USING (is_global_admin(auth.uid()));

-- Policy 5: Authenticated users can insert their own profile
CREATE POLICY "Users can insert own profile"
ON user_profiles
FOR INSERT
TO public
WITH CHECK (auth.uid() = id);

-- Policy 6: Global admins can insert any profile (using the function)
CREATE POLICY "Global admins can insert profiles"
ON user_profiles
FOR INSERT
TO public
WITH CHECK (is_global_admin(auth.uid()));

-- Policy 7: Global admins can delete profiles (using the function)
CREATE POLICY "Global admins can delete profiles"
ON user_profiles
FOR DELETE
TO public
USING (is_global_admin(auth.uid()));

-- Step 4: Verify the new policies
SELECT 
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd
FROM pg_policies
WHERE tablename = 'user_profiles'
ORDER BY cmd, policyname;
