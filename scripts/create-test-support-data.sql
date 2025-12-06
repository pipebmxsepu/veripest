-- Script para crear datos de prueba adicionales para el sistema de soporte
-- Ejecutar en Supabase SQL Editor

-- =====================================================
-- 1. INSERTAR TICKETS DE PRUEBA ADICIONALES
-- =====================================================

INSERT INTO support_tickets (
    subject,
    description,
    priority,
    category,
    status,
    user_name,
    user_email,
    company_name,
    metadata
) VALUES 
-- Tickets de diferentes prioridades y categorías
(
    'Error 500 en el dashboard principal',
    'Al intentar acceder al dashboard principal, aparece un error 500. Esto comenzó esta mañana y afecta a todos los usuarios de nuestra empresa.',
    'critical',
    'technical',
    'open',
    'Laura Fernández',
    'laura.fernandez@techcorp.com',
    'TechCorp Solutions',
    '{"browser": "Chrome", "version": "118.0", "os": "Windows 11"}'::jsonb
),
(
    'Solicitud de integración con Slack',
    'Necesitamos integrar nuestra plataforma con Slack para recibir notificaciones automáticas de los servicios programados.',
    'medium',
    'feature_request',
    'open',
    'Miguel Torres',
    'miguel.torres@pestcontrol.cl',
    'PestControl Chile',
    '{"integration_type": "slack", "notifications": ["service_scheduled", "service_completed"]}'::jsonb
),
(
    'Factura duplicada en el sistema',
    'Hemos detectado que la factura #2024-001234 aparece duplicada en nuestro sistema de facturación. Necesitamos que se corrija urgentemente.',
    'high',
    'billing',
    'in_progress',
    'Carmen Ruiz',
    'carmen.ruiz@fumigaciones.com',
    'Fumigaciones del Sur',
    '{"invoice_number": "2024-001234", "amount": 150000, "currency": "CLP"}'::jsonb
),
(
    'Manual de usuario actualizado',
    'Podrían enviarme el manual de usuario actualizado? El que tenemos es de la versión anterior y necesitamos capacitar a nuestro equipo.',
    'low',
    'general',
    'resolved',
    'Pedro Morales',
    'pedro.morales@controlplagas.cl',
    'Control de Plagas Morales',
    '{"requested_format": "PDF", "language": "Spanish"}'::jsonb
),
(
    'Bug en el módulo de reportes',
    'Al generar reportes mensuales, los gráficos no se muestran correctamente. Solo aparecen las tablas pero no las visualizaciones.',
    'medium',
    'bug_report',
    'waiting_response',
    'Andrea Vásquez',
    'andrea.vasquez@sanitarios.cl',
    'Servicios Sanitarios Vásquez',
    '{"module": "reports", "chart_types": ["bar", "pie", "line"], "browser": "Firefox"}'::jsonb
),
(
    'Cambio de plan empresarial',
    'Queremos actualizar nuestro plan actual al plan empresarial premium. ¿Podrían contactarnos para coordinar el cambio?',
    'medium',
    'billing',
    'open',
    'Francisco Herrera',
    'francisco.herrera@exterminadores.com',
    'Exterminadores Profesionales',
    '{"current_plan": "standard", "requested_plan": "premium", "users": 25}'::jsonb
),
(
    'Problema de rendimiento en móvil',
    'La aplicación móvil va muy lenta en dispositivos Android. Tarda mucho en cargar las listas de servicios y clientes.',
    'high',
    'performance',
    'in_progress',
    'Valentina Castro',
    'valentina.castro@plagascontrol.cl',
    'Plagas Control Ltda.',
    '{"device": "Samsung Galaxy S21", "android_version": "13", "app_version": "2.1.4"}'::jsonb
),
(
    'Capacitación para nuevos usuarios',
    'Necesitamos programar una capacitación para 5 nuevos usuarios que se incorporaron a nuestro equipo. ¿Cuándo podrían realizarla?',
    'medium',
    'training',
    'open',
    'Roberto Sánchez',
    'roberto.sanchez@fumigacionespro.cl',
    'Fumigaciones Pro',
    '{"new_users": 5, "preferred_schedule": "morning", "training_type": "online"}'::jsonb
);

-- =====================================================
-- 2. INSERTAR RESPUESTAS DE EJEMPLO
-- =====================================================

-- Obtener algunos ticket IDs para agregar respuestas
DO $$
DECLARE
    ticket_id_1 UUID;
    ticket_id_2 UUID;
    ticket_id_3 UUID;
BEGIN
    -- Obtener IDs de algunos tickets
    SELECT id INTO ticket_id_1 FROM support_tickets WHERE user_email = 'laura.fernandez@techcorp.com' LIMIT 1;
    SELECT id INTO ticket_id_2 FROM support_tickets WHERE user_email = 'carmen.ruiz@fumigaciones.com' LIMIT 1;
    SELECT id INTO ticket_id_3 FROM support_tickets WHERE user_email = 'pedro.morales@controlplagas.cl' LIMIT 1;
    
    -- Insertar respuestas si encontramos los tickets
    IF ticket_id_1 IS NOT NULL THEN
        INSERT INTO support_ticket_responses (
            ticket_id,
            message,
            author_name,
            author_email,
            response_type,
            is_internal
        ) VALUES (
            ticket_id_1,
            'Hemos recibido tu reporte sobre el error 500. Nuestro equipo técnico está investigando el problema. Te mantendremos informado sobre el progreso.',
            'Soporte Técnico',
            'soporte@veripest.com',
            'admin_response',
            false
        );
    END IF;
    
    IF ticket_id_2 IS NOT NULL THEN
        INSERT INTO support_ticket_responses (
            ticket_id,
            message,
            'Hemos identificado la factura duplicada #2024-001234. Estamos procesando la corrección y te enviaremos la factura corregida en las próximas 24 horas.',
            'Departamento de Facturación',
            'facturacion@veripest.com',
            'admin_response',
            false
        );
    END IF;
    
    IF ticket_id_3 IS NOT NULL THEN
        INSERT INTO support_ticket_responses (
            ticket_id,
            message,
            'Te hemos enviado el manual de usuario actualizado a tu correo electrónico. El documento incluye todas las nuevas funcionalidades de la versión 2.1.',
            'Soporte al Cliente',
            'soporte@veripest.com',
            'admin_response',
            false
        );
        
        -- Marcar este ticket como resuelto
        UPDATE support_tickets 
        SET status = 'resolved', resolved_at = NOW() 
        WHERE id = ticket_id_3;
    END IF;
END $$;

-- =====================================================
-- 3. MOSTRAR RESUMEN DE DATOS CREADOS
-- =====================================================

SELECT 'Resumen de datos de prueba creados:' as info;

SELECT 
    'Total de tickets:' as metric,
    COUNT(*)::text as value
FROM support_tickets
UNION ALL
SELECT 
    'Tickets por estado:' as metric,
    status || ': ' || COUNT(*)::text as value
FROM support_tickets
GROUP BY status
UNION ALL
SELECT 
    'Tickets por prioridad:' as metric,
    priority || ': ' || COUNT(*)::text as value
FROM support_tickets
GROUP BY priority
UNION ALL
SELECT 
    'Total de respuestas:' as metric,
    COUNT(*)::text as value
FROM support_ticket_responses;

-- =====================================================
-- 4. MOSTRAR ALGUNOS TICKETS PARA VERIFICAR
-- =====================================================

SELECT 'Últimos tickets creados:' as info;
SELECT 
    ticket_number,
    subject,
    user_name,
    company_name,
    status,
    priority,
    category,
    created_at
FROM support_tickets 
ORDER BY created_at DESC 
LIMIT 10;
