-- Crear tablas para configuraciones del sistema
CREATE TABLE IF NOT EXISTS system_settings (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  category VARCHAR(50) NOT NULL, -- 'billing', 'notifications', 'security', 'system', 'integrations'
  key VARCHAR(100) NOT NULL,
  value JSONB NOT NULL,
  description TEXT,
  is_encrypted BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_by UUID REFERENCES auth.users(id),
  UNIQUE(category, key)
);

-- Crear tabla para plantillas de notificaciones
CREATE TABLE IF NOT EXISTS notification_templates (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  type VARCHAR(50) NOT NULL, -- 'email', 'sms', 'whatsapp'
  category VARCHAR(50) NOT NULL, -- 'welcome', 'invoice', 'reminder', 'service_complete'
  subject VARCHAR(200),
  content TEXT NOT NULL,
  variables JSONB, -- Variables disponibles para la plantilla
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(name, type)
);

-- Crear tabla para configuraciones de integraciones
CREATE TABLE IF NOT EXISTS integration_settings (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  provider VARCHAR(50) NOT NULL, -- 'stripe', 'sendgrid', 'twilio', 'whatsapp'
  config JSONB NOT NULL, -- Configuración específica del proveedor
  is_active BOOLEAN DEFAULT TRUE,
  is_test_mode BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(provider)
);

-- Insertar configuraciones por defecto
INSERT INTO system_settings (category, key, value, description) VALUES
-- Configuraciones de facturación
('billing', 'default_currency', '"CLP"', 'Moneda por defecto del sistema'),
('billing', 'tax_rate', '0.19', 'Tasa de IVA (19% para Chile)'),
('billing', 'payment_terms_days', '30', 'Días de vencimiento por defecto'),
('billing', 'late_fee_percentage', '0.02', 'Recargo por mora (2%)'),

-- Configuraciones de notificaciones
('notifications', 'email_enabled', 'true', 'Habilitar notificaciones por email'),
('notifications', 'sms_enabled', 'false', 'Habilitar notificaciones por SMS'),
('notifications', 'whatsapp_enabled', 'false', 'Habilitar notificaciones por WhatsApp'),
('notifications', 'invoice_reminder_days', '[7, 3, 1]', 'Días antes del vencimiento para recordatorios'),

-- Configuraciones de seguridad
('security', 'require_2fa', 'false', 'Requerir autenticación de dos factores'),
('security', 'session_timeout_hours', '8', 'Tiempo de sesión en horas'),
('security', 'password_min_length', '8', 'Longitud mínima de contraseña'),
('security', 'password_require_special', 'true', 'Requerir caracteres especiales en contraseña'),

-- Configuraciones del sistema
('system', 'timezone', '"America/Santiago"', 'Zona horaria del sistema'),
('system', 'language', '"es"', 'Idioma por defecto'),
('system', 'maintenance_mode', 'false', 'Modo de mantenimiento'),
('system', 'max_file_size_mb', '10', 'Tamaño máximo de archivos en MB'),

-- Configuraciones de reportes
('reports', 'auto_generate_monthly', 'true', 'Generar reportes mensuales automáticamente'),
('reports', 'retention_months', '24', 'Meses de retención de reportes'),
('reports', 'email_reports_to', '[]', 'Emails para envío automático de reportes');

-- Insertar plantillas de notificaciones por defecto
INSERT INTO notification_templates (name, type, category, subject, content, variables) VALUES
('welcome_email', 'email', 'welcome', 'Bienvenido a VeriPest', 
 'Hola {{user_name}}, bienvenido a VeriPest. Tu cuenta ha sido creada exitosamente.', 
 '{"user_name": "Nombre del usuario", "company_name": "Nombre de la empresa"}'),

('invoice_email', 'email', 'invoice', 'Nueva factura - {{invoice_number}}', 
 'Estimado {{client_name}}, adjuntamos su factura {{invoice_number}} por ${{amount}}. Vence el {{due_date}}.', 
 '{"client_name": "Nombre del cliente", "invoice_number": "Número de factura", "amount": "Monto", "due_date": "Fecha de vencimiento"}'),

('service_complete_email', 'email', 'service_complete', 'Servicio completado - {{service_type}}', 
 'Su servicio de {{service_type}} ha sido completado exitosamente. Certificado adjunto.', 
 '{"service_type": "Tipo de servicio", "client_name": "Nombre del cliente", "completion_date": "Fecha de completado"}');

-- Habilitar RLS
ALTER TABLE system_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE integration_settings ENABLE ROW LEVEL SECURITY;

-- Políticas RLS (solo global_admin puede acceder)
CREATE POLICY "Global admin can manage system settings" ON system_settings
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM user_profiles up 
      WHERE up.id = auth.uid() AND up.role = 'global_admin'
    )
  );

CREATE POLICY "Global admin can manage notification templates" ON notification_templates
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM user_profiles up 
      WHERE up.id = auth.uid() AND up.role = 'global_admin'
    )
  );

CREATE POLICY "Global admin can manage integration settings" ON integration_settings
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM user_profiles up 
      WHERE up.id = auth.uid() AND up.role = 'global_admin'
    )
  );

-- Crear índices para mejor rendimiento
CREATE INDEX idx_system_settings_category ON system_settings(category);
CREATE INDEX idx_notification_templates_type ON notification_templates(type);
CREATE INDEX idx_notification_templates_category ON notification_templates(category);
CREATE INDEX idx_integration_settings_provider ON integration_settings(provider);

-- Función para actualizar updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Triggers para updated_at
CREATE TRIGGER update_system_settings_updated_at BEFORE UPDATE ON system_settings FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_notification_templates_updated_at BEFORE UPDATE ON notification_templates FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_integration_settings_updated_at BEFORE UPDATE ON integration_settings FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
