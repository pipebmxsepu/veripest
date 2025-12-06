-- Corregir errores de base de datos y políticas RLS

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
    FOR UPDATE USING (id = auth.uid());

-- 3. Verificar que existe la relación entre company_subscriptions y subscription_plans
ALTER TABLE company_subscriptions 
ADD CONSTRAINT fk_company_subscriptions_plan_id 
FOREIGN KEY (plan_id) REFERENCES subscription_plans(id);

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

-- 7. Verificar que las tablas existen
SELECT 'system_settings' as table_name, count(*) as records FROM system_settings
UNION ALL
SELECT 'notification_templates' as table_name, count(*) as records FROM notification_templates
UNION ALL
SELECT 'support_tickets' as table_name, count(*) as records FROM support_tickets
UNION ALL
SELECT 'company_subscriptions' as table_name, count(*) as records FROM company_subscriptions
UNION ALL
SELECT 'subscription_plans' as table_name, count(*) as records FROM subscription_plans;
