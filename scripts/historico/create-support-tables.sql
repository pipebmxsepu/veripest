-- Crear tablas para el sistema de soporte
-- Ejecutar en Supabase SQL Editor

-- 1. Tabla de tickets de soporte
CREATE TABLE IF NOT EXISTS support_tickets (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    ticket_number VARCHAR(50) UNIQUE NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    priority VARCHAR(20) DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent', 'critical')),
    status VARCHAR(30) DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'waiting_response', 'resolved', 'closed')),
    category VARCHAR(50) DEFAULT 'general' CHECK (category IN ('technical', 'billing', 'general', 'feature_request', 'bug_report')),
    
    -- Relaciones
    company_id UUID REFERENCES companies(id) ON DELETE SET NULL,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    assigned_to UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    
    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    resolved_at TIMESTAMP WITH TIME ZONE,
    closed_at TIMESTAMP WITH TIME ZONE,
    
    -- Metadatos
    metadata JSONB DEFAULT '{}'::jsonb
);

-- 2. Tabla de respuestas/comentarios de tickets
CREATE TABLE IF NOT EXISTS support_ticket_responses (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    ticket_id UUID REFERENCES support_tickets(id) ON DELETE CASCADE,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    message TEXT NOT NULL,
    is_internal BOOLEAN DEFAULT false,
    attachments JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 3. Índices para optimizar consultas
CREATE INDEX IF NOT EXISTS idx_support_tickets_status ON support_tickets(status);
CREATE INDEX IF NOT EXISTS idx_support_tickets_priority ON support_tickets(priority);
CREATE INDEX IF NOT EXISTS idx_support_tickets_category ON support_tickets(category);
CREATE INDEX IF NOT EXISTS idx_support_tickets_company ON support_tickets(company_id);
CREATE INDEX IF NOT EXISTS idx_support_tickets_assigned ON support_tickets(assigned_to);
CREATE INDEX IF NOT EXISTS idx_support_tickets_created_at ON support_tickets(created_at);
CREATE INDEX IF NOT EXISTS idx_support_ticket_responses_ticket ON support_ticket_responses(ticket_id);

-- 4. Función para generar número de ticket automático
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
        CAST(SUBSTRING(ticket_number FROM 'TK-' || today_date || '-(.*)') AS INTEGER)
    ), 0) + 1
    INTO counter
    FROM support_tickets
    WHERE ticket_number LIKE 'TK-' || today_date || '-%';
    
    -- Generar número de ticket
    ticket_number := 'TK-' || today_date || '-' || LPAD(counter::TEXT, 4, '0');
    
    RETURN ticket_number;
END;
$$ LANGUAGE plpgsql;

-- 5. Trigger para generar número de ticket automáticamente
CREATE OR REPLACE FUNCTION set_ticket_number()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.ticket_number IS NULL OR NEW.ticket_number = '' THEN
        NEW.ticket_number := generate_ticket_number();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_set_ticket_number
    BEFORE INSERT ON support_tickets
    FOR EACH ROW
    EXECUTE FUNCTION set_ticket_number();

-- 6. Trigger para actualizar timestamps
CREATE OR REPLACE FUNCTION update_support_ticket_timestamps()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at := NOW();
    
    -- Si el estado cambia a 'resolved', establecer resolved_at
    IF OLD.status != 'resolved' AND NEW.status = 'resolved' THEN
        NEW.resolved_at := NOW();
    END IF;
    
    -- Si el estado cambia a 'closed', establecer closed_at
    IF OLD.status != 'closed' AND NEW.status = 'closed' THEN
        NEW.closed_at := NOW();
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_support_ticket_timestamps
    BEFORE UPDATE ON support_tickets
    FOR EACH ROW
    EXECUTE FUNCTION update_support_ticket_timestamps();

-- 7. Políticas RLS (Row Level Security)
ALTER TABLE support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_ticket_responses ENABLE ROW LEVEL SECURITY;

-- Política para admin global (puede ver todos los tickets)
CREATE POLICY "Global admin can manage all support tickets" ON support_tickets
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM user_profiles 
            WHERE user_id = auth.uid() 
            AND role = 'global_admin'
        )
    );

-- Política para company_admin (solo tickets de su empresa)
CREATE POLICY "Company admin can manage company support tickets" ON support_tickets
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM user_profiles up
            JOIN companies c ON c.id = up.company_id
            WHERE up.user_id = auth.uid() 
            AND up.role = 'company_admin'
            AND (support_tickets.company_id = c.id OR support_tickets.company_id IS NULL)
        )
    );

-- Política similar para respuestas
CREATE POLICY "Global admin can manage all ticket responses" ON support_ticket_responses
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM user_profiles 
            WHERE user_id = auth.uid() 
            AND role = 'global_admin'
        )
    );

CREATE POLICY "Company admin can manage company ticket responses" ON support_ticket_responses
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM user_profiles up
            JOIN companies c ON c.id = up.company_id
            JOIN support_tickets st ON st.id = support_ticket_responses.ticket_id
            WHERE up.user_id = auth.uid() 
            AND up.role = 'company_admin'
            AND (st.company_id = c.id OR st.company_id IS NULL)
        )
    );

-- Mensaje de confirmación
DO $$
BEGIN
    RAISE NOTICE 'Tablas de soporte creadas exitosamente';
    RAISE NOTICE 'Funciones y triggers configurados';
    RAISE NOTICE 'Políticas RLS aplicadas';
END $$;
