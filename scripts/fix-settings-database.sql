-- =====================================================
-- SCRIPT: Corregir estructura de base de datos para Settings
-- PROPÓSITO: Crear tablas system_settings y notification_templates
-- =====================================================

-- Crear tabla system_settings si no existe
CREATE TABLE IF NOT EXISTS system_settings (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    key VARCHAR(100) UNIQUE NOT NULL,
    value TEXT NOT NULL,
    category VARCHAR(50) NOT NULL,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Crear tabla notification_templates si no existe
CREATE TABLE IF NOT EXISTS notification_templates (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    name VARCHAR(200) NOT NULL,
    type VARCHAR(20) NOT NULL CHECK (type IN ('email', 'sms', 'push', 'webhook')),
    category VARCHAR(50) NOT NULL,
    subject VARCHAR(500),
    content TEXT NOT NULL,
    variables TEXT,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Insertar configuraciones del sistema por defecto
INSERT INTO system_settings (key, value, category, description) VALUES
-- Configuraciones de Sistema
('system_timezone', 'America/Santiago', 'system', 'Zona horaria del sistema'),
('system_language', 'es', 'system', 'Idioma del sistema'),
('maintenance_mode', 'false', 'system', 'Modo de mantenimiento'),
('system_name', 'VeriPest', 'system', 'Nombre del sistema'),
('system_version', '1.0.0', 'system', 'Versión del sistema'),

-- Configuraciones de Facturación
('default_currency', 'CLP', 'billing', 'Moneda por defecto del sistema'),
('tax_rate', '19', 'billing', 'Tasa de IVA en porcentaje'),
('invoice_due_days', '30', 'billing', 'Días de vencimiento de facturas'),
('late_fee_percentage', '5', 'billing', 'Porcentaje de recargo por mora'),
('invoice_prefix', 'VPF', 'billing', 'Prefijo para números de factura'),
('auto_generate_invoices', 'true', 'billing', 'Generar facturas automáticamente'),

-- Configuraciones de Notificaciones
('email_notifications_enabled', 'true', 'notifications', 'Habilitar notificaciones por email'),
('invoice_reminder_days', '7,3,1', 'notifications', 'Días antes del vencimiento para recordatorios'),
('welcome_email_enabled', 'true', 'notifications', 'Enviar email de bienvenida'),
('service_completion_email', 'true', 'notifications', 'Enviar email al completar servicio'),
('payment_reminder_enabled', 'true', 'notifications', 'Enviar recordatorios de pago'),

-- Configuraciones de Seguridad
('two_factor_auth_required', 'false', 'security', 'Requerir autenticación de dos factores'),
('session_timeout_minutes', '480', 'security', 'Tiempo de sesión en minutos'),
('password_min_length', '8', 'security', 'Longitud mínima de contraseña'),
('max_login_attempts', '5', 'security', 'Máximo intentos de login'),
('account_lockout_minutes', '30', 'security', 'Minutos de bloqueo de cuenta'),

-- Configuraciones de Reportes
('auto_generate_reports', 'true', 'reports', 'Generar reportes automáticamente'),
('report_retention_days', '365', 'reports', 'Días de retención de reportes'),
('monthly_report_enabled', 'true', 'reports', 'Generar reporte mensual automático'),
('weekly_summary_enabled', 'true', 'reports', 'Generar resumen semanal'),

-- Configuraciones adicionales
('backup_frequency_hours', '24', 'system', 'Frecuencia de backup en horas'),
('max_file_upload_mb', '10', 'system', 'Tamaño máximo de archivo en MB'),
('api_rate_limit_per_minute', '100', 'security', 'Límite de requests por minuto')

ON CONFLICT (key) DO NOTHING;

-- Insertar plantillas de notificación por defecto
INSERT INTO notification_templates (name, type, category, subject, content, variables, is_active) VALUES
-- Plantillas de Bienvenida
('Bienvenida Usuario', 'email', 'welcome', 'Bienvenido a VeriPest - {{company_name}}', 
'Hola {{user_name}},

¡Bienvenido a VeriPest! Tu cuenta ha sido creada exitosamente.

Detalles de tu cuenta:
- Empresa: {{company_name}}
- Email: {{user_email}}
- Rol: {{user_role}}

Puedes acceder al sistema en: {{login_url}}

Si tienes alguna pregunta, no dudes en contactarnos.

Saludos,
El equipo de VeriPest', 
'user_name,company_name,user_email,user_role,login_url', true),

-- Plantillas de Facturación
('Factura Generada', 'email', 'invoice', 'Nueva Factura #{{invoice_number}} - {{company_name}}',
'Estimado {{contact_name}},

Se ha generado una nueva factura para su empresa {{company_name}}.

Detalles de la factura:
- Número: {{invoice_number}}
- Fecha de emisión: {{issue_date}}
- Fecha de vencimiento: {{due_date}}
- Monto: ${{amount}} + IVA
- Total: ${{total_amount}}

Puede descargar su factura desde el portal de cliente o contactarnos para cualquier consulta.

Gracias por confiar en VeriPest.

Saludos cordiales,
Equipo de Facturación VeriPest',
'contact_name,company_name,invoice_number,issue_date,due_date,amount,total_amount', true),

('Recordatorio de Pago', 'email', 'payment_reminder', 'Recordatorio: Factura #{{invoice_number}} vence en {{days_until_due}} días',
'Estimado {{contact_name}},

Le recordamos que la factura #{{invoice_number}} de {{company_name}} vence en {{days_until_due}} días.

Detalles:
- Fecha de vencimiento: {{due_date}}
- Monto total: ${{total_amount}}

Para evitar recargos por mora, le solicitamos realizar el pago antes de la fecha de vencimiento.

Gracias por su atención.

Equipo de Facturación VeriPest',
'contact_name,company_name,invoice_number,days_until_due,due_date,total_amount', true),

-- Plantillas de Servicios
('Servicio Completado', 'email', 'service_complete', 'Servicio Completado - {{service_type}} en {{client_address}}',
'Estimado {{client_name}},

Su servicio de {{service_type}} ha sido completado exitosamente.

Detalles del servicio:
- Fecha: {{service_date}}
- Técnico: {{technician_name}}
- Dirección: {{client_address}}
- Observaciones: {{service_notes}}

El certificado de servicio se encuentra adjunto a este email.

Próximo servicio programado: {{next_service_date}}

Gracias por confiar en nuestros servicios.

{{company_name}}',
'client_name,service_type,service_date,technician_name,client_address,service_notes,next_service_date,company_name', true),

('Recordatorio de Servicio', 'email', 'service_reminder', 'Recordatorio: Servicio programado para {{service_date}}',
'Estimado {{client_name}},

Le recordamos que tiene un servicio de {{service_type}} programado para el {{service_date}} a las {{service_time}}.

Detalles:
- Dirección: {{client_address}}
- Técnico asignado: {{technician_name}}
- Duración estimada: {{estimated_duration}}

Por favor, asegúrese de que alguien esté presente en la dirección indicada.

Si necesita reprogramar, contáctenos con al menos 24 horas de anticipación.

{{company_name}}
Teléfono: {{company_phone}}',
'client_name,service_type,service_date,service_time,client_address,technician_name,estimated_duration,company_name,company_phone', true),

-- Plantillas del Sistema
('Alerta del Sistema', 'email', 'system_alert', 'Alerta VeriPest: {{alert_type}}',
'Administrador,

Se ha detectado una alerta en el sistema VeriPest:

Tipo de alerta: {{alert_type}}
Severidad: {{severity}}
Fecha/Hora: {{alert_datetime}}
Descripción: {{alert_description}}

{{alert_details}}

Por favor, revise el sistema lo antes posible.

Sistema VeriPest',
'alert_type,severity,alert_datetime,alert_description,alert_details', true),

('Mantenimiento Programado', 'email', 'maintenance', 'Mantenimiento Programado - VeriPest',
'Estimados usuarios,

Les informamos que se realizará un mantenimiento programado del sistema VeriPest:

Fecha: {{maintenance_date}}
Hora de inicio: {{start_time}}
Duración estimada: {{duration}}
Servicios afectados: {{affected_services}}

Durante este período, el sistema no estará disponible.

Pedimos disculpas por las molestias ocasionadas.

Equipo Técnico VeriPest',
'maintenance_date,start_time,duration,affected_services', true),

-- Plantillas de Actividad de Usuario
('Nuevo Usuario Registrado', 'email', 'user_activity', 'Nuevo usuario registrado en {{company_name}}',
'Administrador,

Se ha registrado un nuevo usuario en la empresa {{company_name}}:

- Nombre: {{user_name}}
- Email: {{user_email}}
- Rol: {{user_role}}
- Fecha de registro: {{registration_date}}

El usuario ya puede acceder al sistema.

Sistema VeriPest',
'company_name,user_name,user_email,user_role,registration_date', true),

('Cambio de Contraseña', 'email', 'user_activity', 'Contraseña actualizada - VeriPest',
'Hola {{user_name}},

Tu contraseña ha sido actualizada exitosamente el {{change_date}} a las {{change_time}}.

Si no realizaste este cambio, por favor contacta inmediatamente al administrador del sistema.

Por seguridad, te recomendamos:
- Usar contraseñas únicas y seguras
- No compartir tus credenciales
- Cerrar sesión al terminar de usar el sistema

Saludos,
VeriPest',
'user_name,change_date,change_time', true),

('Suscripción Expirada', 'email', 'invoice', 'Suscripción Expirada - {{company_name}}',
'Estimado {{contact_name}},

La suscripción de {{company_name}} ha expirado el {{expiration_date}}.

Para continuar usando VeriPest, por favor:
1. Revise las facturas pendientes
2. Realice el pago correspondiente
3. Contacte a nuestro equipo de soporte si necesita ayuda

Su acceso al sistema será limitado hasta que se regularice el pago.

Equipo VeriPest
Soporte: {{support_email}}',
'contact_name,company_name,expiration_date,support_email', true)

ON CONFLICT (name) DO NOTHING;

-- Crear índices para mejorar performance
CREATE INDEX IF NOT EXISTS idx_system_settings_category ON system_settings(category);
CREATE INDEX IF NOT EXISTS idx_system_settings_key ON system_settings(key);
CREATE INDEX IF NOT EXISTS idx_notification_templates_type ON notification_templates(type);
CREATE INDEX IF NOT EXISTS idx_notification_templates_category ON notification_templates(category);
CREATE INDEX IF NOT EXISTS idx_notification_templates_active ON notification_templates(is_active);

-- Verificar que las tablas se crearon correctamente
SELECT 
    'system_settings' as table_name,
    COUNT(*) as records
FROM system_settings
UNION ALL
SELECT 
    'notification_templates' as table_name,
    COUNT(*) as records
FROM notification_templates;
