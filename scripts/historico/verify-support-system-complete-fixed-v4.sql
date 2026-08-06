-- Verificar y actualizar el sistema completo de soporte (CORREGIDO V4)
-- Ejecutar en Supabase SQL Editor

-- 1. Verificar estructura de tablas existentes
DO $$
BEGIN
    RAISE NOTICE 'Verificando estructura del sistema de soporte...';
END $$;

-- 2. Actualizar tabla support_tickets existente
-- Primero verificamos si existe la columna title vs subject
DO $$
DECLARE
    has_title_column BOOLEAN;
    has_subject_column BOOLEAN;
BEGIN
    -- Verificar si existe columna title
    SELECT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'support_tickets' AND column_name = 'title'
    ) INTO has_title_column;
    
    -- Verificar si existe columna subject
    SELECT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'support_tickets' AND column_name = 'subject'
    ) INTO has_subject_column;
    
    RAISE NOTICE 'Tabla support_tickets - tiene title: %, tiene subject: %', has_title_column, has_subject_column;
    
    -- Si tiene title pero no subject, agregar subject
    IF has_title_column AND NOT has_subject_column THEN
        ALTER TABLE support_tickets ADD COLUMN subject VARCHAR(255);
        RAISE NOTICE 'Agregada columna subject';
    END IF;
    
    -- Si tiene subject pero no title, agregar title
    IF has_subject_column AND NOT has_title_column THEN
        ALTER TABLE support_tickets ADD COLUMN title VARCHAR(255);
        RAISE NOTICE 'Agregada columna title';
    END IF;
END $$;

-- 3. Agregar columnas faltantes si la tabla ya existe
DO $$
BEGIN
    -- Agregar columnas una por una con manejo de errores
    BEGIN
        ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS ticket_number VARCHAR(50) UNIQUE;
    EXCEPTION WHEN duplicate_column THEN
        NULL;
    END;
    
    BEGIN
        ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS user_name VARCHAR(255);
    EXCEPTION WHEN duplicate_column THEN
        NULL;
    END;
    
    BEGIN
        ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS user_email VARCHAR(255);
    EXCEPTION WHEN duplicate_column THEN
        NULL;
    END;
    
    BEGIN
        ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS company_name VARCHAR(255);
    EXCEPTION WHEN duplicate_column THEN
        NULL;
    END;
    
    BEGIN
        ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS attachments JSONB DEFAULT '[]'::jsonb;
    EXCEPTION WHEN duplicate_column THEN
        NULL;
    END;
    
    BEGIN
        ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS resolved_at TIMESTAMP WITH TIME ZONE;
    EXCEPTION WHEN duplicate_column THEN
        NULL;
    END;
    
    BEGIN
        ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS closed_at TIMESTAMP WITH TIME ZONE;
    EXCEPTION WHEN duplicate_column THEN
        NULL;
    END;
    
    BEGIN
        ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb;
    EXCEPTION WHEN duplicate_column THEN
        NULL;
    END;
    
    -- Agregar constraints si no existen
    BEGIN
        ALTER TABLE support_tickets ADD CONSTRAINT check_priority 
        CHECK (priority IN ('low', 'medium', 'high', 'urgent', 'critical'));
    EXCEPTION WHEN duplicate_object THEN
        NULL;
    END;
    
    BEGIN
        ALTER TABLE support_tickets ADD CONSTRAINT check_status 
        CHECK (status IN ('open', 'in_progress', 'waiting_response', 'resolved', 'closed'));
    EXCEPTION WHEN duplicate_object THEN
        NULL;
    END;
    
    BEGIN
        ALTER TABLE support_tickets ADD CONSTRAINT check_category 
        CHECK (category IN ('technical', 'billing', 'general', 'feature_request', 'bug_report', 'account', 'integration', 'performance', 'security', 'training', 'notifications', 'backup', 'permissions', 'export'));
    EXCEPTION WHEN duplicate_object THEN
        NULL;
    END;
END $$;

-- 4. Actualizar tabla support_ticket_responses
-- Agregar columnas faltantes si la tabla ya existe
DO $$
BEGIN
    BEGIN
        ALTER TABLE support_ticket_responses ADD COLUMN IF NOT EXISTS author_name VARCHAR(255);
    EXCEPTION WHEN duplicate_column THEN
        NULL;
    END;
    
    BEGIN
        ALTER TABLE support_ticket_responses ADD COLUMN IF NOT EXISTS author_email VARCHAR(255);
    EXCEPTION WHEN duplicate_column THEN
        NULL;
    END;
    
    BEGIN
        ALTER TABLE support_ticket_responses ADD COLUMN IF NOT EXISTS response_type VARCHAR(50) DEFAULT 'user_response';
    EXCEPTION WHEN duplicate_column THEN
        NULL;
    END;
    
    BEGIN
        ALTER TABLE support_ticket_responses ADD COLUMN IF NOT EXISTS attachments JSONB DEFAULT '[]'::jsonb;
    EXCEPTION WHEN duplicate_column THEN
        NULL;
    END;
    
    -- Agregar constraint para response_type si no existe
    BEGIN
        ALTER TABLE support_ticket_responses ADD CONSTRAINT check_response_type 
        CHECK (response_type IN ('user_response', 'admin_response', 'system_note'));
    EXCEPTION WHEN duplicate_object THEN
        NULL;
    END;
END $$;

-- 5. Crear tabla para archivos adjuntos de soporte si no existe
CREATE TABLE IF NOT EXISTS support_attachments (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    ticket_id UUID REFERENCES support_tickets(id) ON DELETE CASCADE,
    response_id UUID REFERENCES support_ticket_responses(id) ON DELETE CASCADE,
    file_name VARCHAR(255) NOT NULL,
    file_size INTEGER NOT NULL,
    file_type VARCHAR(100) NOT NULL,
    file_url TEXT NOT NULL,
    uploaded_by UUID REFERENCES auth.users(id),
    uploaded_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Constraint: debe pertenecer a un ticket o a una respuesta, pero no a ambos
    CONSTRAINT check_attachment_parent CHECK (
        (ticket_id IS NOT NULL AND response_id IS NULL) OR 
        (ticket_id IS NULL AND response_id IS NOT NULL)
    )
);

-- 6. Crear índices para optimizar consultas
CREATE INDEX IF NOT EXISTS idx_support_tickets_user_email ON support_tickets(user_email);
CREATE INDEX IF NOT EXISTS idx_support_tickets_company_name ON support_tickets(company_name);
CREATE INDEX IF NOT EXISTS idx_support_tickets_company_id ON support_tickets(company_id);
CREATE INDEX IF NOT EXISTS idx_support_tickets_status ON support_tickets(status);
CREATE INDEX IF NOT EXISTS idx_support_tickets_priority ON support_tickets(priority);
CREATE INDEX IF NOT EXISTS idx_support_tickets_created_at ON support_tickets(created_at);
CREATE INDEX IF NOT EXISTS idx_support_tickets_ticket_number ON support_tickets(ticket_number);

CREATE INDEX IF NOT EXISTS idx_support_ticket_responses_ticket_id ON support_ticket_responses(ticket_id);
CREATE INDEX IF NOT EXISTS idx_support_ticket_responses_created_at ON support_ticket_responses(created_at);

CREATE INDEX IF NOT EXISTS idx_support_attachments_ticket ON support_attachments(ticket_id);
CREATE INDEX IF NOT EXISTS idx_support_attachments_response ON support_attachments(response_id);

-- 7. Actualizar función para generar número de ticket
CREATE OR REPLACE FUNCTION generate_ticket_number()
RETURNS TEXT AS $$
DECLARE
    today_date TEXT;
    counter INTEGER;
    ticket_number TEXT;
BEGIN
    -- Obtener fecha actual en formato YYYYMMDD
    today_date := TO_CHAR(NOW(), 'YYYYMMDD');
    
    -- Obtener el contador del día
    SELECT COALESCE(MAX(
        CAST(SUBSTRING(ticket_number FROM 'VPS-' || today_date || '-(.*)') AS INTEGER)
    ), 0) + 1
    INTO counter
    FROM support_tickets
    WHERE ticket_number LIKE 'VPS-' || today_date || '-%';
    
    -- Generar número de ticket con prefijo VeriPest
    ticket_number := 'VPS-' || today_date || '-' || LPAD(counter::TEXT, 4, '0');
    
    RETURN ticket_number;
END;
$$ LANGUAGE plpgsql;

-- 8. Crear función para obtener estadísticas de soporte
CREATE OR REPLACE FUNCTION get_support_statistics()
RETURNS JSON AS $$
DECLARE
    stats JSON;
BEGIN
    SELECT json_build_object(
        'total_tickets', (SELECT COUNT(*) FROM support_tickets),
        'open_tickets', (SELECT COUNT(*) FROM support_tickets WHERE status = 'open'),
        'in_progress_tickets', (SELECT COUNT(*) FROM support_tickets WHERE status = 'in_progress'),
        'resolved_tickets', (SELECT COUNT(*) FROM support_tickets WHERE status = 'resolved'),
        'closed_tickets', (SELECT COUNT(*) FROM support_tickets WHERE status = 'closed'),
        'high_priority_tickets', (SELECT COUNT(*) FROM support_tickets WHERE priority IN ('high', 'urgent', 'critical')),
        'tickets_today', (SELECT COUNT(*) FROM support_tickets WHERE DATE(created_at) = CURRENT_DATE),
        'avg_response_time_hours', (
            SELECT COALESCE(AVG(EXTRACT(EPOCH FROM (resolved_at - created_at))/3600), 0)
            FROM support_tickets 
            WHERE resolved_at IS NOT NULL
        ),
        'tickets_by_category', (
            SELECT COALESCE(json_object_agg(category, count), '{}'::json)
            FROM (
                SELECT category, COUNT(*) as count
                FROM support_tickets
                WHERE category IS NOT NULL
                GROUP BY category
            ) t
        )
    ) INTO stats;
    
    RETURN stats;
END;
$$ LANGUAGE plpgsql;

-- 9. Habilitar RLS en las tablas
ALTER TABLE support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_ticket_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_attachments ENABLE ROW LEVEL SECURITY;

-- 10. Crear políticas RLS básicas
-- Eliminar políticas existentes si existen
DROP POLICY IF EXISTS "Allow all for authenticated users" ON support_tickets;
DROP POLICY IF EXISTS "Allow all for authenticated users" ON support_ticket_responses;
DROP POLICY IF EXISTS "Allow all for authenticated users" ON support_attachments;

-- Crear políticas básicas que permitan acceso a usuarios autenticados
CREATE POLICY "Allow all for authenticated users" ON support_tickets
    FOR ALL USING (auth.uid() IS NOT NULL);

CREATE POLICY "Allow all for authenticated users" ON support_ticket_responses
    FOR ALL USING (auth.uid() IS NOT NULL);

CREATE POLICY "Allow all for authenticated users" ON support_attachments
    FOR ALL USING (auth.uid() IS NOT NULL);

-- 11. Insertar datos de ejemplo - CORREGIDO para evitar NULL en message
-- Primero verificamos qué columnas usar para el título
DO $$
DECLARE
    has_title_column BOOLEAN;
    has_subject_column BOOLEAN;
    insert_sql TEXT;
    ticket_id_1 UUID;
    ticket_id_2 UUID;
BEGIN
    -- Verificar columnas disponibles
    SELECT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'support_tickets' AND column_name = 'title'
    ) INTO has_title_column;
    
    SELECT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'support_tickets' AND column_name = 'subject'
    ) INTO has_subject_column;
    
    -- Construir SQL dinámicamente basado en las columnas disponibles
    IF has_title_column AND has_subject_column THEN
        -- Ambas columnas existen
        insert_sql := 'INSERT INTO support_tickets (
            ticket_number, title, subject, description, priority, status, category,
            user_name, user_email, company_name, metadata
        ) VALUES ';
    ELSIF has_title_column THEN
        -- Solo existe title
        insert_sql := 'INSERT INTO support_tickets (
            ticket_number, title, description, priority, status, category,
            user_name, user_email, company_name, metadata
        ) VALUES ';
    ELSIF has_subject_column THEN
        -- Solo existe subject
        insert_sql := 'INSERT INTO support_tickets (
            ticket_number, subject, description, priority, status, category,
            user_name, user_email, company_name, metadata
        ) VALUES ';
    ELSE
        RAISE EXCEPTION 'No se encontró columna title ni subject en support_tickets';
    END IF;
    
    -- Insertar datos de ejemplo
    IF has_title_column AND has_subject_column THEN
        EXECUTE insert_sql || '
        (
            ''VPS-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-0001'',
            ''Problema con la aplicación móvil'',
            ''Problema con la aplicación móvil'',
            ''La aplicación se cierra inesperadamente al intentar generar reportes. He intentado reiniciar pero persiste el problema.'',
            ''high'',
            ''open'',
            ''technical'',
            ''Juan Pérez'',
            ''juan.perez@empresa1.com'',
            ''Empresa Demo 1'',
            ''{"device": "iPhone 12", "os_version": "iOS 15.2", "app_version": "1.2.3"}''::jsonb
        ),
        (
            ''VPS-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-0002'',
            ''Consulta sobre facturación mensual'',
            ''Consulta sobre facturación mensual'',
            ''Necesito información detallada sobre cómo se calculan los costos adicionales en mi plan actual.'',
            ''medium'',
            ''in_progress'',
            ''billing'',
            ''María González'',
            ''maria.gonzalez@empresa2.com'',
            ''Empresa Demo 2'',
            ''{"plan": "premium", "billing_cycle": "monthly"}''::jsonb
        ) ON CONFLICT (ticket_number) DO NOTHING RETURNING id';
    ELSIF has_title_column THEN
        EXECUTE insert_sql || '
        (
            ''VPS-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-0001'',
            ''Problema con la aplicación móvil'',
            ''La aplicación se cierra inesperadamente al intentar generar reportes. He intentado reiniciar pero persiste el problema.'',
            ''high'',
            ''open'',
            ''technical'',
            ''Juan Pérez'',
            ''juan.perez@empresa1.com'',
            ''Empresa Demo 1'',
            ''{"device": "iPhone 12", "os_version": "iOS 15.2", "app_version": "1.2.3"}''::jsonb
        ),
        (
            ''VPS-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-0002'',
            ''Consulta sobre facturación mensual'',
            ''Necesito información detallada sobre cómo se calculan los costos adicionales en mi plan actual.'',
            ''medium'',
            ''in_progress'',
            ''billing'',
            ''María González'',
            ''maria.gonzalez@empresa2.com'',
            ''Empresa Demo 2'',
            ''{"plan": "premium", "billing_cycle": "monthly"}''::jsonb
        ) ON CONFLICT (ticket_number) DO NOTHING RETURNING id';
    ELSIF has_subject_column THEN
        EXECUTE insert_sql || '
        (
            ''VPS-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-0001'',
            ''Problema con la aplicación móvil'',
            ''La aplicación se cierra inesperadamente al intentar generar reportes. He intentado reiniciar pero persiste el problema.'',
            ''high'',
            ''open'',
            ''technical'',
            ''Juan Pérez'',
            ''juan.perez@empresa1.com'',
            ''Empresa Demo 1'',
            ''{"device": "iPhone 12", "os_version": "iOS 15.2", "app_version": "1.2.3"}''::jsonb
        ),
        (
            ''VPS-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-0002'',
            ''Consulta sobre facturación mensual'',
            ''Necesito información detallada sobre cómo se calculan los costos adicionales en mi plan actual.'',
            ''medium'',
            ''in_progress'',
            ''billing'',
            ''María González'',
            ''maria.gonzalez@empresa2.com'',
            ''Empresa Demo 2'',
            ''{"plan": "premium", "billing_cycle": "monthly"}''::jsonb
        ) ON CONFLICT (ticket_number) DO NOTHING RETURNING id';
    END IF;
    
    RAISE NOTICE 'Datos de ejemplo insertados usando columnas: title=%, subject=%', has_title_column, has_subject_column;
END $$;

-- 12. Insertar algunas respuestas de ejemplo - CORREGIDO
-- Obtener IDs de tickets existentes para insertar respuestas
DO $$
DECLARE
    ticket_record RECORD;
BEGIN
    -- Insertar respuestas para tickets en progreso
    FOR ticket_record IN 
        SELECT id, user_name 
        FROM support_tickets 
        WHERE status = 'in_progress' 
        LIMIT 2
    LOOP
        INSERT INTO support_ticket_responses (
            ticket_id, 
            message, 
            author_name, 
            author_email, 
            response_type, 
            is_internal
        ) VALUES (
            ticket_record.id,
            'Hola ' || ticket_record.user_name || ', hemos recibido tu ticket y estamos trabajando en una solución. Te mantendremos informado.',
            'Soporte VeriPest',
            'soporte@veripest.com',
            'admin_response',
            false
        );
    END LOOP;
    
    RAISE NOTICE 'Respuestas de ejemplo insertadas correctamente';
END $$;

-- 13. Verificar que todo esté funcionando
DO $$
DECLARE
    ticket_count INTEGER;
    response_count INTEGER;
    attachment_table_exists BOOLEAN;
    stats JSON;
BEGIN
    SELECT COUNT(*) INTO ticket_count FROM support_tickets;
    SELECT COUNT(*) INTO response_count FROM support_ticket_responses;
    
    SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_name = 'support_attachments'
    ) INTO attachment_table_exists;
    
    SELECT get_support_statistics() INTO stats;
    
    RAISE NOTICE '=== VERIFICACIÓN DEL SISTEMA DE SOPORTE ===';
    RAISE NOTICE 'Total de tickets: %', ticket_count;
    RAISE NOTICE 'Total de respuestas: %', response_count;
    RAISE NOTICE 'Tabla support_attachments existe: %', attachment_table_exists;
    RAISE NOTICE 'Estadísticas: %', stats;
    RAISE NOTICE '';
    RAISE NOTICE 'Tablas actualizadas: support_tickets, support_ticket_responses, support_attachments';
    RAISE NOTICE 'Funciones creadas: generate_ticket_number(), get_support_statistics()';
    RAISE NOTICE 'Políticas RLS aplicadas correctamente';
    RAISE NOTICE 'Índices creados para optimización';
    RAISE NOTICE '';
    RAISE NOTICE '✅ Sistema de soporte configurado exitosamente';
END $$;
