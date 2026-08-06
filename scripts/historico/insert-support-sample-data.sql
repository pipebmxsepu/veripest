-- Insertar datos de ejemplo para el sistema de soporte
-- SOLO ejecutar si no tienes datos reales

DO $$
DECLARE
    company_record RECORD;
    user_record RECORD;
    ticket_id UUID;
    i INTEGER;
BEGIN
    -- Solo crear datos si no hay tickets
    IF (SELECT COUNT(*) FROM support_tickets) = 0 THEN
        
        RAISE NOTICE 'Creando tickets de ejemplo...';
        
        -- Obtener algunas empresas para asociar tickets
        FOR company_record IN 
            SELECT id, name FROM companies LIMIT 3
        LOOP
            -- Crear 2-3 tickets por empresa
            FOR i IN 1..3 LOOP
                INSERT INTO support_tickets (
                    title,
                    description,
                    priority,
                    status,
                    category,
                    company_id,
                    created_by,
                    created_at
                ) VALUES (
                    CASE i
                        WHEN 1 THEN 'Problema con la facturación automática'
                        WHEN 2 THEN 'Solicitud de nueva funcionalidad para reportes'
                        WHEN 3 THEN 'Error al generar certificados PDF'
                    END,
                    CASE i
                        WHEN 1 THEN 'Hola, tenemos un problema con la generación automática de facturas. No se están creando correctamente al final del mes. ¿Podrían revisar la configuración?'
                        WHEN 2 THEN 'Nos gustaría solicitar una nueva funcionalidad para poder exportar reportes en formato Excel. Actualmente solo podemos ver los datos en pantalla.'
                        WHEN 3 THEN 'Al intentar generar certificados en PDF, aparece un error 500. Esto comenzó ayer por la tarde y afecta a todos nuestros técnicos.'
                    END,
                    CASE i
                        WHEN 1 THEN 'medium'
                        WHEN 2 THEN 'low'
                        WHEN 3 THEN 'high'
                    END,
                    CASE i
                        WHEN 1 THEN 'open'
                        WHEN 2 THEN 'in_progress'
                        WHEN 3 THEN 'resolved'
                    END,
                    CASE i
                        WHEN 1 THEN 'billing'
                        WHEN 2 THEN 'feature_request'
                        WHEN 3 THEN 'bug_report'
                    END,
                    company_record.id,
                    (SELECT id FROM auth.users LIMIT 1),
                    NOW() - INTERVAL '1 day' * (i-1)
                ) RETURNING id INTO ticket_id;
                
                -- Agregar algunas respuestas a los tickets
                IF i = 2 THEN -- Solo al ticket en progreso
                    INSERT INTO support_ticket_responses (
                        ticket_id,
                        user_id,
                        message,
                        is_internal,
                        created_at
                    ) VALUES (
                        ticket_id,
                        (SELECT id FROM auth.users LIMIT 1),
                        'Hemos recibido su solicitud y la hemos asignado al equipo de desarrollo. Estimamos que estará lista en la próxima actualización.',
                        false,
                        NOW() - INTERVAL '12 hours'
                    );
                END IF;
                
                RAISE NOTICE 'Ticket creado para empresa: % - Título: %', 
                    company_record.name, 
                    CASE i
                        WHEN 1 THEN 'Problema con la facturación automática'
                        WHEN 2 THEN 'Solicitud de nueva funcionalidad para reportes'
                        WHEN 3 THEN 'Error al generar certificados PDF'
                    END;
            END LOOP;
        END LOOP;
        
        -- Crear algunos tickets generales (sin empresa específica)
        INSERT INTO support_tickets (
            title,
            description,
            priority,
            status,
            category,
            company_id,
            created_by,
            created_at
        ) VALUES 
        (
            'Consulta sobre precios de planes empresariales',
            'Hola, somos una empresa de fumigación con 15 técnicos. Nos gustaría conocer los precios y características de los planes empresariales disponibles.',
            'low',
            'open',
            'general',
            NULL,
            (SELECT id FROM auth.users LIMIT 1),
            NOW() - INTERVAL '3 hours'
        ),
        (
            'Problema de rendimiento en horas pico',
            'Durante las horas pico (9-11 AM y 2-4 PM) la plataforma se vuelve muy lenta. ¿Están trabajando en optimizaciones?',
            'medium',
            'in_progress',
            'technical',
            NULL,
            (SELECT id FROM auth.users LIMIT 1),
            NOW() - INTERVAL '1 day'
        );
        
        RAISE NOTICE 'Datos de ejemplo del sistema de soporte creados exitosamente';
        RAISE NOTICE 'Total de tickets creados: %', (SELECT COUNT(*) FROM support_tickets);
        
    ELSE
        RAISE NOTICE 'Ya existen tickets de soporte, no se crearon datos de ejemplo';
    END IF;
END $$;
