-- Crear tablas para el sistema de reportes y analytics
-- Ejecutar en Supabase SQL Editor

-- 1. Tabla para reportes personalizados
CREATE TABLE IF NOT EXISTS custom_reports (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    report_type VARCHAR(50) NOT NULL CHECK (report_type IN ('financial', 'operational', 'user_activity', 'support', 'custom')),
    query_config JSONB NOT NULL, -- Configuración de la consulta
    chart_config JSONB, -- Configuración del gráfico
    filters JSONB, -- Filtros aplicables
    is_public BOOLEAN DEFAULT false,
    created_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. Tabla para reportes programados
CREATE TABLE IF NOT EXISTS scheduled_reports (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    report_id UUID REFERENCES custom_reports(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    schedule_type VARCHAR(20) NOT NULL CHECK (schedule_type IN ('daily', 'weekly', 'monthly', 'quarterly')),
    schedule_config JSONB NOT NULL, -- Configuración del horario
    recipients JSONB NOT NULL, -- Lista de emails
    last_sent_at TIMESTAMP WITH TIME ZONE,
    next_send_at TIMESTAMP WITH TIME ZONE,
    is_active BOOLEAN DEFAULT true,
    created_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3. Tabla para historial de reportes enviados
CREATE TABLE IF NOT EXISTS report_history (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    scheduled_report_id UUID REFERENCES scheduled_reports(id) ON DELETE CASCADE,
    report_id UUID REFERENCES custom_reports(id) ON DELETE CASCADE,
    sent_to JSONB NOT NULL, -- Lista de emails que recibieron el reporte
    sent_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    status VARCHAR(20) DEFAULT 'sent' CHECK (status IN ('sent', 'failed', 'pending')),
    error_message TEXT,
    file_url TEXT -- URL del archivo PDF generado
);

-- 4. Tabla para métricas del sistema (cache)
CREATE TABLE IF NOT EXISTS system_metrics (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    metric_type VARCHAR(50) NOT NULL,
    metric_name VARCHAR(100) NOT NULL,
    metric_value NUMERIC NOT NULL,
    metric_data JSONB, -- Datos adicionales
    period_start TIMESTAMP WITH TIME ZONE NOT NULL,
    period_end TIMESTAMP WITH TIME ZONE NOT NULL,
    calculated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(metric_type, metric_name, period_start, period_end)
);

-- 5. Índices para mejor rendimiento
CREATE INDEX IF NOT EXISTS idx_custom_reports_type ON custom_reports(report_type);
CREATE INDEX IF NOT EXISTS idx_custom_reports_created_by ON custom_reports(created_by);
CREATE INDEX IF NOT EXISTS idx_scheduled_reports_active ON scheduled_reports(is_active, next_send_at);
CREATE INDEX IF NOT EXISTS idx_report_history_sent_at ON report_history(sent_at);
CREATE INDEX IF NOT EXISTS idx_system_metrics_type_period ON system_metrics(metric_type, period_start, period_end);

-- 6. Políticas RLS
ALTER TABLE custom_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE scheduled_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE report_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE system_metrics ENABLE ROW LEVEL SECURITY;

-- Políticas para custom_reports
DROP POLICY IF EXISTS "Users can view public reports and own reports" ON custom_reports;
CREATE POLICY "Users can view public reports and own reports" ON custom_reports
    FOR SELECT USING (
        is_public = true OR 
        created_by = auth.uid() OR
        EXISTS (
            SELECT 1 FROM user_profiles up 
            WHERE up.id = auth.uid() AND up.role IN ('super_admin', 'admin')
        )
    );

DROP POLICY IF EXISTS "Admins can manage all reports" ON custom_reports;
CREATE POLICY "Admins can manage all reports" ON custom_reports
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM user_profiles up 
            WHERE up.id = auth.uid() AND up.role IN ('super_admin', 'admin')
        )
    );

-- Políticas para scheduled_reports
DROP POLICY IF EXISTS "Admins can manage scheduled reports" ON scheduled_reports;
CREATE POLICY "Admins can manage scheduled reports" ON scheduled_reports
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM user_profiles up 
            WHERE up.id = auth.uid() AND up.role IN ('super_admin', 'admin')
        )
    );

-- Políticas para report_history
DROP POLICY IF EXISTS "Admins can view report history" ON report_history;
CREATE POLICY "Admins can view report history" ON report_history
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM user_profiles up 
            WHERE up.id = auth.uid() AND up.role IN ('super_admin', 'admin')
        )
    );

-- Políticas para system_metrics
DROP POLICY IF EXISTS "Admins can manage system metrics" ON system_metrics;
CREATE POLICY "Admins can manage system metrics" ON system_metrics
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM user_profiles up 
            WHERE up.id = auth.uid() AND up.role IN ('super_admin', 'admin')
        )
    );

-- 7. Función para actualizar updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- 8. Triggers para updated_at
DROP TRIGGER IF EXISTS update_custom_reports_updated_at ON custom_reports;
CREATE TRIGGER update_custom_reports_updated_at
    BEFORE UPDATE ON custom_reports
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_scheduled_reports_updated_at ON scheduled_reports;
CREATE TRIGGER update_scheduled_reports_updated_at
    BEFORE UPDATE ON scheduled_reports
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Comentario final: Tablas de reportes creadas exitosamente
