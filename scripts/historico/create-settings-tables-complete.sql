-- Crear tabla de configuraciones del sistema
CREATE TABLE IF NOT EXISTS system_settings (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    key VARCHAR(100) UNIQUE NOT NULL,
    value TEXT NOT NULL,
    category VARCHAR(50) NOT NULL,
    description TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Crear tabla de plantillas de notificación
CREATE TABLE IF NOT EXISTS notification_templates (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    name VARCHAR(200) UNIQUE NOT NULL,
    type VARCHAR(20) NOT NULL CHECK (type IN ('email', 'sms', 'push', 'webhook')),
    category VARCHAR(50) NOT NULL,
    subject VARCHAR(500) NOT NULL,
    content TEXT NOT NULL,
    variables TEXT DEFAULT '',
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Crear índices para mejor rendimiento
CREATE INDEX IF NOT EXISTS idx_system_settings_category ON system_settings(category);
CREATE INDEX IF NOT EXISTS idx_system_settings_key ON system_settings(key);
CREATE INDEX IF NOT EXISTS idx_notification_templates_type ON notification_templates(type);
CREATE INDEX IF NOT EXISTS idx_notification_templates_category ON notification_templates(category);
CREATE INDEX IF NOT EXISTS idx_notification_templates_active ON notification_templates(is_active);

-- Insertar configuraciones por defecto
INSERT INTO system_settings (key, value, category, description) VALUES
-- Configuraciones del Sistema
('system_name', 'VeriPest', 'system', 'Nombre del sistema'),
('system_timezone', 'America/Santiago', 'system', 'Zona horaria del sistema'),
('system_language', 'es', 'system', 'Idioma del sistema'),
('maintenance_mode', 'false', 'system', 'Modo de mantenimiento'),
('max_file_size_mb', '10', 'system', 'Tamaño máximo de archivo en MB'),
('session_timeout_minutes', '480', 'system', 'Tiempo de sesión en minutos'),

-- Configuraciones de Facturación
('default_currency', 'CLP', 'billing', 'Moneda por defecto del sistema'),
('tax_rate', '19', 'billing', 'Tasa de IVA en porcentaje'),
('invoice_due_days', '30', 'billing', 'Días de vencimiento de facturas'),
('late_fee_percentage', '5', 'billing', 'Porcentaje de recargo por mora'),
('invoice_prefix', 'INV', 'billing', 'Prefijo para números de factura'),
('auto_generate_invoice_number', 'true', 'billing', 'Generar números de factura automáticamente'),

-- Configuraciones de Notificaciones
('email_notifications_enabled', 'true', 'notifications', 'Habilitar notificaciones por email'),
('sms_notifications_enabled', 'false', 'notifications', 'Habilitar notificaciones por SMS'),
('push_notifications_enabled', 'true', 'notifications', 'Habilitar notificaciones push'),
('invoice_reminder_days', '7,3,1', 'notifications', 'Días antes del vencimiento para recordatorios'),
('from_email', 'noreply@veripest.com', 'notifications', 'Email remitente por defecto'),
('from_name', 'VeriPest', 'notifications', 'Nombre remitente por defecto'),

-- Configuraciones de Seguridad
('two_factor_auth_required', 'false', 'security', 'Requerir autenticación de dos factores'),
('password_min_length', '8', 'security', 'Longitud mínima de contraseña'),
('password_require_uppercase', 'true', 'security', 'Requerir mayúsculas en contraseña'),
('password_require_numbers', 'true', 'security', 'Requerir números en contraseña'),
('password_require_symbols', 'false', 'security', 'Requerir símbolos en contraseña'),
('max_login_attempts', '5', 'security', 'Máximo intentos de login'),
('lockout_duration_minutes', '15', 'security', 'Duración de bloqueo en minutos'),

-- Configuraciones de Reportes
('auto_generate_reports', 'true', 'reports', 'Generar reportes automáticamente'),
('report_retention_days', '365', 'reports', 'Días de retención de reportes'),
('daily_report_time', '08:00', 'reports', 'Hora para generar reportes diarios'),
('weekly_report_day', '1', 'reports', 'Día de la semana para reportes (1=Lunes)'),
('monthly_report_day', '1', 'reports', 'Día del mes para reportes mensuales')

ON CONFLICT (key) DO NOTHING;

-- Insertar plantillas de notificación por defecto
INSERT INTO notification_templates (name, type, category, subject, content, variables, is_active) VALUES
-- Plantillas de Bienvenida
('Bienvenida Usuario', 'email', 'welcome', 'Bienvenido a {{system_name}} - {{user_name}}', 
'Hola {{user_name}},

¡Bienvenido a {{system_name}}!

Tu cuenta ha sido creada exitosamente. Ahora puedes acceder a todas las funcionalidades de nuestro sistema de gestión de control de plagas.

Datos de tu cuenta:
- Email: {{user_email}}
- Empresa: {{company_name}}
- Rol: {{user_role}}

Si tienes alguna pregunta, no dudes en contactarnos.

Saludos,
El equipo de {{system_name}}', 
'system_name,user_name,user_email,company_name,user_role', true),

-- Plantillas de Facturación
('Factura Generada', 'email', 'invoice', 'Nueva factura #{{invoice_number}} - {{company_name}}',
'Estimado {{client_name}},

Se ha generado una nueva factura para su empresa.

Detalles de la factura:
- Número: {{invoice_number}}
- Fecha: {{invoice_date}}
- Monto: {{amount}} {{currency}}
- Fecha de vencimiento: {{due_date}}

Puede descargar su factura desde el portal de clientes o contactarnos para cualquier consulta.

Gracias por confiar en nuestros servicios.

Saludos,
{{company_name}}',
'client_name,invoice_number,invoice_date,amount,currency,due_date,company_name', true),

('Recordatorio de Pago', 'email', 'payment_reminder', 'Recordatorio: Factura #{{invoice_number}} vence {{days_until_due}}',
'Estimado {{client_name}},

Le recordamos que tiene una factura pendiente de pago.

Detalles:
- Número de factura: {{invoice_number}}
- Monto: {{amount}} {{currency}}
- Fecha de vencimiento: {{due_date}}
- Días hasta vencimiento: {{days_until_due}}

Por favor, procese el pago antes de la fecha de vencimiento para evitar recargos.

Gracias por su atención.

Saludos,
{{company_name}}',
'client_name,invoice_number,amount,currency,due_date,days_until_due,company_name', true),

-- Plantillas de Servicios
('Servicio Completado', 'email', 'service_complete', 'Servicio completado - {{service_type}} en {{location}}',
'Estimado {{client_name}},

Nos complace informarle que el servicio de {{service_type}} ha sido completado exitosamente.

Detalles del servicio:
- Tipo: {{service_type}}
- Ubicación: {{location}}
- Fecha: {{service_date}}
- Técnico: {{technician_name}}
- Observaciones: {{observations}}

El certificado de servicio estará disponible en su portal de cliente en las próximas 24 horas.

Gracias por confiar en nuestros servicios.

Saludos,
{{company_name}}',
'client_name,service_type,location,service_date,technician_name,observations,company_name', true),

('Recordatorio de Servicio', 'email', 'service_reminder', 'Recordatorio: Servicio programado para {{service_date}}',
'Estimado {{client_name}},

Le recordamos que tiene un servicio programado.

Detalles:
- Tipo de servicio: {{service_type}}
- Fecha: {{service_date}}
- Hora: {{service_time}}
- Ubicación: {{location}}
- Técnico asignado: {{technician_name}}

Por favor, asegúrese de que el área esté accesible para nuestro técnico.

Si necesita reprogramar, contáctenos con al menos 24 horas de anticipación.

Saludos,
{{company_name}}',
'client_name,service_type,service_date,service_time,location,technician_name,company_name', true),

-- Plantillas del Sistema
('Alerta del Sistema', 'email', 'system_alert', 'Alerta del Sistema: {{alert_type}}',
'Estimado administrador,

Se ha detectado una alerta en el sistema.

Detalles:
- Tipo de alerta: {{alert_type}}
- Descripción: {{alert_description}}
- Fecha y hora: {{alert_datetime}}
- Severidad: {{severity}}

Por favor, revise el sistema y tome las acciones necesarias.

Sistema: {{system_name}}',
'alert_type,alert_description,alert_datetime,severity,system_name', true),

('Mantenimiento Programado', 'email', 'maintenance', 'Mantenimiento programado - {{system_name}}',
'Estimados usuarios,

Les informamos que se realizará un mantenimiento programado del sistema.

Detalles:
- Fecha de inicio: {{maintenance_start}}
- Fecha de fin: {{maintenance_end}}
- Duración estimada: {{duration}}
- Descripción: {{maintenance_description}}

Durante este período, el sistema no estará disponible. Pedimos disculpas por las molestias.

Gracias por su comprensión.

Equipo de {{system_name}}',
'maintenance_start,maintenance_end,duration,maintenance_description,system_name', true)

ON CONFLICT (name) DO NOTHING;

-- Habilitar RLS (Row Level Security)
ALTER TABLE system_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_templates ENABLE ROW LEVEL SECURITY;

-- Crear políticas RLS para system_settings
CREATE POLICY "Admin can manage system settings" ON system_settings
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM user_profiles up
            WHERE up.user_id = auth.uid()
            AND up.role = 'global_admin'
        )
    );

-- Crear políticas RLS para notification_templates
CREATE POLICY "Admin can manage notification templates" ON notification_templates
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM user_profiles up
            WHERE up.user_id = auth.uid()
            AND up.role = 'global_admin'
        )
    );

-- Crear función para actualizar updated_at automáticamente
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Crear triggers para actualizar updated_at
CREATE TRIGGER update_system_settings_updated_at
    BEFORE UPDATE ON system_settings
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_notification_templates_updated_at
    BEFORE UPDATE ON notification_templates
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Comentarios en las tablas
COMMENT ON TABLE system_settings IS 'Configuraciones globales del sistema';
COMMENT ON TABLE notification_templates IS 'Plantillas para diferentes tipos de notificaciones';

COMMENT ON COLUMN system_settings.key IS 'Clave única de la configuración';
COMMENT ON COLUMN system_settings.value IS 'Valor de la configuración';
COMMENT ON COLUMN system_settings.category IS 'Categoría de la configuración (system, billing, notifications, security, reports)';
COMMENT ON COLUMN system_settings.description IS 'Descripción legible de la configuración';

COMMENT ON COLUMN notification_templates.name IS 'Nombre único de la plantilla';
COMMENT ON COLUMN notification_templates.type IS 'Tipo de notificación (email, sms, push, webhook)';
COMMENT ON COLUMN notification_templates.category IS 'Categoría de la plantilla';
COMMENT ON COLUMN notification_templates.subject IS 'Asunto de la notificación';
COMMENT ON COLUMN notification_templates.content IS 'Contenido de la plantilla con variables';
COMMENT ON COLUMN notification_templates.variables IS 'Lista de variables disponibles separadas por comas';
COMMENT ON COLUMN notification_templates.is_active IS 'Indica si la plantilla está activa';
