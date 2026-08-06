-- Corregir la función de generación de números de ticket
-- Ejecutar en Supabase SQL Editor

-- Eliminar trigger primero
DROP TRIGGER IF EXISTS generate_ticket_number_trigger ON support_tickets;

-- Eliminar la función
DROP FUNCTION IF EXISTS generate_ticket_number();

-- Recrear la función SIN ambigüedad de nombres
CREATE OR REPLACE FUNCTION generate_ticket_number()
RETURNS TEXT AS $$
DECLARE
    today_date TEXT;
    counter INTEGER;
    new_ticket_number TEXT;  -- Cambié el nombre para evitar ambigüedad
BEGIN
    -- Obtener fecha actual en formato YYYYMMDD
    today_date := TO_CHAR(NOW(), 'YYYYMMDD');
    
    -- Obtener el contador del día (sin ambigüedad)
    SELECT COALESCE(MAX(
        CAST(SUBSTRING(support_tickets.ticket_number FROM 'TK-' || today_date || '-(.*)') AS INTEGER)
    ), 0) + 1
    INTO counter
    FROM support_tickets
    WHERE support_tickets.ticket_number LIKE 'TK-' || today_date || '-%';
    
    -- Generar número de ticket con padding de 4 dígitos
    new_ticket_number := 'TK-' || today_date || '-' || LPAD(counter::TEXT, 4, '0');
    
    RETURN new_ticket_number;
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

-- Mensaje de confirmación
DO $$
BEGIN
    RAISE NOTICE '✅ Función de generación de tickets corregida';
    RAISE NOTICE '✅ Trigger recreado exitosamente';
END $$;
