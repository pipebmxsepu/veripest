-- Script completo para verificar y configurar el sistema de soporte (V6 - CORREGIDO)
-- Ejecutar en Supabase SQL Editor

-- =====================================================
-- 1. LIMPIAR FUNCIONES EXISTENTES
-- =====================================================

-- Eliminar función existente si tiene tipo de retorno diferente
DROP FUNCTION IF EXISTS get_support_statistics();
DROP FUNCTION IF EXISTS get_support_statistics(OUT total_tickets BIGINT, OUT open_tickets BIGINT, OUT in_progress_tickets BIGINT, OUT resolved_today BIGINT, OUT avg_response_time_hours NUMERIC);

-- =====================================================
-- 2. VERIFICAR Y CREAR TABLAS DE SOPORTE
-- =====================================================

-- Crear tabla support_tickets si no existe
CREATE TABLE IF NOT EXISTS support_tickets (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    ticket_number TEXT UNIQUE NOT NULL,
    title TEXT, -- Puede ser NULL, se llenará automáticamente
    subject TEXT, -- Puede ser NULL, se llenará automáticamente  
    description TEXT NOT NULL,
    priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent', 'critical')),
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'waiting_response', 'resolved', 'closed')),
    category TEXT NOT NULL DEFAULT 'general' CHECK (category IN ('technical', 'billing', 'general', 'feature_request', 'bug_report', 'account', 'integration', 'performance', 'security', 'training', 'notifications', 'backup', 'permissions', 'export')),
    
    -- Información del usuario
    user_name TEXT NOT NULL,
    user_email TEXT NOT NULL,
    company_name TEXT,
    company_id UUID,
    
    -- Asignación y seguimiento
    created_by UUID,
    assigned_to UUID,
    
    -- Timestamps
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    resolved_at TIMESTAMPTZ,
    closed_at TIMESTAMPTZ,
    
    -- Metadatos adicionales
    metadata JSONB DEFAULT '{}'::jsonb
);

-- Crear tabla support_ticket_responses si no existe
CREATE TABLE IF NOT EXISTS support_ticket_responses (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    ticket_id UUID NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
    user_id UUID,
    message TEXT NOT NULL,
    is_internal BOOLEAN DEFAULT FALSE,
    author_name TEXT NOT NULL,
    author_email TEXT,
    response_type TEXT NOT NULL DEFAULT 'user_response' CHECK (response_type IN ('user_response', 'admin_response', 'system_note')),
    attachments JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Crear tabla support_attachments si no existe
CREATE TABLE IF NOT EXISTS support_attachments (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    ticket_id UUID REFERENCES support_tickets(id) ON DELETE CASCADE,
    response_id UUID REFERENCES support_ticket_responses(id) ON DELETE CASCADE,
    file_name TEXT NOT NULL,
    file_size INTEGER NOT NULL,
    file_type TEXT NOT NULL,
    file_url TEXT NOT NULL,
    uploaded_by UUID,
    uploaded_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    
    -- Constraint: debe pertenecer a un ticket o a una respuesta, pero no a ambos
    CONSTRAINT check_attachment_parent CHECK (
        (ticket_id IS NOT NULL AND response_id IS NULL) OR 
        (ticket_id IS NULL AND response_id IS NOT NULL)
    )
);

-- =====================================================
-- 3. CREAR ÍNDICES PARA OPTIMIZACIÓN
-- =====================================================

-- Índices para support_tickets
CREATE INDEX IF NOT EXISTS idx_support_tickets_status ON support_tickets(status);
CREATE INDEX IF NOT EXISTS idx_support_tickets_priority ON support_tickets(priority);
CREATE INDEX IF NOT EXISTS idx_support_tickets_category ON support_tickets(category);
CREATE INDEX IF NOT EXISTS idx_support_tickets_created_at ON support_tickets(created_at);
CREATE INDEX IF NOT EXISTS idx_support_tickets_user_email ON support_tickets(user_email);
CREATE INDEX IF NOT EXISTS idx_support_tickets_company_id ON support_tickets(company_id);
CREATE INDEX IF NOT EXISTS idx_support_tickets_ticket_number ON support_tickets(ticket_number);

-- Índices para support_ticket_responses
CREATE INDEX IF NOT EXISTS idx_support_responses_ticket_id ON support_ticket_responses(ticket_id);
CREATE INDEX IF NOT EXISTS idx_support_responses_created_at ON support_ticket_responses(created_at);

-- Índices para support_attachments
CREATE INDEX IF NOT EXISTS idx_support_attachments_ticket_id ON support_attachments(ticket_id);
CREATE INDEX IF NOT EXISTS idx_support_attachments_response_id ON support_attachments(response_id);

-- =====================================================
-- 4. CREAR FUNCIÓN PARA GENERAR NÚMEROS DE TICKET (CORREGIDA)
-- =====================================================

CREATE OR REPLACE FUNCTION generate_ticket_number()
RETURNS TEXT AS $$
DECLARE
    today_date TEXT;
    sequence_num INTEGER;
    new_ticket_number TEXT;
BEGIN
    -- Formato: VPS-YYYYMMDD-NNNN
    today_date := TO_CHAR(NOW(), 'YYYYMMDD');
    
    -- Obtener el siguiente número de secuencia para hoy
    -- Usar alias para evitar ambigüedad
    SELECT COALESCE(MAX(
        CAST(SPLIT_PART(st.ticket_number, '-', 3) AS INTEGER)
    ), 0) + 1
    INTO sequence_num
    FROM support_tickets st
    WHERE st.ticket_number LIKE 'VPS-' || today_date || '-%';
    
    -- Formatear número de ticket
    new_ticket_number := 'VPS-' || today_date || '-' || LPAD(sequence_num::TEXT, 4, '0');
    
    RETURN new_ticket_number;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- 5. CREAR TRIGGER PARA AUTO-GENERAR NÚMEROS DE TICKET (CORREGIDO)
-- =====================================================

CREATE OR REPLACE FUNCTION set_ticket_number_and_title()
RETURNS TRIGGER AS $$
BEGIN
    -- Generar número de ticket si no existe
    IF NEW.ticket_number IS NULL OR NEW.ticket_number = '' THEN
        NEW.ticket_number := generate_ticket_number();
    END IF;
    
    -- Asegurar que title y subject tengan valores
    IF NEW.title IS NULL OR NEW.title = '' THEN
        NEW.title := COALESCE(NEW.subject, 'Ticket sin título');
    END IF;
    
    IF NEW.subject IS NULL OR NEW.subject = '' THEN
        NEW.subject := NEW.title;
    END IF;
    
    -- Actualizar timestamp
    NEW.updated_at := NOW();
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Crear trigger
DROP TRIGGER IF EXISTS trigger_set_ticket_number_and_title ON support_tickets;
CREATE TRIGGER trigger_set_ticket_number_and_title
    BEFORE INSERT OR UPDATE ON support_tickets
    FOR EACH ROW
    EXECUTE FUNCTION set_ticket_number_and_title();

-- =====================================================
-- 6. CREAR FUNCIÓN PARA ESTADÍSTICAS DE SOPORTE (NUEVA)
-- =====================================================

CREATE OR REPLACE FUNCTION get_support_statistics()
RETURNS JSON AS $$
DECLARE
    result JSON;
BEGIN
    SELECT json_build_object(
        'total_tickets', (SELECT COUNT(*) FROM support_tickets),
        'open_tickets', (SELECT COUNT(*) FROM support_tickets WHERE status = 'open'),
        'in_progress_tickets', (SELECT COUNT(*) FROM support_tickets WHERE status = 'in_progress'),
        'waiting_response_tickets', (SELECT COUNT(*) FROM support_tickets WHERE status = 'waiting_response'),
        'resolved_tickets', (SELECT COUNT(*) FROM support_tickets WHERE status = 'resolved'),
        'closed_tickets', (SELECT COUNT(*) FROM support_tickets WHERE status = 'closed'),
        'resolved_today', (
            SELECT COUNT(*) FROM support_tickets 
            WHERE resolved_at::DATE = CURRENT_DATE
        ),
        'avg_response_time_hours', (
            SELECT COALESCE(
                AVG(EXTRACT(EPOCH FROM (resolved_at - created_at)) / 3600), 
                0
            )::NUMERIC(10,2)
            FROM support_tickets 
            WHERE resolved_at IS NOT NULL
        ),
        'tickets_by_priority', json_build_object(
            'low', (SELECT COUNT(*) FROM support_tickets WHERE priority = 'low'),
            'medium', (SELECT COUNT(*) FROM support_tickets WHERE priority = 'medium'),
            'high', (SELECT COUNT(*) FROM support_tickets WHERE priority = 'high'),
            'urgent', (SELECT COUNT(*) FROM support_tickets WHERE priority = 'urgent'),
            'critical', (SELECT COUNT(*) FROM support_tickets WHERE priority = 'critical')
        ),
        'tickets_by_category', json_build_object(
            'technical', (SELECT COUNT(*) FROM support_tickets WHERE category = 'technical'),
            'billing', (SELECT COUNT(*) FROM support_tickets WHERE category = 'billing'),
            'general', (SELECT COUNT(*) FROM support_tickets WHERE category = 'general'),
            'feature_request', (SELECT COUNT(*) FROM support_tickets WHERE category = 'feature_request'),
            'bug_report', (SELECT COUNT(*) FROM support_tickets WHERE category = 'bug_report')
        ),
        'recent_activity', (
            SELECT json_agg(
                json_build_object(
                    'ticket_number', ticket_number,
                    'title', title,
                    'status', status,
                    'priority', priority,
                    'created_at', created_at,
                    'user_name', user_name
                )
            )
            FROM (
                SELECT ticket_number, title, status, priority, created_at, user_name
                FROM support_tickets 
                ORDER BY created_at DESC 
                LIMIT 5
            ) recent
        )
    ) INTO result;
    
    RETURN result;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- 7. CONFIGURAR RLS (ROW LEVEL SECURITY)
-- =====================================================

-- Habilitar RLS en todas las tablas
ALTER TABLE support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_ticket_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_attachments ENABLE ROW LEVEL SECURITY;

-- Políticas para support_tickets
DROP POLICY IF EXISTS "Users can view all support tickets" ON support_tickets;
CREATE POLICY "Users can view all support tickets"
    ON support_tickets FOR SELECT
    USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Users can insert support tickets" ON support_tickets;
CREATE POLICY "Users can insert support tickets"
    ON support_tickets FOR INSERT
    WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Users can update support tickets" ON support_tickets;
CREATE POLICY "Users can update support tickets"
    ON support_tickets FOR UPDATE
    USING (auth.uid() IS NOT NULL);

-- Políticas para support_ticket_responses
DROP POLICY IF EXISTS "Users can view all responses" ON support_ticket_responses;
CREATE POLICY "Users can view all responses"
    ON support_ticket_responses FOR SELECT
    USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Users can insert responses" ON support_ticket_responses;
CREATE POLICY "Users can insert responses"
    ON support_ticket_responses FOR INSERT
    WITH CHECK (auth.uid() IS NOT NULL);

-- Políticas para support_attachments
DROP POLICY IF EXISTS "Users can view all attachments" ON support_attachments;
CREATE POLICY "Users can view all attachments"
    ON support_attachments FOR SELECT
    USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Users can insert attachments" ON support_attachments;
CREATE POLICY "Users can insert attachments"
    ON support_attachments FOR INSERT
    WITH CHECK (auth.uid() IS NOT NULL);

-- =====================================================
-- 8. INSERTAR DATOS DE EJEMPLO
-- =====================================================

-- Insertar tickets de ejemplo solo si no existen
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
    'Problema con la aplicación móvil',
    'Problema con la aplicación móvil',
    'La aplicación se cierra inesperadamente al intentar generar reportes. Esto ocurre desde la última actualización y afecta la productividad del equipo.',
    'high',
    'open',
    'technical',
    'Juan Pérez',
    'juan.perez@empresa1.com',
    'Empresa Demo 1',
    '{"device": "iPhone 12", "os_version": "iOS 15.2", "app_version": "2.1.0", "error_code": "APP_CRASH_001"}'::jsonb
WHERE NOT EXISTS (
    SELECT 1 FROM support_tickets 
    WHERE user_email = 'juan.perez@empresa1.com' 
    AND title ILIKE '%aplicación móvil%'
);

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
    'Consulta sobre facturación mensual',
    'Consulta sobre facturación mensual',
    'Necesito información detallada sobre los cargos adicionales que aparecen en mi última factura. Algunos conceptos no están claros y requiero explicación.',
    'medium',
    'in_progress',
    'billing',
    'María González',
    'maria.gonzalez@empresa2.com',
    'Empresa Demo 2',
    '{"invoice_number": "INV-2024-001", "amount": 1250.00, "billing_period": "2024-08"}'::jsonb
WHERE NOT EXISTS (
    SELECT 1 FROM support_tickets 
    WHERE user_email = 'maria.gonzalez@empresa2.com' 
    AND title ILIKE '%facturación%'
);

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
    'Solicitud de nueva funcionalidad',
    'Solicitud de nueva funcionalidad',
    'Me gustaría solicitar la implementación de reportes personalizados que permitan filtrar por fechas específicas y exportar en diferentes formatos.',
    'low',
    'open',
    'feature_request',
    'Carlos Rodríguez',
    'carlos.rodriguez@empresa3.com',
    'Empresa Demo 3',
    '{"requested_features": ["custom_reports", "date_filters", "export_formats"], "priority_level": "nice_to_have"}'::jsonb
WHERE NOT EXISTS (
    SELECT 1 FROM support_tickets 
    WHERE user_email = 'carlos.rodriguez@empresa3.com' 
    AND category = 'feature_request'
);

-- Insertar respuestas de ejemplo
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
    'Hemos recibido tu reporte sobre el problema con la aplicación móvil. Nuestro equipo técnico está investigando el error APP_CRASH_001. Te mantendremos informado sobre el progreso.',
    'Soporte Técnico VeriPest',
    'soporte@veripest.com',
    'admin_response',
    false
FROM support_tickets st
WHERE st.user_email = 'juan.perez@empresa1.com'
AND st.title ILIKE '%aplicación móvil%'
AND NOT EXISTS (
    SELECT 1 FROM support_ticket_responses str
    WHERE str.ticket_id = st.id
    AND str.response_type = 'admin_response'
);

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
    'Los cargos adicionales en tu factura INV-2024-001 corresponden a servicios premium activados durante agosto. Te envío el detalle completo por correo electrónico.',
    'Departamento de Facturación',
    'facturacion@veripest.com',
    'admin_response',
    false
FROM support_tickets st
WHERE st.user_email = 'maria.gonzalez@empresa2.com'
AND st.title ILIKE '%facturación%'
AND NOT EXISTS (
    SELECT 1 FROM support_ticket_responses str
    WHERE str.ticket_id = st.id
    AND str.response_type = 'admin_response'
);

-- =====================================================
-- 9. VERIFICACIÓN FINAL Y ESTADÍSTICAS
-- =====================================================

DO $$
DECLARE
    tickets_count INTEGER;
    responses_count INTEGER;
    functions_count INTEGER;
    policies_count INTEGER;
    stats_result JSON;
BEGIN
    -- Contar registros
    SELECT COUNT(*) INTO tickets_count FROM support_tickets;
    SELECT COUNT(*) INTO responses_count FROM support_ticket_responses;
    
    -- Contar funciones
    SELECT COUNT(*) INTO functions_count 
    FROM pg_proc p
    JOIN pg_namespace n ON p.pronamespace = n.oid
    WHERE n.nspname = 'public' 
    AND p.proname IN ('generate_ticket_number', 'get_support_statistics', 'set_ticket_number_and_title');
    
    -- Contar políticas
    SELECT COUNT(*) INTO policies_count
    FROM pg_policies 
    WHERE tablename IN ('support_tickets', 'support_ticket_responses', 'support_attachments');
    
    -- Obtener estadísticas
    SELECT get_support_statistics() INTO stats_result;
    
    RAISE NOTICE '=== VERIFICACIÓN DEL SISTEMA DE SOPORTE V6 ===';
    RAISE NOTICE '';
    RAISE NOTICE '📊 RESUMEN:';
    RAISE NOTICE '- Tickets creados: %', tickets_count;
    RAISE NOTICE '- Respuestas creadas: %', responses_count;
    RAISE NOTICE '- Funciones creadas: %', functions_count;
    RAISE NOTICE '- Políticas RLS: %', policies_count;
    RAISE NOTICE '';
    RAISE NOTICE '📈 ESTADÍSTICAS:';
    RAISE NOTICE '%', stats_result;
    RAISE NOTICE '';
    
    IF tickets_count >= 2 AND responses_count >= 2 AND functions_count >= 3 AND policies_count >= 6 THEN
        RAISE NOTICE '✅ SISTEMA DE SOPORTE CONFIGURADO EXITOSAMENTE';
        RAISE NOTICE '';
        RAISE NOTICE '🚀 FUNCIONALIDADES DISPONIBLES:';
        RAISE NOTICE '- ✅ Numeración automática de tickets (VPS-YYYYMMDD-NNNN)';
        RAISE NOTICE '- ✅ Gestión completa de tickets y respuestas';
        RAISE NOTICE '- ✅ Sistema de archivos adjuntos';
        RAISE NOTICE '- ✅ Métricas y estadísticas en tiempo real';
        RAISE NOTICE '- ✅ Filtros avanzados y búsqueda';
        RAISE NOTICE '- ✅ Políticas de seguridad RLS';
        RAISE NOTICE '- ✅ Triggers automáticos para consistencia';
        RAISE NOTICE '';
        RAISE NOTICE '🌐 ACCESO: /admin/support';
        RAISE NOTICE '';
        RAISE NOTICE '📋 PRÓXIMOS PASOS:';
        RAISE NOTICE '1. Ejecutar: scripts/create-support-storage-fixed-v3.sql';
        RAISE NOTICE '2. Probar la interfaz en /admin/support';
        RAISE NOTICE '3. Crear tickets de prueba';
        RAISE NOTICE '4. Verificar upload de archivos';
    ELSE
        RAISE NOTICE '❌ ERROR EN LA CONFIGURACIÓN';
        RAISE NOTICE 'Revisa los logs anteriores para más detalles';
        RAISE NOTICE 'Tickets: % (esperado: >=2)', tickets_count;
        RAISE NOTICE 'Respuestas: % (esperado: >=2)', responses_count;
        RAISE NOTICE 'Funciones: % (esperado: >=3)', functions_count;
        RAISE NOTICE 'Políticas: % (esperado: >=6)', policies_count;
    END IF;
END $$;
