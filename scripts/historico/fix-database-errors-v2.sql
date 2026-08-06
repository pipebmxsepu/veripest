-- Corregir errores de base de datos y políticas RLS (VERSIÓN CORREGIDA)

-- 1. Eliminar políticas RLS problemáticas que causan recursión infinita
DROP POLICY IF EXISTS "Users can view own profile" ON user_profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON user_profiles;
DROP POLICY IF EXISTS "Global admins can view all profiles" ON user_profiles;
DROP POLICY IF EXISTS "Global admins can manage all profiles" ON user_profiles;

-- 2. Crear políticas RLS más simples y sin recursión
CREATE POLICY "Enable read access for authenticated users" ON user_profiles
    FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Enable insert for authenticated users" ON user_profiles
    FOR INSERT WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Enable update for own profile" ON user_profiles
    FOR UPDATE USING (user_id = auth.uid());

-- 3. Verificar que existe la relación entre company_subscriptions y plans (NO subscription_plans)
-- Primero eliminar constraint si existe
ALTER TABLE company_subscriptions DROP CONSTRAINT IF EXISTS fk_company_subscriptions_plan_id;
-- Crear la constraint correcta
ALTER TABLE company_subscriptions 
ADD CONSTRAINT fk_company_subscriptions_plan_id 
FOREIGN KEY (plan_id) REFERENCES plans(id);

-- 4. Corregir políticas de support_tickets
DROP POLICY IF EXISTS "Global admins can manage all tickets" ON support_tickets;
CREATE POLICY "Enable all for authenticated users" ON support_tickets
    FOR ALL USING (auth.role() = 'authenticated');

-- 5. Corregir políticas de reportes
DROP POLICY IF EXISTS "Global admins can manage all reports" ON reports;
DROP POLICY IF EXISTS "Global admins can manage all scheduled reports" ON scheduled_reports;
DROP POLICY IF EXISTS "Global admins can view all report history" ON report_history;

CREATE POLICY "Enable all for authenticated users" ON reports
    FOR ALL USING (auth.role() = 'authenticated');

CREATE POLICY "Enable all for authenticated users" ON scheduled_reports
    FOR ALL USING (auth.role() = 'authenticated');

CREATE POLICY "Enable all for authenticated users" ON report_history
    FOR ALL USING (auth.role() = 'authenticated');

-- 6. Insertar configuraciones básicas si no existen
INSERT INTO system_settings (key, value, category, description) VALUES
('default_currency', 'CLP', 'billing', 'Moneda por defecto del sistema'),
('tax_rate', 19, 'billing', 'Tasa de IVA en porcentaje'),
('invoice_due_days', 30, 'billing', 'Días de vencimiento de facturas'),
('late_fee_percentage', 5, 'billing', 'Porcentaje de recargo por mora'),
('email_notifications_enabled', true, 'notifications', 'Habilitar notificaciones por email'),
('invoice_reminder_days', '[7, 3, 1]', 'notifications', 'Días antes del vencimiento para recordatorios'),
('two_factor_auth_required', false, 'security', 'Requerir autenticación de dos factores'),
('session_timeout_minutes', 480, 'security', 'Tiempo de sesión en minutos'),
('password_min_length', 8, 'security', 'Longitud mínima de contraseña'),
('system_timezone', 'America/Santiago', 'system', 'Zona horaria del sistema'),
('system_language', 'es', 'system', 'Idioma del sistema'),
('maintenance_mode', false, 'system', 'Modo de mantenimiento'),
('auto_generate_reports', true, 'reports', 'Generar reportes automáticamente'),
('report_retention_days', 365, 'reports', 'Días de retención de reportes')
ON CONFLICT (key) DO NOTHING;

-- 7. Crear algunas plantillas de notificación básicas
INSERT INTO notification_templates (name, category, subject, body, variables) VALUES
('welcome_email', 'user', 'Bienvenido a VeriPest', 
 'Hola {{user_name}}, bienvenido a VeriPest. Tu cuenta ha sido creada exitosamente.', 
 '["user_name", "company_name"]'),
('invoice_reminder', 'billing', 'Recordatorio de Factura Pendiente', 
 'Estimado {{company_name}}, tienes una factura pendiente por ${{amount}} que vence el {{due_date}}.', 
 '["company_name", "amount", "due_date", "invoice_number"]'),
('service_completed', 'service', 'Servicio Completado', 
 'El servicio de control de plagas en {{location}} ha sido completado exitosamente.', 
 '["company_name", "location", "service_date", "technician_name"]')
ON CONFLICT (name) DO NOTHING;

-- 8. Verificar que las tablas existen y mostrar conteos
SELECT 
    'system_settings' as table_name, 
    count(*) as records,
    'Configuraciones del sistema' as description
FROM system_settings
UNION ALL
SELECT 
    'notification_templates' as table_name, 
    count(*) as records,
    'Plantillas de notificación' as description
FROM notification_templates
UNION ALL
SELECT 
    'support_tickets' as table_name, 
    count(*) as records,
    'Tickets de soporte' as description
FROM support_tickets
UNION ALL
SELECT 
    'company_subscriptions' as table_name, 
    count(*) as records,
    'Suscripciones de empresas' as description
FROM company_subscriptions
UNION ALL
SELECT 
    'plans' as table_name, 
    count(*) as records,
    'Planes disponibles' as description
FROM plans
UNION ALL
SELECT 
    'companies' as table_name, 
    count(*) as records,
    'Empresas registradas' as description
FROM companies;
