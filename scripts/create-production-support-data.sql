-- Script para crear datos de prueba realistas en producción
-- Ejecutar en Supabase SQL Editor (PRODUCCIÓN)

-- =====================================================
-- CREAR DATOS DE PRUEBA REALISTAS
-- =====================================================

DO $$
BEGIN
    RAISE NOTICE '=== CREANDO DATOS DE PRUEBA PARA PRODUCCIÓN ===';
END $$;

-- Insertar tickets de soporte variados
INSERT INTO support_tickets (
    subject, description, priority, category, status, 
    user_name, user_email, company_name, metadata, created_at
) VALUES 
-- Tickets críticos y urgentes
(
    'Error crítico en la aplicación móvil',
    'La aplicación móvil se cierra inesperadamente al intentar crear un nuevo servicio. Esto está afectando a todos nuestros técnicos en campo.',
    'critical', 'technical', 'open',
    'Carlos Mendoza', 'carlos.mendoza@pestcontrol.cl', 'PestControl Chile',
    '{"device": "iPhone 13", "app_version": "2.1.4", "ios_version": "16.5", "error_code": "CRASH_001"}',
    NOW() - INTERVAL '2 hours'
),
(
    'Consulta sobre facturación mensual',
    'Necesito aclarar algunos cargos que aparecen en la factura de este mes. Hay servicios que no reconozco.',
    'medium', 'billing', 'in_progress',
    'María González', 'maria.gonzalez@fumigaciones.cl', 'Fumigaciones del Sur',
    '{"invoice_number": "INV-2025-001234", "disputed_amount": 150000}',
    NOW() - INTERVAL '1 day'
),
(
    'Integración con WhatsApp Business',
    'Queremos integrar nuestro sistema con WhatsApp Business para enviar notificaciones automáticas a los clientes.',
    'low', 'feature_request', 'open',
    'Roberto Silva', 'roberto.silva@controlplagas.cl', 'Control de Plagas Ltda.',
    '{"whatsapp_number": "+56912345678", "expected_messages": 500}',
    NOW() - INTERVAL '3 days'
),
(
    'Lentitud extrema en carga de reportes',
    'Los reportes mensuales tardan más de 5 minutos en cargar. Antes tardaban segundos. Esto está afectando nuestra productividad.',
    'high', 'performance', 'in_progress',
    'Ana Martínez', 'ana.martinez@servicios.cl', 'Servicios Sanitarios SA',
    '{"report_type": "monthly", "load_time": "5+ minutes", "data_range": "last_6_months"}',
    NOW() - INTERVAL '4 hours'
),
(
    'No puedo acceder a mi cuenta desde ayer',
    'Desde ayer no puedo iniciar sesión. Me dice que la contraseña es incorrecta pero estoy seguro que es la correcta.',
    'urgent', 'account', 'open',
    'Luis Torres', 'luis.torres@desinfecciones.cl', 'Desinfecciones Norte',
    '{"last_login": "2025-09-11 14:30:00", "failed_attempts": 5, "ip_address": "192.168.1.100"}',
    NOW() - INTERVAL '1 day'
),
(
    'Falla crítica en API de inventario',
    'La API de inventario está devolviendo errores 500. No podemos actualizar el stock de productos químicos.',
    'urgent', 'integration', 'open',
    'Patricia López', 'patricia.lopez@fumigadora.cl', 'Fumigadora Central',
    '{"api_endpoint": "/api/inventory", "error_code": 500, "last_success": "2025-09-11 09:15:00"}',
    NOW() - INTERVAL '6 hours'
),
(
    'Consulta sobre certificaciones de seguridad',
    'Necesitamos información sobre las certificaciones de seguridad que maneja el sistema para cumplir con las normativas.',
    'medium', 'security', 'waiting_response',
    'Diego Ramírez', 'diego.ramirez@control.cl', 'Control Integral',
    '{"compliance_type": "ISO27001", "audit_date": "2025-10-15"}',
    NOW() - INTERVAL '2 days'
),
(
    'Capacitación para equipo de nuevos técnicos',
    'Contratamos 5 técnicos nuevos y necesitamos capacitación sobre el uso del sistema móvil.',
    'low', 'training', 'open',
    'Carmen Flores', 'carmen.flores@plagascontrol.cl', 'Plagas Control Profesional',
    '{"new_technicians": 5, "training_type": "mobile_app", "preferred_date": "2025-09-20"}',
    NOW() - INTERVAL '1 week'
),
(
    'Configurar notificaciones automáticas por email',
    'Queremos configurar notificaciones automáticas para cuando se complete un servicio y cuando se programe uno nuevo.',
    'medium', 'notifications', 'resolved',
    'Andrés Morales', 'andres.morales@sanitaria.cl', 'Sanitaria del Pacífico',
    '{"notification_types": ["service_completed", "service_scheduled"], "email_template": "custom"}',
    NOW() - INTERVAL '3 days'
),
(
    'Error al exportar reportes a Excel',
    'Cuando intento exportar reportes a Excel, el archivo se descarga corrupto o vacío.',
    'medium', 'bug_report', 'closed',
    'Valentina Castro', 'valentina.castro@desratizacion.cl', 'Desratización Profesional',
    '{"export_format": "xlsx", "report_size": "large", "browser": "Chrome 116"}',
    NOW() - INTERVAL '5 days'
),
(
    'Solicitud de backup completo de datos',
    'Necesitamos un backup completo de todos nuestros datos para migrar a un nuevo servidor.',
    'low', 'backup', 'open',
    'Francisco Herrera', 'francisco.herrera@exterminadores.cl', 'Exterminadores Profesionales',
    '{"backup_type": "full", "data_size": "~50GB", "migration_date": "2025-10-01"}',
    NOW() - INTERVAL '1 week'
),
(
    'Ajustar permisos de usuarios por departamento',
    'Necesitamos configurar permisos específicos para que cada departamento solo vea su información.',
    'medium', 'permissions', 'in_progress',
    'Isabella Rojas', 'isabella.rojas@controlpro.cl', 'Control Profesional SpA',
    '{"departments": ["ventas", "operaciones", "administracion"], "permission_level": "departmental"}',
    NOW() - INTERVAL '2 days'
);

-- =====================================================
-- CREAR RESPUESTAS DE EJEMPLO
-- =====================================================

DO $$
DECLARE
    ticket_record RECORD;
BEGIN
    RAISE NOTICE '=== CREANDO RESPUESTAS DE EJEMPLO ===';
    
    -- Agregar respuestas a algunos tickets
    FOR ticket_record IN 
        SELECT id, ticket_number, subject, status 
        FROM support_tickets 
        WHERE status IN ('in_progress', 'waiting_response', 'resolved', 'closed')
        ORDER BY created_at DESC 
        LIMIT 6
    LOOP
        -- Respuesta del administrador
        INSERT INTO support_ticket_responses (
            ticket_id, message, author_name, author_email, 
            response_type, is_internal, created_at
        ) VALUES (
            ticket_record.id,
            CASE 
                WHEN ticket_record.status = 'in_progress' THEN 
                    'Hemos recibido tu reporte y nuestro equipo técnico está investigando el problema. Te mantendremos informado del progreso.'
                WHEN ticket_record.status = 'waiting_response' THEN 
                    'Hemos revisado tu consulta. ¿Podrías proporcionarnos más detalles sobre el problema específico que estás experimentando?'
                WHEN ticket_record.status = 'resolved' THEN 
                    'El problema ha sido solucionado. Hemos implementado las mejoras solicitadas. Por favor confirma que todo funciona correctamente.'
                WHEN ticket_record.status = 'closed' THEN 
                    'Ticket cerrado exitosamente. La solución ha sido implementada y verificada. Gracias por tu paciencia.'
                ELSE 'Gracias por contactarnos. Estamos revisando tu solicitud.'
            END,
            'Soporte Técnico VeriPest',
            'soporte@veripest.com',
            'admin_response',
            false,
            NOW() - INTERVAL '1 hour'
        );
        
        -- Respuesta del cliente (solo para algunos)
        IF ticket_record.status IN ('waiting_response', 'resolved') THEN
            INSERT INTO support_ticket_responses (
                ticket_id, message, author_name, author_email, 
                response_type, is_internal, created_at
            ) VALUES (
                ticket_record.id,
                CASE 
                    WHEN ticket_record.status = 'waiting_response' THEN 
                        'Gracias por la respuesta. El problema ocurre específicamente cuando intentamos acceder desde dispositivos móviles durante las horas peak.'
                    WHEN ticket_record.status = 'resolved' THEN 
                        'Perfecto, ya probé la solución y funciona correctamente. Muchas gracias por la rápida respuesta.'
                    ELSE 'Gracias por la atención.'
                END,
                (SELECT user_name FROM support_tickets WHERE id = ticket_record.id),
                (SELECT user_email FROM support_tickets WHERE id = ticket_record.id),
                'user_response',
                false,
                NOW() - INTERVAL '30 minutes'
            );
        END IF;
        
        RAISE NOTICE '✅ Respuestas creadas para ticket %', ticket_record.ticket_number;
    END LOOP;
END $$;

-- =====================================================
-- ACTUALIZAR TIMESTAMPS PARA TICKETS RESUELTOS/CERRADOS
-- =====================================================

DO $$
BEGIN
    RAISE NOTICE '=== ACTUALIZANDO TIMESTAMPS ===';
END $$;

-- Actualizar resolved_at para tickets resueltos
UPDATE support_tickets 
SET resolved_at = created_at + INTERVAL '2 days'
WHERE status = 'resolved';

-- Actualizar closed_at para tickets cerrados
UPDATE support_tickets 
SET closed_at = created_at + INTERVAL '3 days'
WHERE status = 'closed';

-- Actualizar updated_at para tickets con respuestas
UPDATE support_tickets 
SET updated_at = NOW() - INTERVAL '30 minutes'
WHERE id IN (
    SELECT DISTINCT ticket_id 
    FROM support_ticket_responses
);

-- =====================================================
-- MOSTRAR RESUMEN DE DATOS CREADOS
-- =====================================================

DO $$
DECLARE
    total_tickets INTEGER;
    total_responses INTEGER;
    tickets_by_status RECORD;
BEGIN
    RAISE NOTICE '=== RESUMEN DE DATOS CREADOS ===';
    
    -- Contar tickets totales
    SELECT COUNT(*) INTO total_tickets FROM support_tickets;
    RAISE NOTICE '📊 Total de tickets: %', total_tickets;
    
    -- Contar respuestas totales
    SELECT COUNT(*) INTO total_responses FROM support_ticket_responses;
    RAISE NOTICE '💬 Total de respuestas: %', total_responses;
    
    -- Mostrar distribución por estado
    RAISE NOTICE '📈 Distribución por estado:';
    FOR tickets_by_status IN 
        SELECT status, COUNT(*) as count 
        FROM support_tickets 
        GROUP BY status 
        ORDER BY count DESC
    LOOP
        RAISE NOTICE '  - %: % tickets', tickets_by_status.status, tickets_by_status.count;
    END LOOP;
    
    RAISE NOTICE '';
    RAISE NOTICE '🎉 DATOS DE PRODUCCIÓN CREADOS EXITOSAMENTE';
    RAISE NOTICE '📋 Tickets creados con empresas chilenas del sector control de plagas';
    RAISE NOTICE '💼 Incluye casos realistas: errores críticos, consultas de facturación, integraciones';
    RAISE NOTICE '🔄 Estados variados: abiertos, en progreso, resueltos, cerrados';
    RAISE NOTICE '📱 Metadata detallada para debugging y análisis';
END $$;

-- Mostrar algunos tickets creados
SELECT 
    ticket_number,
    LEFT(subject, 50) || '...' as subject_preview,
    user_name,
    company_name,
    status,
    priority,
    category,
    created_at
FROM support_tickets 
ORDER BY created_at DESC;
