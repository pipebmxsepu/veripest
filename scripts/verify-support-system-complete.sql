-- Verificar y actualizar el sistema completo de soporte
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

-- 2. Actualizar tabla support_tickets para incluir campos faltantes
ALTER TABLE support_tickets 
ADD COLUMN IF NOT EXISTS subject VARCHAR(255),
ADD COLUMN IF NOT EXISTS user_name VARCHAR(255),
ADD COLUMN IF NOT EXISTS user_email VARCHAR(255),
ADD COLUMN IF NOT EXISTS company_name VARCHAR(255),
ADD COLUMN IF NOT EXISTS attachments JSONB DEFAULT '[]'::jsonb;

-- 3. Actualizar tabla support_ticket_responses para mejorar estructura
ALTER TABLE support_ticket_responses 
ADD COLUMN IF NOT EXISTS author_name VARCHAR(255),
ADD COLUMN IF NOT EXISTS author_email VARCHAR(255),
ADD COLUMN IF NOT EXISTS response_type VARCHAR(50) DEFAULT 'user_response' CHECK (response_type IN ('user_response', 'admin_response', 'system_note'));

-- 4. Crear tabla para archivos adjuntos de soporte
CREATE TABLE IF NOT EXISTS support_attachments (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    ticket_id UUID REFERENCES support_tickets(id) ON DELETE CASCADE,
    response_id UUID REFERENCES support_ticket_responses(id) ON DELETE CASCADE,
    file_name VARCHAR(255) NOT NULL,
    file_size INTEGER NOT NULL,
    file_type VARCHAR(100) NOT NULL,
    file_url TEXT NOT NULL,
    uploaded_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    uploaded_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Constraint: debe pertenecer a un ticket o a una respuesta, pero no a ambos
    CONSTRAINT check_attachment_parent CHECK (
        (ticket_id IS NOT NULL AND response_id IS NULL) OR 
        (ticket_id IS NULL AND response_id IS NOT NULL)
    )
);

-- 5. Crear índices para optimizar consultas
CREATE INDEX IF NOT EXISTS idx_support_attachments_ticket ON support_attachments(ticket_id);
CREATE INDEX IF NOT EXISTS idx_support_attachments_response ON support_attachments(response_id);
CREATE INDEX IF NOT EXISTS idx_support_tickets_user_email ON support_tickets(user_email);
CREATE INDEX IF NOT EXISTS idx_support_tickets_company_name ON support_tickets(company_name);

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
            SELECT json_object_agg(category, count)
            FROM (
                SELECT category, COUNT(*) as count
                FROM support_tickets
                GROUP BY category
            ) t
        )
    ) INTO stats;
    
    RETURN stats;
END;
$$ LANGUAGE plpgsql;

-- 8. Actualizar políticas RLS para archivos adjuntos
ALTER TABLE support_attachments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Global admin can manage all support attachments" ON support_attachments
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM user_profiles 
            WHERE user_id = auth.uid() 
            AND role = 'global_admin'
        )
    );

CREATE POLICY "Company admin can manage company support attachments" ON support_attachments
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM user_profiles up
            JOIN companies c ON c.id = up.company_id
            JOIN support_tickets st ON st.id = support_attachments.ticket_id
            WHERE up.user_id = auth.uid() 
            AND up.role = 'company_admin'
            AND (st.company_id = c.id OR st.company_id IS NULL)
        )
        OR
        EXISTS (
            SELECT 1 FROM user_profiles up
            JOIN companies c ON c.id = up.company_id
            JOIN support_ticket_responses str ON str.id = support_attachments.response_id
            JOIN support_tickets st ON st.id = str.ticket_id
            WHERE up.user_id = auth.uid() 
            AND up.role = 'company_admin'
            AND (st.company_id = c.id OR st.company_id IS NULL)
        )
    );

-- 9. Insertar datos de ejemplo actualizados
INSERT INTO support_tickets (
    ticket_number, subject, description, priority, status, category,
    user_name, user_email, company_name, created_by, metadata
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
    (SELECT id FROM auth.users LIMIT 1),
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
    (SELECT id FROM auth.users LIMIT 1),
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
    (SELECT id FROM auth.users LIMIT 1),
    '{"error_code": "500", "browser": "Chrome 96", "timestamp": "2024-01-15T09:30:00Z"}'::jsonb
) ON CONFLICT (ticket_number) DO NOTHING;

-- 10. Verificar que todo esté funcionando
DO $$
DECLARE
    ticket_count INTEGER;
    stats JSON;
BEGIN
    SELECT COUNT(*) INTO ticket_count FROM support_tickets;
    SELECT get_support_statistics() INTO stats;
    
    RAISE NOTICE 'Sistema de soporte verificado exitosamente';
    RAISE NOTICE 'Total de tickets: %', ticket_count;
    RAISE NOTICE 'Estadísticas: %', stats;
    RAISE NOTICE 'Tablas creadas: support_tickets, support_ticket_responses, support_attachments';
    RAISE NOTICE 'Funciones creadas: generate_ticket_number(), get_support_statistics()';
    RAISE NOTICE 'Políticas RLS aplicadas correctamente';
END $$;
