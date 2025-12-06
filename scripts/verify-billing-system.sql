-- Script para verificar que el sistema de facturación está completo y funcionando

-- 1. Verificar estructura de tablas principales
SELECT 'companies' as table_name, count(*) as records FROM companies
UNION ALL
SELECT 'plans' as table_name, count(*) as records FROM plans
UNION ALL
SELECT 'company_subscriptions' as table_name, count(*) as records FROM company_subscriptions
UNION ALL
SELECT 'invoices' as table_name, count(*) as records FROM invoices
UNION ALL
SELECT 'system_settings' as table_name, count(*) as records FROM system_settings
UNION ALL
SELECT 'notification_templates' as table_name, count(*) as records FROM notification_templates;

-- 2. Verificar que las empresas tienen planes asignados
SELECT 
    'Empresas con plan asignado' as metric,
    COUNT(*) as value
FROM companies 
WHERE plan_id IS NOT NULL
UNION ALL
SELECT 
    'Empresas sin plan asignado' as metric,
    COUNT(*) as value
FROM companies 
WHERE plan_id IS NULL;

-- 3. Verificar suscripciones por estado
SELECT 
    COALESCE(status, 'NULL') as status,
    COUNT(*) as count,
    SUM(monthly_price) as total_monthly_revenue
FROM company_subscriptions 
GROUP BY status
ORDER BY count DESC;

-- 4. Verificar facturas por estado
SELECT 
    COALESCE(status, 'NULL') as status,
    COUNT(*) as count,
    SUM(total_amount) as total_amount
FROM invoices 
GROUP BY status
ORDER BY count DESC;

-- 5. Verificar configuraciones del sistema por categoría
SELECT 
    category,
    COUNT(*) as settings_count
FROM system_settings 
GROUP BY category
ORDER BY category;

-- 6. Verificar plantillas de notificación por tipo y categoría
SELECT 
    type,
    category,
    COUNT(*) as template_count,
    SUM(CASE WHEN is_active THEN 1 ELSE 0 END) as active_templates
FROM notification_templates 
GROUP BY type, category
ORDER BY type, category;

-- 7. Verificar relaciones entre tablas
SELECT 
    'Suscripciones con empresa válida' as check_name,
    COUNT(*) as count
FROM company_subscriptions cs
JOIN companies c ON cs.company_id = c.id
UNION ALL
SELECT 
    'Suscripciones con plan válido' as check_name,
    COUNT(*) as count
FROM company_subscriptions cs
JOIN plans p ON cs.plan_id = p.id
UNION ALL
SELECT 
    'Facturas con empresa válida' as check_name,
    COUNT(*) as count
FROM invoices i
JOIN companies c ON i.company_id = c.id;

-- 8. Mostrar algunas suscripciones de ejemplo con todos los datos
SELECT 
    c.name as company_name,
    p.name as plan_name,
    cs.monthly_price,
    cs.yearly_price,
    cs.discount_percentage,
    cs.status,
    cs.start_date,
    cs.next_billing_date,
    cs.notes
FROM company_subscriptions cs
JOIN companies c ON cs.company_id = c.id
JOIN plans p ON cs.plan_id = p.id
ORDER BY cs.created_at DESC
LIMIT 5;

-- 9. Verificar configuraciones críticas del sistema
SELECT 
    key,
    value,
    category,
    description
FROM system_settings 
WHERE key IN (
    'default_currency',
    'tax_rate',
    'invoice_due_days',
    'email_notifications_enabled',
    'maintenance_mode'
)
ORDER BY category, key;

-- 10. Verificar plantillas de notificación activas
SELECT 
    name,
    type,
    category,
    subject,
    is_active
FROM notification_templates 
WHERE is_active = true
ORDER BY category, name;
