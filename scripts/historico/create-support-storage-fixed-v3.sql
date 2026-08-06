-- Script para crear storage de soporte y datos adicionales (V3 - CORREGIDO)
-- Ejecutar en Supabase SQL Editor

-- =====================================================
-- 1. CREAR BUCKET DE STORAGE PARA ARCHIVOS DE SOPORTE
-- =====================================================

-- Crear bucket si no existe
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
SELECT 
    'support-attachments',
    'support-attachments',
    true,
    10485760, -- 10MB en bytes
    ARRAY[
        'image/jpeg',
        'image/jpg', 
        'image/png',
        'image/gif',
        'image/webp',
        'image/svg+xml',
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'text/plain',
        'text/csv',
        'application/zip',
        'application/x-rar-compressed',
        'application/x-7z-compressed'
    ]
WHERE NOT EXISTS (
    SELECT 1 FROM storage.buckets WHERE id = 'support-attachments'
);

-- =====================================================
-- 2. CONFIGURAR POLÍTICAS DE STORAGE
-- =====================================================

-- Política para ver archivos (usuarios autenticados)
DROP POLICY IF EXISTS "Users can view support attachments" ON storage.objects;
CREATE POLICY "Users can view support attachments"
    ON storage.objects FOR SELECT
    USING (
        bucket_id = 'support-attachments' 
        AND auth.uid() IS NOT NULL
    );

-- Política para subir archivos (usuarios autenticados)
DROP POLICY IF EXISTS "Users can upload support attachments" ON storage.objects;
CREATE POLICY "Users can upload support attachments"
    ON storage.objects FOR INSERT
    WITH CHECK (
        bucket_id = 'support-attachments' 
        AND auth.uid() IS NOT NULL
        AND (storage.foldername(name))[1] = 'support'
    );

-- Política para actualizar archivos (usuarios autenticados)
DROP POLICY IF EXISTS "Users can update support attachments" ON storage.objects;
CREATE POLICY "Users can update support attachments"
    ON storage.objects FOR UPDATE
    USING (
        bucket_id = 'support-attachments' 
        AND auth.uid() IS NOT NULL
    );

-- Política para eliminar archivos (usuarios autenticados)
DROP POLICY IF EXISTS "Users can delete support attachments" ON storage.objects;
CREATE POLICY "Users can delete support attachments"
    ON storage.objects FOR DELETE
    USING (
        bucket_id = 'support-attachments' 
        AND auth.uid() IS NOT NULL
    );

-- =====================================================
-- 3. INSERTAR TICKETS ADICIONALES DE EJEMPLO (CORREGIDO)
-- =====================================================

-- Insertar ticket con categoría válida (technical en lugar de account)
INSERT INTO support_tickets (
    title,
    subject,
    description,
    priority,
    status,
    category,
    user_name,
    user_email,
    company_name,
    metadata
)
SELECT 
    'No puedo acceder a mi cuenta',
    'No puedo acceder a mi cuenta',
    'He olvidado mi contraseña y el enlace de recuperación no llega a mi correo. Necesito ayuda urgente para acceder a mi cuenta.',
    'high',
    'open',
    'technical', -- Cambiado de 'account' a 'technical'
    'Ana Martínez',
    'ana.martinez@empresa4.com',
    'Empresa Demo 4',
    '{"last_login": "2024-01-10T14:30:00Z", "issue_type": "password_recovery", "email_verified": true}'::jsonb
WHERE NOT EXISTS (
    SELECT 1 FROM support_tickets 
    WHERE user_email = 'ana.martinez@empresa4.com' 
    AND title ILIKE '%acceder%cuenta%'
);

-- Insertar ticket de rendimiento
INSERT INTO support_tickets (
    title,
    subject,
    description,
    priority,
    status,
    category,
    user_name,
    user_email,
    company_name,
    metadata
)
SELECT 
    'La aplicación va muy lenta',
    'La aplicación va muy lenta',
    'Desde hace una semana la aplicación web tarda mucho en cargar. Los reportes que antes se generaban en segundos ahora toman varios minutos.',
    'medium',
    'open',
    'technical',
    'Roberto Silva',
    'roberto.silva@empresa5.com',
    'Empresa Demo 5',
    '{"browser": "Chrome 118", "connection_speed": "100Mbps", "location": "Santiago, Chile"}'::jsonb
WHERE NOT EXISTS (
    SELECT 1 FROM support_tickets 
    WHERE user_email = 'roberto.silva@empresa5.com' 
    AND title ILIKE '%lenta%'
);

-- Insertar ticket de integración
INSERT INTO support_tickets (
    title,
    subject,
    description,
    priority,
    status,
    category,
    user_name,
    user_email,
    company_name,
    metadata
)
SELECT 
    'Error en integración con API externa',
    'Error en integración con API externa',
    'Estamos teniendo problemas para conectar nuestra aplicación con la API de terceros. Los datos no se sincronizan correctamente.',
    'urgent',
    'in_progress',
    'technical',
    'Patricia López',
    'patricia.lopez@empresa6.com',
    'Empresa Demo 6',
    '{"api_endpoint": "https://api.external.com/v1", "error_code": "CONN_TIMEOUT", "last_successful_sync": "2024-01-08T10:15:00Z"}'::jsonb
WHERE NOT EXISTS (
    SELECT 1 FROM support_tickets 
    WHERE user_email = 'patricia.lopez@empresa6.com' 
    AND title ILIKE '%integración%API%'
);

-- =====================================================
-- 4. INSERTAR RESPUESTAS ADICIONALES
-- =====================================================

-- Respuesta para el ticket de acceso a cuenta
INSERT INTO support_ticket_responses (
    ticket_id,
    message,
    author_name,
    author_email,
    response_type,
    is_internal
)
SELECT 
    st.id,
    'Hemos verificado tu cuenta y hemos reenviado el enlace de recuperación de contraseña a tu correo electrónico. Por favor revisa también tu carpeta de spam. Si el problema persiste, podemos hacer un reset manual de tu contraseña.',
    'Soporte Técnico VeriPest',
    'soporte@veripest.com',
    'admin_response',
    false
FROM support_tickets st
WHERE st.user_email = 'ana.martinez@empresa4.com'
AND st.title ILIKE '%acceder%cuenta%'
AND NOT EXISTS (
    SELECT 1 FROM support_ticket_responses str
    WHERE str.ticket_id = st.id
    AND str.response_type = 'admin_response'
);

-- Respuesta para el ticket de rendimiento
INSERT INTO support_ticket_responses (
    ticket_id,
    message,
    author_name,
    author_email,
    response_type,
    is_internal
)
SELECT 
    st.id,
    'Hemos identificado un problema de rendimiento en nuestros servidores que afecta la generación de reportes. Nuestro equipo de infraestructura está trabajando en una solución. Estimamos que estará resuelto en las próximas 24 horas.',
    'Equipo de Infraestructura',
    'infraestructura@veripest.com',
    'admin_response',
    false
FROM support_tickets st
WHERE st.user_email = 'roberto.silva@empresa5.com'
AND st.title ILIKE '%lenta%'
AND NOT EXISTS (
    SELECT 1 FROM support_ticket_responses str
    WHERE str.ticket_id = st.id
    AND str.response_type = 'admin_response'
);

-- =====================================================
-- 5. VERIFICACIÓN FINAL DEL STORAGE
-- =====================================================

DO $$
DECLARE
    bucket_exists BOOLEAN;
    policies_count INTEGER;
    total_tickets INTEGER;
    storage_policies_count INTEGER;
BEGIN
    -- Verificar bucket
    SELECT EXISTS(
        SELECT 1 FROM storage.buckets WHERE id = 'support-attachments'
    ) INTO bucket_exists;
    
    -- Contar políticas de tablas
    SELECT COUNT(*) INTO policies_count
    FROM pg_policies 
    WHERE tablename IN ('support_tickets', 'support_ticket_responses', 'support_attachments');
    
    -- Contar políticas de storage
    SELECT COUNT(*) INTO storage_policies_count
    FROM pg_policies 
    WHERE tablename = 'objects' AND schemaname = 'storage';
    
    -- Contar tickets totales
    SELECT COUNT(*) INTO total_tickets FROM support_tickets;
    
    RAISE NOTICE '=== VERIFICACIÓN DEL STORAGE DE SOPORTE V3 ===';
    RAISE NOTICE '';
    RAISE NOTICE '📦 STORAGE:';
    RAISE NOTICE '- Bucket creado: %', CASE WHEN bucket_exists THEN '✅ Sí' ELSE '❌ No' END;
    RAISE NOTICE '- Políticas de storage: %', storage_policies_count;
    RAISE NOTICE '';
    RAISE NOTICE '📊 BASE DE DATOS:';
    RAISE NOTICE '- Total de tickets: %', total_tickets;
    RAISE NOTICE '- Políticas de tablas: %', policies_count;
    RAISE NOTICE '';
    
    IF bucket_exists AND storage_policies_count >= 4 AND total_tickets >= 5 THEN
        RAISE NOTICE '✅ STORAGE DE SOPORTE CONFIGURADO EXITOSAMENTE';
        RAISE NOTICE '';
        RAISE NOTICE '🚀 FUNCIONALIDADES DISPONIBLES:';
        RAISE NOTICE '- ✅ Bucket de archivos adjuntos (10MB máximo)';
        RAISE NOTICE '- ✅ Políticas de seguridad para upload/download';
        RAISE NOTICE '- ✅ Tipos de archivo permitidos configurados';
        RAISE NOTICE '- ✅ Tickets de ejemplo con diferentes categorías';
        RAISE NOTICE '- ✅ Respuestas de ejemplo del equipo de soporte';
        RAISE NOTICE '';
        RAISE NOTICE '📁 TIPOS DE ARCHIVO SOPORTADOS:';
        RAISE NOTICE '- Imágenes: JPG, PNG, GIF, WebP, SVG';
        RAISE NOTICE '- Documentos: PDF, Word, Excel, TXT, CSV';
        RAISE NOTICE '- Archivos: ZIP, RAR, 7Z';
        RAISE NOTICE '';
        RAISE NOTICE '🌐 ACCESO: /admin/support';
        RAISE NOTICE '';
        RAISE NOTICE '📋 PRÓXIMOS PASOS:';
        RAISE NOTICE '1. Probar la interfaz en /admin/support';
        RAISE NOTICE '2. Crear un ticket de prueba';
        RAISE NOTICE '3. Subir archivos adjuntos';
        RAISE NOTICE '4. Verificar que todo funciona correctamente';
    ELSE
        RAISE NOTICE '❌ ERROR EN LA CONFIGURACIÓN DEL STORAGE';
        RAISE NOTICE 'Bucket: %', CASE WHEN bucket_exists THEN '✅' ELSE '❌' END;
        RAISE NOTICE 'Políticas storage: % (esperado: >=4)', storage_policies_count;
        RAISE NOTICE 'Total tickets: % (esperado: >=5)', total_tickets;
    END IF;
END $$;
