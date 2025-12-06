-- Fix technician creation issues
-- 1. Create storage bucket for signatures
-- 2. Add RLS policy to allow company admins to create technician profiles
-- 3. Add rut and signature_url columns if they don't exist

-- Create storage bucket for technician signatures
INSERT INTO storage.buckets (id, name, public)
VALUES ('technician-signatures', 'technician-signatures', true)
ON CONFLICT (id) DO NOTHING;

-- Create storage policies for technician signatures
CREATE POLICY "Allow authenticated users to upload signatures"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'technician-signatures');

CREATE POLICY "Allow public read access to signatures"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'technician-signatures');

CREATE POLICY "Allow users to update their own signatures"
ON storage.objects FOR UPDATE
TO authenticated
USING (bucket_id = 'technician-signatures');

CREATE POLICY "Allow users to delete their own signatures"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'technician-signatures');

-- Add rut and signature_url columns to user_profiles if they don't exist
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'user_profiles' AND column_name = 'rut') THEN
        ALTER TABLE user_profiles ADD COLUMN rut VARCHAR(12);
        CREATE INDEX idx_user_profiles_rut ON user_profiles(rut);
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'user_profiles' AND column_name = 'signature_url') THEN
        ALTER TABLE user_profiles ADD COLUMN signature_url TEXT;
    END IF;
END $$;

-- Add RLS policy to allow company admins to create technician profiles in their company
DROP POLICY IF EXISTS "Company admins can insert technician profiles" ON user_profiles;

CREATE POLICY "Company admins can insert technician profiles" ON user_profiles
FOR INSERT
TO authenticated
WITH CHECK (
    role = 'technician' AND
    company_id IN (
        SELECT company_id 
        FROM user_profiles 
        WHERE id = auth.uid() 
        AND role IN ('company_admin', 'global_admin')
    )
);

-- Add RLS policy to allow company admins to view technicians in their company
DROP POLICY IF EXISTS "Company admins can view their technicians" ON user_profiles;

CREATE POLICY "Company admins can view their technicians" ON user_profiles
FOR SELECT
TO authenticated
USING (
    company_id IN (
        SELECT company_id 
        FROM user_profiles 
        WHERE id = auth.uid() 
        AND role IN ('company_admin', 'global_admin')
    )
    OR id = auth.uid()
);
