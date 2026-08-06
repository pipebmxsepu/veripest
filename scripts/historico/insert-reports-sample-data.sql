-- Insertar datos de ejemplo para el sistema de reportes
-- Ejecutar en Supabase SQL Editor

-- 1. Insertar reportes personalizados de ejemplo
INSERT INTO custom_reports (name, description, report_type, query_config, chart_config, filters, is_public, created_by) VALUES
(
    'Reporte Financiero Mensual',
    'Análisis completo de ingresos, gastos y métricas financieras mensuales',
    'financial',
    '{
        "tables": ["billing_invoices", "subscription_plans"],
        "metrics": ["total_revenue", "mrr", "arr", "churn_rate"],
        "groupBy": "month",
        "dateRange": "last_12_months"
    }',
    '{
        "type": "line",
        "title": "Evolución de Ingresos",
        "xAxis": "month",
        "yAxis": "revenue",
        "colors": ["#3b82f6", "#10b981", "#f59e0b"]
    }',
    '{
        "dateRange": {"type": "range", "default": "last_12_months"},
        "plan": {"type": "select", "options": ["all", "basic", "pro", "enterprise"]},
        "status": {"type": "select", "options": ["all", "paid", "pending", "overdue"]}
    }',
    true,
    (SELECT id FROM user_profiles WHERE role = 'super_admin' LIMIT 1)
),
(
    'Actividad de Usuarios',
    'Métricas de registro, actividad y retención de usuarios',
    'user_activity',
    '{
        "tables": ["user_profiles", "companies"],
        "metrics": ["new_users", "active_users", "retention_rate"],
        "groupBy": "week",
        "dateRange": "last_8_weeks"
    }',
    '{
        "type": "bar",
        "title": "Usuarios Activos por Semana",
        "xAxis": "week",
        "yAxis": "users",
        "colors": ["#8b5cf6", "#06b6d4"]
    }',
    '{
        "dateRange": {"type": "range", "default": "last_8_weeks"},
        "role": {"type": "select", "options": ["all", "company_admin", "technician"]},
        "status": {"type": "select", "options": ["all", "active", "inactive"]}
    }',
    true,
    (SELECT id FROM user_profiles WHERE role = 'super_admin' LIMIT 1)
),
(
    'Métricas de Soporte',
    'Análisis de tickets de soporte, tiempos de respuesta y satisfacción',
    'support',
    '{
        "tables": ["support_tickets"],
        "metrics": ["total_tickets", "avg_response_time", "resolution_rate"],
        "groupBy": "day",
        "dateRange": "last_30_days"
    }',
    '{
        "type": "area",
        "title": "Tickets de Soporte Diarios",
        "xAxis": "date",
        "yAxis": "tickets",
        "colors": ["#ef4444", "#f97316", "#10b981"]
    }',
    '{
        "dateRange": {"type": "range", "default": "last_30_days"},
        "priority": {"type": "select", "options": ["all", "low", "medium", "high", "urgent", "critical"]},
        "status": {"type": "select", "options": ["all", "open", "in_progress", "resolved", "closed"]}
    }',
    true,
    (SELECT id FROM user_profiles WHERE role = 'super_admin' LIMIT 1)
),
(
    'Dashboard Ejecutivo',
    'Vista general con KPIs principales del negocio',
    'custom',
    '{
        "widgets": [
            {"type": "metric", "title": "MRR", "value": "mrr", "format": "currency"},
            {"type": "metric", "title": "Usuarios Activos", "value": "active_users", "format": "number"},
            {"type": "chart", "title": "Ingresos vs Gastos", "type": "line"},
            {"type": "chart", "title": "Distribución de Planes", "type": "pie"}
        ]
    }',
    '{
        "type": "dashboard",
        "layout": "grid",
        "columns": 2,
        "colors": ["#3b82f6", "#10b981", "#f59e0b", "#ef4444"]
    }',
    '{
        "dateRange": {"type": "range", "default": "last_6_months"}
    }',
    true,
    (SELECT id FROM user_profiles WHERE role = 'super_admin' LIMIT 1)
),
(
    'Análisis Operacional',
    'Métricas de operaciones, eficiencia y rendimiento del sistema',
    'operational',
    '{
        "tables": ["companies", "user_profiles", "support_tickets"],
        "metrics": ["system_uptime", "avg_load_time", "error_rate"],
        "groupBy": "hour",
        "dateRange": "last_24_hours"
    }',
    '{
        "type": "line",
        "title": "Rendimiento del Sistema",
        "xAxis": "hour",
        "yAxis": "performance",
        "colors": ["#06b6d4", "#8b5cf6"]
    }',
    '{
        "dateRange": {"type": "range", "default": "last_24_hours"},
        "metric": {"type": "select", "options": ["all", "uptime", "load_time", "error_rate"]}
    }',
    false,
    (SELECT id FROM user_profiles WHERE role = 'super_admin' LIMIT 1)
);

-- 2. Insertar reportes programados de ejemplo
INSERT INTO scheduled_reports (report_id, name, schedule_type, schedule_config, recipients, next_send_at, created_by) VALUES
(
    (SELECT id FROM custom_reports WHERE name = 'Reporte Financiero Mensual' LIMIT 1),
    'Reporte Financiero - Envío Mensual',
    'monthly',
    '{
        "day": 1,
        "hour": 9,
        "minute": 0,
        "timezone": "America/Mexico_City"
    }',
    '["admin@veripest.com", "finance@veripest.com", "ceo@veripest.com"]',
    '2024-02-01 09:00:00+00',
    (SELECT id FROM user_profiles WHERE role = 'super_admin' LIMIT 1)
),
(
    (SELECT id FROM custom_reports WHERE name = 'Actividad de Usuarios' LIMIT 1),
    'Reporte de Usuarios - Envío Semanal',
    'weekly',
    '{
        "day": 1,
        "hour": 8,
        "minute": 0,
        "timezone": "America/Mexico_City"
    }',
    '["admin@veripest.com", "marketing@veripest.com"]',
    '2024-01-22 08:00:00+00',
    (SELECT id FROM user_profiles WHERE role = 'super_admin' LIMIT 1)
),
(
    (SELECT id FROM custom_reports WHERE name = 'Métricas de Soporte' LIMIT 1),
    'Reporte de Soporte - Envío Diario',
    'daily',
    '{
        "hour": 18,
        "minute": 0,
        "timezone": "America/Mexico_City"
    }',
    '["support@veripest.com", "admin@veripest.com"]',
    '2024-01-16 18:00:00+00',
    (SELECT id FROM user_profiles WHERE role = 'super_admin' LIMIT 1)
);

-- 3. Insertar historial de reportes (simulado)
INSERT INTO report_history (scheduled_report_id, report_id, sent_to, sent_at, status) VALUES
(
    (SELECT id FROM scheduled_reports WHERE name = 'Reporte Financiero - Envío Mensual' LIMIT 1),
    (SELECT id FROM custom_reports WHERE name = 'Reporte Financiero Mensual' LIMIT 1),
    '["admin@veripest.com", "finance@veripest.com", "ceo@veripest.com"]',
    '2024-01-01 09:00:00+00',
    'sent'
),
(
    (SELECT id FROM scheduled_reports WHERE name = 'Reporte de Usuarios - Envío Semanal' LIMIT 1),
    (SELECT id FROM custom_reports WHERE name = 'Actividad de Usuarios' LIMIT 1),
    '["admin@veripest.com", "marketing@veripest.com"]',
    '2024-01-15 08:00:00+00',
    'sent'
),
(
    (SELECT id FROM scheduled_reports WHERE name = 'Reporte de Soporte - Envío Diario' LIMIT 1),
    (SELECT id FROM custom_reports WHERE name = 'Métricas de Soporte' LIMIT 1),
    '["support@veripest.com", "admin@veripest.com"]',
    '2024-01-15 18:00:00+00',
    'sent'
);

-- 4. Insertar métricas del sistema (cache de ejemplo)
INSERT INTO system_metrics (metric_type, metric_name, metric_value, metric_data, period_start, period_end) VALUES
-- Métricas financieras
('financial', 'mrr', 15750.00, '{"currency": "USD", "growth": 12.5}', '2024-01-01', '2024-01-31'),
('financial', 'arr', 189000.00, '{"currency": "USD", "growth": 15.2}', '2024-01-01', '2024-12-31'),
('financial', 'churn_rate', 3.2, '{"unit": "percentage", "trend": "down"}', '2024-01-01', '2024-01-31'),
('financial', 'total_revenue', 18500.00, '{"currency": "USD", "invoices": 45}', '2024-01-01', '2024-01-31'),

-- Métricas de usuarios
('user_activity', 'total_users', 1250, '{"active": 1100, "inactive": 150}', '2024-01-01', '2024-01-31'),
('user_activity', 'new_users', 85, '{"growth": 8.5}', '2024-01-01', '2024-01-31'),
('user_activity', 'active_users', 1100, '{"retention": 88.0}', '2024-01-01', '2024-01-31'),
('user_activity', 'retention_rate', 88.0, '{"unit": "percentage", "trend": "up"}', '2024-01-01', '2024-01-31'),

-- Métricas de soporte
('support', 'total_tickets', 156, '{"open": 23, "resolved": 133}', '2024-01-01', '2024-01-31'),
('support', 'avg_response_time', 4.2, '{"unit": "hours", "target": 6.0}', '2024-01-01', '2024-01-31'),
('support', 'resolution_rate', 85.3, '{"unit": "percentage", "target": 90.0}', '2024-01-01', '2024-01-31'),
('support', 'satisfaction_score', 4.6, '{"unit": "stars", "max": 5.0}', '2024-01-01', '2024-01-31'),

-- Métricas operacionales
('operational', 'system_uptime', 99.8, '{"unit": "percentage", "target": 99.9}', '2024-01-01', '2024-01-31'),
('operational', 'avg_load_time', 1.2, '{"unit": "seconds", "target": 2.0}', '2024-01-01', '2024-01-31'),
('operational', 'error_rate', 0.05, '{"unit": "percentage", "target": 0.1}', '2024-01-01', '2024-01-31'),
('operational', 'api_calls', 125000, '{"successful": 124937, "failed": 63}', '2024-01-01', '2024-01-31');

-- Comentario final: Datos de ejemplo insertados exitosamente
