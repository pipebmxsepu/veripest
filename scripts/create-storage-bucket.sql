-- Crear bucket para facturas en Supabase Storage
INSERT INTO storage.buckets (id, name, public)
VALUES ('invoices', 'invoices', true)
ON CONFLICT (id) DO NOTHING;

-- Política para permitir que los admins globales suban archivos
CREATE POLICY "Global admins can upload invoices" ON storage.objects
FOR INSERT WITH CHECK (
  bucket_id = 'invoices' AND
  auth.uid() IN (
    SELECT id FROM profiles WHERE role = 'global_admin'
  )
);

-- Política para permitir que los admins globales vean archivos
CREATE POLICY "Global admins can view invoices" ON storage.objects
FOR SELECT USING (
  bucket_id = 'invoices' AND
  auth.uid() IN (
    SELECT id FROM profiles WHERE role = 'global_admin'
  )
);

-- Política para permitir que los admins globales eliminen archivos
CREATE POLICY "Global admins can delete invoices" ON storage.objects
FOR DELETE USING (
  bucket_id = 'invoices' AND
  auth.uid() IN (
    SELECT id FROM profiles WHERE role = 'global_admin'
  )
);

-- Política para acceso público de lectura (para ver PDFs)
CREATE POLICY "Public can view invoices" ON storage.objects
FOR SELECT USING (bucket_id = 'invoices');
