-- Script para crear datos de prueba del sistema de soporte en PRODUCCIÓN
-- Ejecutar en Supabase SQL Editor

-- =====================================================
-- 1. LIMPIAR DATOS EXISTENTES (OPCIONAL)
-- =====================================================

SELECT '=== LIMPIANDO DATOS EXISTENTES ===' as info;

-- Eliminar datos de prueba anteriores si existen
DELETE FROM support_ticket_responses WHERE ticket_id IN (
    SELECT id FROM support_tickets WHERE user_email LIKE '%@test.com' OR user_email LIKE '%@prueba.com'
);

DELETE FROM support_attachments WHERE ticket_id IN (
    SELECT id FROM support_tickets WHERE user_email LIKE '%@test.com' OR user_email LIKE '%@prueba.com'
);

DELETE FROM support_tickets WHERE user_email LIKE '%@test.com' OR user_email LIKE '%@prueba.com';

-- =====================================================
-- 2. CREAR TICKETS DE PRUEBA VARIADOS
-- =====================================================

SELECT '=== CREANDO TICKETS DE PRUEBA ===' as info;

-- Ticket 1: Técnico - Alta prioridad
INSERT INTO support_tickets (
    subject, description, priority, status, category,
    user_name, user_email, company_name, metadata
) VALUES (
    'Error crítico en la aplicación móvil',
    'La aplicación se cierra inesperadamente al intentar generar reportes. Esto está afectando a todos nuestros técnicos en campo.',
    'urgent', 'open', 'technical',
    'Carlos Mendoza', 'carlos.mendoza@pestcontrol.cl', 'PestControl Chile',
    '{"device": "iPhone 13", "app_version": "2.1.4", "error_code": "ERR_REPORT_001"}'::jsonb
);

-- Ticket 2: Facturación - Media prioridad
INSERT INTO support_tickets (
    subject, description, priority, status, category,
    user_name, user_email, company_name, metadata
) VALUES (
    'Consulta sobre facturación mensual',
    'Necesito entender cómo se calculan los costos mensuales de nuestro plan. Hemos notado algunas discrepancias.',
    'medium', 'in_progress', 'billing',
    'María González', 'maria.gonzalez@fumigaciones.cl', 'Fumigaciones del Sur',
    '{"plan": "professional", "monthly_cost": 89990, "users": 15}'::jsonb
);

-- Ticket 3: Solicitud de función
INSERT INTO support_tickets (
    subject, description, priority, status, category,
    user_name, user_email, company_name, metadata
) VALUES (
    'Integración con WhatsApp Business',
    'Nos gustaría integrar nuestra plataforma con WhatsApp Business para enviar notificaciones automáticas a nuestros clientes.',
    'low', 'open', 'feature_request',
    'Roberto Silva', 'roberto.silva@controlplagas.cl', 'Control de Plagas Ltda.',
    '{"integration_type": "whatsapp", "expected_volume": 500, "use_case": "notifications"}'::jsonb
);

-- Ticket 4: Rendimiento
INSERT INTO support_tickets (
    subject, description, priority, status, category,
    user_name, user_email, company_name, metadata
) VALUES (
    'Lentitud en carga de reportes',
    'Los reportes mensuales tardan más de 2 minutos en cargar. Antes era mucho más rápido.',
    'high', 'in_progress', 'performance',
    'Ana Martínez', 'ana.martinez@sanitarios.cl', 'Servicios Sanitarios SA',
    '{"report_type": "monthly", "load_time": "2.5 minutes", "data_range": "12 months"}'::jsonb
);

-- Ticket 5: Cuenta/Acceso
INSERT INTO support_tickets (
    subject, description, priority, status, category,
    user_name, user_email, company_name, metadata
) VALUES (
    'No puedo acceder a mi cuenta',
    'Desde ayer no puedo iniciar sesión. Me dice que las credenciales son incorrectas pero estoy seguro que están bien.',
    'high', 'open', 'account',
    'Luis Torres', 'luis.torres@desinfecciones.cl', 'Desinfecciones Norte',
    '{"last_login": "2025-09-11", "error_message": "Invalid credentials", "attempts": 5}'::jsonb
);

-- Ticket 6: Integración
INSERT INTO support_tickets (
    subject, description, priority, status, category,
    user_name, user_email, company_name, metadata
) VALUES (
    'Problemas con API de terceros',
    'La integración con nuestro sistema de inventario está fallando. Los productos no se sincronizan correctamente.',
    'urgent', 'open', 'integration',
    'Patricia López', 'patricia.lopez@fumigadora.cl', 'Fumigadora Central',
    '{"api_endpoint": "/api/inventory/sync", "error_rate": "45%", "last_sync": "2025-09-10"}'::jsonb
);

-- Ticket 7: Seguridad
INSERT INTO support_tickets (
    subject, description, priority, status, category,
    user_name, user_email, company_name, metadata
) VALUES (
    'Consulta sobre seguridad de datos',
    'Necesitamos información sobre las medidas de seguridad implementadas para cumplir con la normativa chilena de protección de datos.',
    'medium', 'waiting_response', 'security',
    'Diego Ramírez', 'diego.ramirez@controlintegral.cl', 'Control Integral',
    '{"compliance": "LOPD Chile", "data_types": ["personal", "financial"], "audit_date": "2025-10-15"}'::jsonb
);

-- Ticket 8: Capacitación
INSERT INTO support_tickets (
    subject, description, priority, status, category,
    user_name, user_email, company_name, metadata
) VALUES (
    'Solicitud de capacitación para nuevos usuarios',
    'Hemos contratado 5 técnicos nuevos y necesitamos capacitación sobre el uso de la plataforma.',
    'low', 'open', 'training',
    'Carmen Flores', 'carmen.flores@plagascontrol.cl', 'Plagas Control Profesional',
    '{"new_users": 5, "training_type": "platform_basics", "preferred_date": "2025-09-20"}'::jsonb
);

-- Ticket 9: Notificaciones
INSERT INTO support_tickets (
    subject, description, priority, status, category,
    user_name, user_email, company_name, metadata
) VALUES (
    'Configurar notificaciones por email',
    'Queremos configurar notificaciones automáticas por email cuando se completen los servicios.',
    'medium', 'resolved', 'notifications',
    'Andrés Morales', 'andres.morales@sanitaria.cl', 'Sanitaria del Pacífico',
    '{"notification_types": ["service_completed", "payment_due"], "email_template": "custom"}'::jsonb
);

-- Ticket 10: Reporte de bug
INSERT INTO support_tickets (
    subject, description, priority, status, category,
    user_name, user_email, company_name, metadata
) VALUES (
    'Error al exportar datos a Excel',
    'Cuando intento exportar los reportes a Excel, el archivo se descarga corrupto y no se puede abrir.',
    'medium', 'closed', 'bug_report',
    'Valentina Castro', 'valentina.castro@desratizacion.cl', 'Desratización Profesional',
    '{"export_format": "xlsx", "file_size": "corrupted", "browser": "Chrome 118", "os": "Windows 11"}'::jsonb
);

-- =====================================================
-- 3. AGREGAR RESPUESTAS A ALGUNOS TICKETS
-- =====================================================

SELECT '=== AGREGANDO RESPUESTAS DE EJEMPLO ===' as info;

-- Respuesta al ticket de facturación
INSERT INTO support_ticket_responses (
    ticket_id, message, is_internal, author_name, author_email, response_type
) 
SELECT 
    id,
    'Hemos revisado tu consulta sobre facturación. El costo se calcula basado en el número de usuarios activos y los servicios utilizados. Te enviaremos un desglose detallado por email.',
    false,
    'Soporte VeriPest',
    'soporte@veripest.com',
    'admin_response'
FROM support_tickets 
WHERE subject = 'Consulta sobre facturación mensual';

-- Respuesta al ticket de rendimiento
INSERT INTO support_ticket_responses (
    ticket_id, message, is_internal, author_name, author_email, response_type
) 
SELECT 
    id,
    'Hemos identificado el problema de rendimiento. Estamos optimizando las consultas de la base de datos. La mejora debería estar disponible en las próximas 24 horas.',
    false,
    'Equipo Técnico',
    'tecnico@veripest.com',
    'admin_response'
FROM support_tickets 
WHERE subject = 'Lentitud en carga de reportes';

-- Respuesta al ticket de seguridad
INSERT INTO support_ticket_responses (
    ticket_id, message, is_internal, author_name, author_email, response_type
) 
SELECT 
    id,
    'Te enviaremos por email toda la documentación sobre nuestras medidas de seguridad y certificaciones. Incluye información sobre encriptación, backups y cumplimiento normativo.',
    false,
    'Oficial de Seguridad',
    'seguridad@veripest.com',
    'admin_response'
FROM support_tickets 
WHERE subject = 'Consulta sobre seguridad de datos';

-- =====================================================
-- 4. ACTUALIZAR TIMESTAMPS DE RESOLUCIÓN
-- =====================================================

-- Marcar tickets resueltos con timestamp
UPDATE support_tickets 
SET resolved_at = NOW() - INTERVAL '2 hours'
WHERE status = 'resolved';

-- Marcar tickets cerrados con timestamp
UPDATE support_tickets 
SET closed_at = NOW() - INTERVAL '1 day',
    resolved_at = NOW() - INTERVAL '1 day 2 hours'
WHERE status = 'closed';

-- =====================================================
-- 5. MOSTRAR RESUMEN DE DATOS CREADOS
-- =====================================================

SELECT '=== RESUMEN DE DATOS CREADOS ===' as info;

-- Contar tickets por estado
SELECT 
    status,
    COUNT(*) as cantidad,
    ROUND(COUNT(*) * 100.0 / (SELECT COUNT(*) FROM support_tickets), 1) as porcentaje
FROM support_tickets 
GROUP BY status
ORDER BY 
    CASE status
        WHEN 'open' THEN 1
        WHEN 'in_progress' THEN 2
        WHEN 'waiting_response' THEN 3
        WHEN 'resolved' THEN 4
        WHEN 'closed' THEN 5
    END;

-- Contar tickets por prioridad
SELECT 
    priority,
    COUNT(*) as cantidad
FROM support_tickets 
GROUP BY priority
ORDER BY 
    CASE priority
        WHEN 'critical' THEN 1
        WHEN 'urgent' THEN 2
        WHEN 'high' THEN 3
        WHEN 'medium' THEN 4
        WHEN 'low' THEN 5
    END;

-- Contar tickets por categoría
SELECT 
    category,
    COUNT(*) as cantidad
FROM support_tickets 
GROUP BY category
ORDER BY cantidad DESC;

-- Contar respuestas
SELECT 
    COUNT(*) as total_respuestas,
    COUNT(DISTINCT ticket_id) as tickets_con_respuestas
FROM support_ticket_responses;

-- =====================================================
-- 6. MENSAJE FINAL DE CONFIRMACIÓN
-- =====================================================

DO $$
DECLARE
    total_tickets INTEGER;
    total_responses INTEGER;
    open_tickets INTEGER;
    in_progress_tickets INTEGER;
BEGIN
    SELECT COUNT(*) INTO total_tickets FROM support_tickets;
    SELECT COUNT(*) INTO total_responses FROM support_ticket_responses;
    SELECT COUNT(*) INTO open_tickets FROM support_tickets WHERE status = 'open';
    SELECT COUNT(*) INTO in_progress_tickets FROM support_tickets WHERE status = 'in_progress';
    
    RAISE NOTICE '';
    RAISE NOTICE '🎉 DATOS DE PRUEBA CREADOS EXITOSAMENTE';
    RAISE NOTICE '';
    RAISE NOTICE '📊 RESUMEN:';
    RAISE NOTICE '- Total de tickets: %', total_tickets;
    RAISE NOTICE '- Total de respuestas: %', total_responses;
    RAISE NOTICE '- Tickets abiertos: %', open_tickets;
    RAISE NOTICE '- Tickets en progreso: %', in_progress_tickets;
    RAISE NOTICE '';
    RAISE NOTICE '✅ El módulo de soporte ahora tiene datos para probar';
    RAISE NOTICE '🔄 Refresca la página /admin/support para ver los cambios';
    RAISE NOTICE '';
    RAISE NOTICE '🧪 PRÓXIMOS PASOS:';
    RAISE NOTICE '1. Refresca la página del módulo de soporte';
    RAISE NOTICE '2. Verifica que las métricas muestran números';
    RAISE NOTICE '3. Prueba los filtros y búsqueda';
    RAISE NOTICE '4. Crea un nuevo ticket de prueba';
    RAISE NOTICE '5. Prueba agregar respuestas';
END $$;
