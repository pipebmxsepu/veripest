-- =====================================================
-- TABLA DE INSPECCIONES DE DISPOSITIVOS (VERSIÓN CORREGIDA)
-- =====================================================
-- Ejecutar este script en lugar del anterior

-- Primero eliminar la política anterior si existe
DROP POLICY IF EXISTS "Users can manage device inspections" ON device_inspections;

-- Crear la tabla si no existe
CREATE TABLE IF NOT EXISTS device_inspections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_execution_id UUID REFERENCES service_executions(id) ON DELETE CASCADE,
    device_id UUID REFERENCES client_location_devices(id) ON DELETE SET NULL,
    device_number VARCHAR(50) NOT NULL,
    device_type VARCHAR(100) NOT NULL,
    zone_name VARCHAR(255),
    
    -- Estado de inspección
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'inspected', 'skipped')),
    
    -- Datos de inspección
    condition VARCHAR(30) CHECK (condition IN ('good', 'damaged', 'needs_replacement', 'missing')),
    activity_level INTEGER CHECK (activity_level BETWEEN 0 AND 5),
    findings TEXT,
    actions_taken TEXT,
    
    -- Para estaciones de cebo
    bait_replaced BOOLEAN DEFAULT false,
    bait_consumed_percentage INTEGER CHECK (bait_consumed_percentage BETWEEN 0 AND 100),
    
    -- Foto
    photo_url TEXT,
    
    -- Timestamps
    inspected_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Índices
CREATE INDEX IF NOT EXISTS idx_device_inspections_execution ON device_inspections(service_execution_id);
CREATE INDEX IF NOT EXISTS idx_device_inspections_device ON device_inspections(device_id);
CREATE INDEX IF NOT EXISTS idx_device_inspections_status ON device_inspections(status);

-- RLS
ALTER TABLE device_inspections ENABLE ROW LEVEL SECURITY;

-- Política corregida - usa technician_id de scheduled_services en lugar de executed_by
CREATE POLICY "Users can manage device inspections" ON device_inspections
FOR ALL TO authenticated USING (
    EXISTS (
        SELECT 1 FROM service_executions se
        JOIN scheduled_services ss ON se.scheduled_service_id = ss.id
        JOIN user_profiles up ON up.id = auth.uid()
        WHERE se.id = device_inspections.service_execution_id
        AND (
            up.role IN ('global_admin', 'company_admin')
            OR ss.technician_id = auth.uid()
            OR up.company_id = ss.company_id
        )
    )
);

COMMENT ON TABLE device_inspections IS 'Registro de inspección de cada dispositivo durante un servicio';
