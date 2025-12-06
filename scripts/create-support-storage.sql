-- Crear bucket para archivos adjuntos de soporte
-- Ejecutar en Supabase SQL Editor

-- 1. Crear bucket para archivos de soporte
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'support-attachments',
  'support-attachments',
  true,
  10485760, -- 10MB límite
  ARRAY[
    'image/jpeg',
    'image/png',
    'image/gif',
    'image/webp',
    'application/pdf',
    'text/plain',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/zip',
    'application/x-rar-compressed'
  ]
) ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 2. Políticas de acceso para el bucket
CREATE POLICY "Global admin can upload support files" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'support-attachments' AND
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE user_id = auth.uid() 
      AND role = 'global_admin'
    )
  );

CREATE POLICY "Global admin can view support files" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'support-attachments' AND
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE user_id = auth.uid() 
      AND role = 'global_admin'
    )
  );

CREATE POLICY "Company admin can upload support files" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'support-attachments' AND
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE user_id = auth.uid() 
      AND role = 'company_admin'
    )
  );

CREATE POLICY "Company admin can view support files" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'support-attachments' AND
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE user_id = auth.uid() 
      AND role = 'company_admin'
    )
  );

-- 3. Verificar que el bucket se creó correctamente
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM storage.buckets WHERE id = 'support-attachments') THEN
        RAISE NOTICE 'Bucket support-attachments creado exitosamente';
        RAISE NOTICE 'Límite de tamaño: 10MB';
        RAISE NOTICE 'Tipos de archivo permitidos: imágenes, PDF, documentos, archivos comprimidos';
        RAISE NOTICE 'Políticas de acceso configuradas para admin global y company admin';
    ELSE
        RAISE EXCEPTION 'Error: No se pudo crear el bucket support-attachments';
    END IF;
END $$;
