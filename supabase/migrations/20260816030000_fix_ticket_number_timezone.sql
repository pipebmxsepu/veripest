-- generate_ticket_number() usaba TO_CHAR(NOW(), 'YYYYMMDD') con el timezone
-- de sesion de la base de datos (UTC), mientras el resto de la app muestra
-- fechas en hora de Chile. Esto generaba tickets con numero fechado "manana"
-- durante la ventana UTC-Chile (~20:00 a 23:59 hora Chile), inconsistente
-- con la fecha de creacion mostrada en la UI.
CREATE OR REPLACE FUNCTION public.generate_ticket_number()
 RETURNS text
 LANGUAGE plpgsql
AS $function$
DECLARE
    today_date TEXT;
    sequence_num INTEGER;
    new_ticket_number TEXT;
BEGIN
    -- Formato: VPS-YYYYMMDD-NNNN
    today_date := TO_CHAR(NOW() AT TIME ZONE 'America/Santiago', 'YYYYMMDD');

    -- Obtener el siguiente numero de secuencia para hoy
    -- Usar alias para evitar ambiguedad
    SELECT COALESCE(MAX(
        CAST(SPLIT_PART(st.ticket_number, '-', 3) AS INTEGER)
    ), 0) + 1
    INTO sequence_num
    FROM support_tickets st
    WHERE st.ticket_number LIKE 'VPS-' || today_date || '-%';

    -- Formatear numero de ticket
    new_ticket_number := 'VPS-' || today_date || '-' || LPAD(sequence_num::TEXT, 4, '0');

    RETURN new_ticket_number;
END;
$function$;
