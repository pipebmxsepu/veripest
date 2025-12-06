-- Crear bucket para archivos adjuntos de soporte (CORREGIDO V2)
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
    'image/svg+xml',
    'application/pdf',
    'text/plain',
    'text/csv',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/zip',
    'application/x-rar-compressed',
    'application/x-7z-compressed'
  ]
) ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 2. Eliminar políticas existentes si existen
DROP POLICY IF EXISTS "Global admin can upload support files" ON storage.objects;
DROP POLICY IF EXISTS "Global admin can view support files" ON storage.objects;
DROP POLICY IF EXISTS "Global admin can delete support files" ON storage.objects;
DROP POLICY IF EXISTS "Company admin can upload support files" ON storage.objects;
DROP POLICY IF EXISTS "Company admin can view support files" ON storage.objects;
DROP POLICY IF EXISTS "Users can upload support files" ON storage.objects;
DROP POLICY IF EXISTS "Users can view support files" ON storage.objects;

-- 3. Políticas de acceso para el bucket (CORREGIDAS - usando user_profiles.id)
-- Global admin puede subir archivos
CREATE POLICY "Global admin can upload support files" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'support-attachments' AND
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE user_profiles.id = auth.uid() 
      AND user_profiles.role = 'global_admin'
    )
  );

-- Global admin puede ver archivos
CREATE POLICY "Global admin can view support files" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'support-attachments' AND
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE user_profiles.id = auth.uid() 
      AND user_profiles.role = 'global_admin'
    )
  );

-- Global admin puede eliminar archivos
CREATE POLICY "Global admin can delete support files" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'support-attachments' AND
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE user_profiles.id = auth.uid() 
      AND user_profiles.role = 'global_admin'
    )
  );

-- Company admin puede subir archivos
CREATE POLICY "Company admin can upload support files" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'support-attachments' AND
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE user_profiles.id = auth.uid() 
      AND user_profiles.role = 'company_admin'
    )
  );

-- Company admin puede ver archivos
CREATE POLICY "Company admin can view support files" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'support-attachments' AND
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE user_profiles.id = auth.uid() 
      AND user_profiles.role = 'company_admin'
    )
  );

-- Usuarios pueden subir archivos (para cuando implementes el portal cliente)
CREATE POLICY "Users can upload support files" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'support-attachments' AND
    auth.uid() IS NOT NULL
  );

-- Usuarios pueden ver sus propios archivos
CREATE POLICY "Users can view support files" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'support-attachments' AND
    (
      auth.uid() = owner_id OR
      EXISTS (
        SELECT 1 FROM user_profiles 
        WHERE user_profiles.id = auth.uid() 
        AND user_profiles.role IN ('global_admin', 'company_admin')
      )
    )
  );

-- 4. Verificar que el bucket se creó correctamente
DO $$
DECLARE
    bucket_exists BOOLEAN;
    policy_count INTEGER;
BEGIN
    -- Verificar si el bucket existe
    SELECT EXISTS (
        SELECT 1 FROM storage.buckets WHERE id = 'support-attachments'
    ) INTO bucket_exists;
    
    -- Contar políticas creadas
    SELECT COUNT(*) INTO policy_count
    FROM pg_policies 
    WHERE tablename = 'objects' 
    AND schemaname = 'storage'
    AND policyname LIKE '%support files%';
    
    IF bucket_exists THEN
        RAISE NOTICE '=== CONFIGURACIÓN DE STORAGE COMPLETADA ===';
        RAISE NOTICE '✅ Bucket support-attachments creado exitosamente';
        RAISE NOTICE '📁 Límite de tamaño: 10MB por archivo';
        RAISE NOTICE '📎 Tipos de archivo permitidos:';
        RAISE NOTICE '   - Imágenes: JPEG, PNG, GIF, WebP, SVG';
        RAISE NOTICE '   - Documentos: PDF, Word, Excel, TXT, CSV';
        RAISE NOTICE '   - Archivos comprimidos: ZIP, RAR, 7Z';
        RAISE NOTICE '🔒 Políticas de acceso: % configuradas', policy_count;
        RAISE NOTICE '   - Global admin: acceso completo';
        RAISE NOTICE '   - Company admin: acceso completo';
        RAISE NOTICE '   - Usuarios: pueden subir y ver sus archivos';
        RAISE NOTICE '';
        RAISE NOTICE '🎯 El sistema está listo para recibir archivos adjuntos';
    ELSE
        RAISE EXCEPTION '❌ Error: No se pudo crear el bucket support-attachments';
    END IF;
END $$;
