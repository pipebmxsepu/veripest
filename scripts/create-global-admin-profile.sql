-- Create profile for global admin user
-- This script creates the user_profiles entry for the global admin

-- Insert global admin profile
INSERT INTO user_profiles (
  id,
  full_name,
  role,
  company_id,
  is_active,
  created_at,
  updated_at
)
VALUES (
  '2ce47b2c-9434-41ee-bb7e-e01733ab8862', -- Your user ID from auth.users
  'Felipe Sepulveda', -- Change this to your actual name
  'global_admin',
  NULL, -- Global admin doesn't belong to a company
  true,
  NOW(),
  NOW()
)
ON CONFLICT (id) DO UPDATE SET
  role = 'global_admin',
  is_active = true,
  updated_at = NOW();

-- Verify the profile was created
SELECT 
  up.id,
  up.full_name,
  up.role,
  up.company_id,
  up.is_active,
  u.email
FROM user_profiles up
JOIN auth.users u ON up.id = u.id
WHERE u.email = 'sepujimenez.dev@gmail.com';
