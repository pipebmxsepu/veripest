-- Verificar y corregir estructura de base de datos - VERSIÓN FINAL

-- 1. Verificar estructura de user_profiles
SELECT column_name, data_type, is_nullable 
FROM information_schema.columns 
WHERE table_name = 'user_profiles' 
AND table_schema = 'public';

-- 2. Corregir políticas de user_profiles (usar 'id' en lugar de 'user_id')
DROP POLICY IF EXISTS "Enable read access for authenticated users" ON user_profiles;
DROP POLICY IF EXISTS "Enable insert for authenticated users" ON user_profiles;
DROP POLICY IF EXISTS "Enable update for own profile" ON user_profiles;
DROP POLICY IF EXISTS "Users can view public reports and own reports" ON user_profiles;
DROP POLICY IF EXISTS "Admins can manage all reports" ON user_profiles;

-- Crear políticas simples sin recursión
CREATE POLICY "Allow authenticated users to read profiles" ON user_profiles
    FOR SELECT USING (auth.uid() IS NOT NULL);

CREATE POLICY "Allow authenticated users to insert profiles" ON user_profiles
    FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Allow authenticated users to update own profile" ON user_profiles
    FOR UPDATE USING (id = auth.uid());

-- 3. Corregir políticas de support_tickets
DROP POLICY IF EXISTS "Enable all for authenticated users" ON support_tickets;
DROP POLICY IF EXISTS "Admins can manage support tickets" ON support_tickets;

CREATE POLICY "Allow all operations on support_tickets" ON support_tickets
    FOR ALL USING (auth.uid() IS NOT NULL);

-- 4. Corregir políticas de custom_reports (no 'reports')
DROP POLICY IF EXISTS "Users can view public reports and own reports" ON custom_reports;
DROP POLICY IF EXISTS "Admins can manage all reports" ON custom_reports;

CREATE POLICY "Allow all operations on custom_reports" ON custom_reports
    FOR ALL USING (auth.uid() IS NOT NULL);

-- 5. Corregir políticas de scheduled_reports
DROP POLICY IF EXISTS "Admins can manage scheduled reports" ON scheduled_reports;

CREATE POLICY "Allow all operations on scheduled_reports" ON scheduled_reports
    FOR ALL USING (auth.uid() IS NOT NULL);

-- 6. Corregir políticas de report_history
DROP POLICY IF EXISTS "Admins can view report history" ON report_history;

CREATE POLICY "Allow all operations on report_history" ON report_history
    FOR ALL USING (auth.uid() IS NOT NULL);

-- 7. Corregir políticas de system_metrics
DROP POLICY IF EXISTS "Admins can manage system metrics" ON system_metrics;

CREATE POLICY "Allow all operations on system_metrics" ON system_metrics
    FOR ALL USING (auth.uid() IS NOT NULL);

-- 8. Verificar que existe la relación entre company_subscriptions y plans
ALTER TABLE company_subscriptions DROP CONSTRAINT IF EXISTS fk_company_subscriptions_plan_id;
ALTER TABLE company_subscriptions 
ADD CONSTRAINT fk_company_subscriptions_plan_id 
FOREIGN KEY (plan_id) REFERENCES plans(id);

-- 9. Insertar configuraciones básicas si no existen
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

-- 10. Crear algunas plantillas de notificación básicas si no existen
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

-- 11. Insertar datos de ejemplo para analytics si no hay empresas
INSERT INTO companies (name, email, phone, address, plan_id, status) 
SELECT 
    'Empresa Demo ' || generate_series,
    'demo' || generate_series || '@ejemplo.com',
    '+56912345' || LPAD(generate_series::text, 3, '0'),
    'Dirección Demo ' || generate_series,
    (SELECT id FROM plans ORDER BY RANDOM() LIMIT 1),
    'active'
FROM generate_series(1, 5)
WHERE NOT EXISTS (SELECT 1 FROM companies LIMIT 1);

-- 12. Insertar suscripciones de ejemplo
INSERT INTO company_subscriptions (company_id, plan_id, status, start_date, end_date, monthly_revenue)
SELECT 
    c.id,
    c.plan_id,
    'active',
    CURRENT_DATE - INTERVAL '30 days',
    CURRENT_DATE + INTERVAL '11 months',
    CASE 
        WHEN p.name ILIKE '%básico%' THEN 50000
        WHEN p.name ILIKE '%profesional%' THEN 100000
        WHEN p.name ILIKE '%empresarial%' THEN 200000
        ELSE 75000
    END
FROM companies c
JOIN plans p ON c.plan_id = p.id
WHERE NOT EXISTS (SELECT 1 FROM company_subscriptions WHERE company_id = c.id);

-- 13. Mostrar estructura final de tablas importantes
SELECT 'user_profiles' as table_name, count(*) as records FROM user_profiles
UNION ALL
SELECT 'support_tickets' as table_name, count(*) as records FROM support_tickets
UNION ALL
SELECT 'system_settings' as table_name, count(*) as records FROM system_settings
UNION ALL
SELECT 'companies' as table_name, count(*) as records FROM companies
UNION ALL
SELECT 'plans' as table_name, count(*) as records FROM plans
UNION ALL
SELECT 'company_subscriptions' as table_name, count(*) as records FROM company_subscriptions;
