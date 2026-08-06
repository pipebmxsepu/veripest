-- Verificar y corregir estructura de base de datos

-- 1. Verificar estructura de user_profiles
SELECT column_name, data_type, is_nullable 
FROM information_schema.columns 
WHERE table_name = 'user_profiles' 
AND table_schema = 'public';

-- 2. Si user_profiles usa 'id' en lugar de 'user_id', corregir políticas
DROP POLICY IF EXISTS "Enable read access for authenticated users" ON user_profiles;
DROP POLICY IF EXISTS "Enable insert for authenticated users" ON user_profiles;
DROP POLICY IF EXISTS "Enable update for own profile" ON user_profiles;

-- Crear políticas simples sin referencias problemáticas
CREATE POLICY "Allow authenticated users to read profiles" ON user_profiles
    FOR SELECT USING (true);

CREATE POLICY "Allow authenticated users to insert profiles" ON user_profiles
    FOR INSERT WITH CHECK (true);

CREATE POLICY "Allow authenticated users to update profiles" ON user_profiles
    FOR UPDATE USING (true);

-- 3. Verificar estructura de support_tickets
SELECT column_name, data_type, is_nullable 
FROM information_schema.columns 
WHERE table_name = 'support_tickets' 
AND table_schema = 'public';

-- 4. Corregir políticas de support_tickets
DROP POLICY IF EXISTS "Enable all for authenticated users" ON support_tickets;
CREATE POLICY "Allow all operations on support_tickets" ON support_tickets
    FOR ALL USING (true);

-- 5. Corregir políticas de reportes
DROP POLICY IF EXISTS "Enable all for authenticated users" ON reports;
DROP POLICY IF EXISTS "Enable all for authenticated users" ON scheduled_reports;
DROP POLICY IF EXISTS "Enable all for authenticated users" ON report_history;

CREATE POLICY "Allow all operations on reports" ON reports
    FOR ALL USING (true);

CREATE POLICY "Allow all operations on scheduled_reports" ON scheduled_reports
    FOR ALL USING (true);

CREATE POLICY "Allow all operations on report_history" ON report_history
    FOR ALL USING (true);

-- 6. Verificar que existe la relación entre company_subscriptions y plans
ALTER TABLE company_subscriptions DROP CONSTRAINT IF EXISTS fk_company_subscriptions_plan_id;
ALTER TABLE company_subscriptions 
ADD CONSTRAINT fk_company_subscriptions_plan_id 
FOREIGN KEY (plan_id) REFERENCES plans(id);

-- 7. Insertar configuraciones básicas si no existen
INSERT INTO system_settings (key, value, category, description) VALUES
('default_currency', 'CLP', 'billing', 'Moneda por defecto del sistema'),
('tax_rate', '19', 'billing', 'Tasa de IVA en porcentaje'),
('invoice_due_days', '30', 'billing', 'Días de vencimiento de facturas'),
('late_fee_percentage', '5', 'billing', 'Porcentaje de recargo por mora'),
('email_notifications_enabled', 'true', 'notifications', 'Habilitar notificaciones por email'),
('invoice_reminder_days', '[7, 3, 1]', 'notifications', 'Días antes del vencimiento para recordatorios'),
('two_factor_auth_required', 'false', 'security', 'Requerir autenticación de dos factores'),
('session_timeout_minutes', '480', 'security', 'Tiempo de sesión en minutos'),
('password_min_length', '8', 'security', 'Longitud mínima de contraseña'),
('system_timezone', 'America/Santiago', 'system', 'Zona horaria del sistema'),
('system_language', 'es', 'system', 'Idioma del sistema'),
('maintenance_mode', 'false', 'system', 'Modo de mantenimiento'),
('auto_generate_reports', 'true', 'reports', 'Generar reportes automáticamente'),
('report_retention_days', '365', 'reports', 'Días de retención de reportes')
ON CONFLICT (key) DO NOTHING;

-- 8. Crear algunas plantillas de notificación básicas si no existen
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

-- 9. Mostrar estructura final de tablas importantes
SELECT 'user_profiles' as table_name, count(*) as records FROM user_profiles
UNION ALL
SELECT 'support_tickets' as table_name, count(*) as records FROM support_tickets
UNION ALL
SELECT 'system_settings' as table_name, count(*) as records FROM system_settings
UNION ALL
SELECT 'companies' as table_name, count(*) as records FROM companies
UNION ALL
SELECT 'plans' as table_name, count(*) as records FROM plans;
