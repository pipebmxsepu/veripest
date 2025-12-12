-- =====================================================
-- AGREGAR SISTEMA DE FOTOS OBLIGATORIAS Y GPS TRACKING
-- =====================================================

-- 1. Agregar columnas de fotos por dispositivo a inspections
ALTER TABLE device_inspections 
ADD COLUMN IF NOT EXISTS device_photos TEXT[], -- Array de URLs de fotos
ADD COLUMN IF NOT EXISTS photos_count INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS minimum_photos_required INTEGER DEFAULT 1;

-- 2. Crear tabla de tracking GPS continuo durante servicio
CREATE TABLE IF NOT EXISTS service_gps_tracking (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_execution_id UUID REFERENCES service_executions(id) ON DELETE CASCADE,
    technician_id UUID REFERENCES user_profiles(id),
    
    -- Ubicación GPS
    latitude DECIMAL(10, 8) NOT NULL,
    longitude DECIMAL(11, 8) NOT NULL,
    accuracy DECIMAL(10, 2),
    altitude DECIMAL(10, 2),
    speed DECIMAL(10, 2),
    heading DECIMAL(10, 2),
    
    -- Metadata
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    battery_level INTEGER,
    is_moving BOOLEAN,
    
    -- Índices para análisis
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Índices para tracking
CREATE INDEX IF NOT EXISTS idx_gps_tracking_execution ON service_gps_tracking(service_execution_id);
CREATE INDEX IF NOT EXISTS idx_gps_tracking_technician ON service_gps_tracking(technician_id);
CREATE INDEX IF NOT EXISTS idx_gps_tracking_timestamp ON service_gps_tracking(timestamp);

-- 3. Crear tabla de anomalías detectadas
CREATE TABLE IF NOT EXISTS service_anomalies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_execution_id UUID REFERENCES service_executions(id) ON DELETE CASCADE,
    technician_id UUID REFERENCES user_profiles(id),
    
    -- Tipo de anomalía
    anomaly_type VARCHAR(50) CHECK (anomaly_type IN (
        'no_gps_movement',
        'too_fast_inspection',
        'missing_photos',
        'out_of_radius',
        'invalid_qr',
        'suspicious_pattern',
        'low_gps_accuracy',
        'inspection_sequence_anomaly'
    )),
    
    -- Severidad
    severity VARCHAR(20) CHECK (severity IN ('low', 'medium', 'high', 'critical')),
    
    -- Detalles
    description TEXT,
    device_inspection_id UUID REFERENCES device_inspections(id) ON DELETE SET NULL,
    anomaly_data JSONB, -- Datos adicionales del problema
    
    -- Estado
    status VARCHAR(20) CHECK (status IN ('pending', 'reviewed', 'resolved', 'false_positive')) DEFAULT 'pending',
    reviewed_by UUID REFERENCES user_profiles(id),
    reviewed_at TIMESTAMP WITH TIME ZONE,
    review_notes TEXT,
    
    -- Metadata
    detected_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Índices para anomalías
CREATE INDEX IF NOT EXISTS idx_anomalies_execution ON service_anomalies(service_execution_id);
CREATE INDEX IF NOT EXISTS idx_anomalies_technician ON service_anomalies(technician_id);
CREATE INDEX IF NOT EXISTS idx_anomalies_type ON service_anomalies(anomaly_type);
CREATE INDEX IF NOT EXISTS idx_anomalies_severity ON service_anomalies(severity);
CREATE INDEX IF NOT EXISTS idx_anomalies_status ON service_anomalies(status);

-- 4. Crear vista para análisis de trazabilidad
CREATE OR REPLACE VIEW service_verification_summary AS
SELECT 
    se.id as execution_id,
    se.scheduled_service_id,
    ss.client_id,
    ss.location_id,
    ss.technician_id,
    ss.scheduled_date,
    
    -- Estadísticas de inspección
    COUNT(DISTINCT di.id) as total_devices,
    COUNT(DISTINCT di.id) FILTER (WHERE di.qr_scanned = true) as devices_with_qr,
    COUNT(DISTINCT di.id) FILTER (WHERE di.photos_count >= di.minimum_photos_required) as devices_with_photos,
    
    -- Estadísticas de GPS
    COUNT(DISTINCT sgt.id) as gps_points_recorded,
    AVG(sgt.accuracy) as avg_gps_accuracy,
    
    -- Anomalías
    COUNT(DISTINCT sa.id) as total_anomalies,
    COUNT(DISTINCT sa.id) FILTER (WHERE sa.severity IN ('high', 'critical')) as critical_anomalies,
    
    -- Validación general
    (COUNT(DISTINCT di.id) FILTER (WHERE di.qr_scanned = true) * 100.0 / NULLIF(COUNT(DISTINCT di.id), 0)) as qr_verification_percentage,
    (COUNT(DISTINCT di.id) FILTER (WHERE di.photos_count >= di.minimum_photos_required) * 100.0 / NULLIF(COUNT(DISTINCT di.id), 0)) as photo_compliance_percentage
    
FROM service_executions se
LEFT JOIN scheduled_services ss ON se.scheduled_service_id = ss.id
LEFT JOIN device_inspections di ON di.service_execution_id = se.id
LEFT JOIN service_gps_tracking sgt ON sgt.service_execution_id = se.id
LEFT JOIN service_anomalies sa ON sa.service_execution_id = se.id
GROUP BY se.id, se.scheduled_service_id, ss.client_id, ss.location_id, ss.technician_id, ss.scheduled_date;

-- RLS Policies
ALTER TABLE service_gps_tracking ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_anomalies ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own GPS tracking" ON service_gps_tracking
FOR SELECT TO authenticated USING (
    technician_id = auth.uid()
    OR EXISTS (
        SELECT 1 FROM user_profiles up
        WHERE up.id = auth.uid()
        AND up.role IN ('global_admin', 'company_admin')
    )
);

CREATE POLICY "System can insert GPS tracking" ON service_gps_tracking
FOR INSERT TO authenticated WITH CHECK (
    technician_id = auth.uid()
);

CREATE POLICY "Users can view anomalies" ON service_anomalies
FOR SELECT TO authenticated USING (
    technician_id = auth.uid()
    OR EXISTS (
        SELECT 1 FROM user_profiles up
        WHERE up.id = auth.uid()
        AND up.role IN ('global_admin', 'company_admin', 'supervisor')
    )
);

CREATE POLICY "Supervisors can update anomalies" ON service_anomalies
FOR UPDATE TO authenticated USING (
    EXISTS (
        SELECT 1 FROM user_profiles up
        WHERE up.id = auth.uid()
        AND up.role IN ('global_admin', 'company_admin', 'supervisor')
    )
);

-- Comentarios
COMMENT ON TABLE service_gps_tracking IS 'Registro continuo de GPS durante ejecución de servicio';
COMMENT ON TABLE service_anomalies IS 'Registro de anomalías detectadas para revisión de supervisores';
COMMENT ON VIEW service_verification_summary IS 'Vista resumen de verificación y trazabilidad por servicio';
