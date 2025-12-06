-- Eliminar políticas existentes si existen
DROP POLICY IF EXISTS "Global admins can upload invoices" ON storage.objects;
DROP POLICY IF EXISTS "Global admins can view invoices" ON storage.objects;
DROP POLICY IF EXISTS "Global admins can delete invoices" ON storage.objects;

-- Crear el bucket si no existe
INSERT INTO storage.buckets (id, name, public)
VALUES ('invoices', 'invoices', false)
ON CONFLICT (id) DO NOTHING;

-- Crear políticas de storage para el bucket de facturas
CREATE POLICY "Global admins can upload invoices"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'invoices' 
  AND auth.uid() IN (
    SELECT user_id FROM user_roles WHERE role = 'admin'
  )
);

CREATE POLICY "Global admins can view invoices"
ON storage.objects FOR SELECT
USING (
  bucket_id = 'invoices' 
  AND auth.uid() IN (
    SELECT user_id FROM user_roles WHERE role = 'admin'
  )
);

CREATE POLICY "Global admins can delete invoices"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'invoices' 
  AND auth.uid() IN (
    SELECT user_id FROM user_roles WHERE role = 'admin'
  )
);
