-- Verificar y actualizar el sistema completo de soporte (CORREGIDO V3)
-- Ejecutar en Supabase SQL Editor

-- 1. Verificar estructura de tablas existentes
DO $$
BEGIN
    RAISE NOTICE 'Verificando estructura del sistema de soporte...';
END $$;

-- Verificar si las tablas existen
SELECT 
    table_name,
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns 
WHERE table_name IN ('support_tickets', 'support_ticket_responses')
ORDER BY table_name, ordinal_position;

-- 2. Crear o actualizar tabla support_tickets
CREATE TABLE IF NOT EXISTS support_tickets (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    ticket_number VARCHAR(50) UNIQUE NOT NULL DEFAULT ('VPS-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-' || LPAD((EXTRACT(EPOCH FROM NOW())::INTEGER % 10000)::TEXT, 4, '0')),
    subject VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    priority VARCHAR(20) DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent', 'critical')),
    status VARCHAR(20) DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'waiting_response', 'resolved', 'closed')),
    category VARCHAR(50) DEFAULT 'general' CHECK (category IN ('technical', 'billing', 'general', 'feature_request', 'bug_report', 'account', 'integration', 'performance', 'security', 'training', 'notifications', 'backup', 'permissions', 'export')),
    
    -- Información del usuario (sin referencias a user_profiles)
    user_name VARCHAR(255) NOT NULL,
    user_email VARCHAR(255) NOT NULL,
    company_name VARCHAR(255),
    company_id UUID, -- Sin referencia FK por ahora
    
    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    resolved_at TIMESTAMP WITH TIME ZONE,
    closed_at TIMESTAMP WITH TIME ZONE,
    
    -- Metadatos adicionales
    metadata JSONB DEFAULT '{}'::jsonb,
    attachments JSONB DEFAULT '[]'::jsonb
);

-- Agregar columnas faltantes si la tabla ya existe
DO $$
BEGIN
    -- Agregar columnas una por una con manejo de errores
    BEGIN
        ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS subject VARCHAR(255);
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
        ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS company_id UUID;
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
END $$;

-- 3. Crear o actualizar tabla support_ticket_responses
CREATE TABLE IF NOT EXISTS support_ticket_responses (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    ticket_id UUID NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
    user_id UUID, -- Sin referencia FK a auth.users por ahora
    message TEXT NOT NULL,
    is_internal BOOLEAN DEFAULT false,
    author_name VARCHAR(255) NOT NULL,
    author_email VARCHAR(255),
    response_type VARCHAR(50) DEFAULT 'user_response' CHECK (response_type IN ('user_response', 'admin_response', 'system_note')),
    attachments JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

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
    
    BEGIN
        ALTER TABLE support_ticket_responses ADD COLUMN IF NOT EXISTS user_id UUID;
    EXCEPTION WHEN duplicate_column THEN
        NULL;
    END;
END $$;

-- 4. Crear tabla para archivos adjuntos de soporte
CREATE TABLE IF NOT EXISTS support_attachments (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    ticket_id UUID REFERENCES support_tickets(id) ON DELETE CASCADE,
    response_id UUID REFERENCES support_ticket_responses(id) ON DELETE CASCADE,
    file_name VARCHAR(255) NOT NULL,
    file_size INTEGER NOT NULL,
    file_type VARCHAR(100) NOT NULL,
    file_url TEXT NOT NULL,
    uploaded_by UUID, -- Sin referencia FK por ahora
    uploaded_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Constraint: debe pertenecer a un ticket o a una respuesta, pero no a ambos
    CONSTRAINT check_attachment_parent CHECK (
        (ticket_id IS NOT NULL AND response_id IS NULL) OR 
        (ticket_id IS NULL AND response_id IS NOT NULL)
    )
);

-- 5. Crear índices para optimizar consultas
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

-- 6. Actualizar función para generar número de ticket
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

-- 7. Crear función para obtener estadísticas de soporte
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

-- 8. Habilitar RLS en las tablas
ALTER TABLE support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_ticket_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_attachments ENABLE ROW LEVEL SECURITY;

-- 9. Crear políticas RLS básicas (sin referencias a user_profiles)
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

-- 10. Insertar datos de ejemplo actualizados (SIN created_by)
INSERT INTO support_tickets (
    ticket_number, subject, description, priority, status, category,
    user_name, user_email, company_name, metadata
) VALUES 
(
    'VPS-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-0001',
    'Problema con la aplicación móvil',
    'La aplicación se cierra inesperadamente al intentar generar reportes. He intentado reiniciar pero persiste el problema.',
    'high',
    'open',
    'technical',
    'Juan Pérez',
    'juan.perez@empresa1.com',
    'Empresa Demo 1',
    '{"device": "iPhone 12", "os_version": "iOS 15.2", "app_version": "1.2.3"}'::jsonb
),
(
    'VPS-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-0002',
    'Consulta sobre facturación mensual',
    'Necesito información detallada sobre cómo se calculan los costos adicionales en mi plan actual.',
    'medium',
    'in_progress',
    'billing',
    'María González',
    'maria.gonzalez@empresa2.com',
    'Empresa Demo 2',
    '{"plan": "premium", "billing_cycle": "monthly"}'::jsonb
),
(
    'VPS-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-0003',
    'Error 500 en dashboard principal',
    'Al intentar acceder al dashboard aparece un error 500. Esto comenzó esta mañana.',
    'urgent',
    'resolved',
    'technical',
    'Carlos Rodríguez',
    'carlos.rodriguez@empresa3.com',
    'Empresa Demo 3',
    '{"error_code": "500", "browser": "Chrome 96", "timestamp": "2024-01-15T09:30:00Z"}'::jsonb
),
(
    'VPS-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-0004',
    'No puedo acceder a mi cuenta',
    'He olvidado mi contraseña y el enlace de recuperación no llega a mi correo.',
    'high',
    'open',
    'account',
    'Ana Martínez',
    'ana.martinez@empresa4.com',
    'Empresa Demo 4',
    '{"last_login": "2024-01-10T14:30:00Z"}'::jsonb
),
(
    'VPS-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-0005',
    'Problema con reportes PDF',
    'Los reportes en PDF no se generan correctamente, aparecen en blanco.',
    'medium',
    'in_progress',
    'technical',
    'Luis García',
    'luis.garcia@empresa5.com',
    'Empresa Demo 5',
    '{"report_type": "monthly", "browser": "Firefox 95"}'::jsonb
) ON CONFLICT (ticket_number) DO NOTHING;

-- 11. Insertar algunas respuestas de ejemplo
INSERT INTO support_ticket_responses (
    ticket_id, message, author_name, author_email, response_type, is_internal
) 
SELECT 
    st.id,
    'Hola ' || st.user_name || ', hemos recibido tu ticket y estamos trabajando en una solución. Te mantendremos informado.',
    'Soporte VeriPest',
    'soporte@veripest.com',
    'admin_response',
    false
FROM support_tickets st
WHERE st.status = 'in_progress'
LIMIT 2;

-- 12. Verificar que todo esté funcionando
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
    RAISE NOTICE 'Tablas creadas: support_tickets, support_ticket_responses, support_attachments';
    RAISE NOTICE 'Funciones creadas: generate_ticket_number(), get_support_statistics()';
    RAISE NOTICE 'Políticas RLS aplicadas correctamente';
    RAISE NOTICE 'Índices creados para optimización';
    RAISE NOTICE '';
    RAISE NOTICE '✅ Sistema de soporte configurado exitosamente';
END $$;
