-- Actualizar tablas de soporte con mejoras (VERSIÓN CORREGIDA)
-- Ejecutar en Supabase SQL Editor

-- 1. Agregar columna 'critical' a la prioridad si no existe
DO $$
BEGIN
    -- Verificar si ya existe la restricción con 'critical'
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.check_constraints 
        WHERE constraint_name LIKE '%support_tickets_priority_check%' 
        AND check_clause LIKE '%critical%'
    ) THEN
        -- Eliminar restricción antigua
        ALTER TABLE support_tickets DROP CONSTRAINT IF EXISTS support_tickets_priority_check;
        
        -- Agregar nueva restricción con 'critical'
        ALTER TABLE support_tickets ADD CONSTRAINT support_tickets_priority_check 
        CHECK (priority IN ('low', 'medium', 'high', 'urgent', 'critical'));
        
        RAISE NOTICE 'Prioridad "critical" agregada exitosamente';
    ELSE
        RAISE NOTICE 'Prioridad "critical" ya existe';
    END IF;
END $$;

-- 2. ELIMINAR TRIGGER Y FUNCIÓN, luego RECREAR
-- Eliminar trigger primero
DROP TRIGGER IF EXISTS generate_ticket_number_trigger ON support_tickets;

-- Ahora eliminar la función
DROP FUNCTION IF EXISTS generate_ticket_number();

-- Recrear la función mejorada
CREATE OR REPLACE FUNCTION generate_ticket_number()
RETURNS TEXT AS $$
DECLARE
    today_date TEXT;
    counter INTEGER;
    ticket_number TEXT;
BEGIN
    -- Obtener fecha actual en formato YYYYMMDD
    today_date := TO_CHAR(NOW(), 'YYYYMMDD');
    
    -- Obtener el contador del día (mejorado)
    SELECT COALESCE(MAX(
        CAST(SUBSTRING(ticket_number FROM 'TK-' || today_date || '-(.*)') AS INTEGER)
    ), 0) + 1
    INTO counter
    FROM support_tickets
    WHERE ticket_number LIKE 'TK-' || today_date || '-%';
    
    -- Generar número de ticket con padding de 4 dígitos
    ticket_number := 'TK-' || today_date || '-' || LPAD(counter::TEXT, 4, '0');
    
    RETURN ticket_number;
END;
$$ LANGUAGE plpgsql;

-- Recrear el trigger
CREATE OR REPLACE FUNCTION set_ticket_number()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.ticket_number IS NULL OR NEW.ticket_number = '' THEN
        NEW.ticket_number := generate_ticket_number();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER generate_ticket_number_trigger
    BEFORE INSERT ON support_tickets
    FOR EACH ROW
    EXECUTE FUNCTION set_ticket_number();

-- 3. Mejorar las políticas RLS para mejor rendimiento (CORREGIDO)
DROP POLICY IF EXISTS "Global admin can manage all support tickets" ON support_tickets;
DROP POLICY IF EXISTS "Company admin can manage company support tickets" ON support_tickets;
DROP POLICY IF EXISTS "Admin can manage all support tickets" ON support_tickets;
DROP POLICY IF EXISTS "Global admin can manage all ticket responses" ON support_ticket_responses;
DROP POLICY IF EXISTS "Company admin can manage company ticket responses" ON support_ticket_responses;
DROP POLICY IF EXISTS "Admin can manage all ticket responses" ON support_ticket_responses;

-- Nuevas políticas optimizadas (CORREGIDAS)
CREATE POLICY "Admin can manage all support tickets" ON support_tickets
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM user_profiles 
            WHERE id = auth.uid() 
            AND role IN ('global_admin', 'super_admin')
        )
    );

CREATE POLICY "Company admin can manage company support tickets" ON support_tickets
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM user_profiles up
            WHERE up.id = auth.uid() 
            AND up.role = 'company_admin'
            AND (
                support_tickets.company_id = up.company_id 
                OR support_tickets.company_id IS NULL
            )
        )
    );

CREATE POLICY "Admin can manage all ticket responses" ON support_ticket_responses
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM user_profiles 
            WHERE id = auth.uid() 
            AND role IN ('global_admin', 'super_admin')
        )
    );

CREATE POLICY "Company admin can manage company ticket responses" ON support_ticket_responses
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM user_profiles up
            JOIN support_tickets st ON st.id = support_ticket_responses.ticket_id
            WHERE up.id = auth.uid() 
            AND up.role = 'company_admin'
            AND (st.company_id = up.company_id OR st.company_id IS NULL)
        )
    );

-- 4. Agregar índices adicionales para mejor rendimiento
CREATE INDEX IF NOT EXISTS idx_support_tickets_ticket_number ON support_tickets(ticket_number);
CREATE INDEX IF NOT EXISTS idx_support_tickets_title_search ON support_tickets USING gin(to_tsvector('spanish', title));
CREATE INDEX IF NOT EXISTS idx_support_tickets_description_search ON support_tickets USING gin(to_tsvector('spanish', description));

-- Mensaje de confirmación
DO $$
BEGIN
    RAISE NOTICE '✅ Tablas de soporte actualizadas exitosamente';
    RAISE NOTICE '✅ Trigger y función eliminados y recreados';
    RAISE NOTICE '✅ Políticas RLS optimizadas (CORREGIDAS)';
    RAISE NOTICE '✅ Índices de búsqueda agregados';
END $$;
