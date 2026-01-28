-- =====================================================
-- SISTEMA DE TRACKING Y VALIDACIÓN GPS
-- =====================================================

-- Agregar coordenadas GPS a dispositivos para validación precisa
ALTER TABLE client_location_devices 
ADD COLUMN IF NOT EXISTS latitude DECIMAL(10,8),
ADD COLUMN IF NOT EXISTS longitude DECIMAL(11,8),
ADD COLUMN IF NOT EXISTS gps_accuracy_meters DECIMAL(8,2);

-- Tracking GPS durante el servicio (por cada dispositivo inspeccionado)
CREATE TABLE IF NOT EXISTS device_inspection_gps (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    device_inspection_id UUID NOT NULL REFERENCES device_inspections(id) ON DELETE CASCADE,
    
    -- Ubicación del técnico al inspeccionar este dispositivo
    technician_latitude DECIMAL(10,8) NOT NULL,
    technician_longitude DECIMAL(11,8) NOT NULL,
    gps_accuracy_meters DECIMAL(8,2),
    
    -- Validación automática
    distance_from_location_meters DECIMAL(10,2), -- Distancia a la sede
    distance_from_device_meters DECIMAL(10,2), -- Distancia al dispositivo (si tiene coordenadas)
    is_within_acceptable_range BOOLEAN DEFAULT true,
    
    -- Metadata
    captured_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    device_user_agent TEXT,
    
    -- Alertas
    gps_anomaly BOOLEAN DEFAULT false,
    anomaly_reason TEXT
);

-- Tracking de ruta del técnico durante el servicio
CREATE TABLE IF NOT EXISTS service_execution_route (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_execution_id UUID NOT NULL REFERENCES service_executions(id) ON DELETE CASCADE,
    
    latitude DECIMAL(10,8) NOT NULL,
    longitude DECIMAL(11,8) NOT NULL,
    accuracy_meters DECIMAL(8,2),
    
    -- Puntos de control
    checkpoint_type VARCHAR(50) CHECK (checkpoint_type IN (
        'service_start',      -- Inicio del servicio
        'device_inspection',  -- Al inspeccionar dispositivo
        'photo_capture',      -- Al tomar foto
        'service_end'         -- Fin del servicio
    )),
    
    checkpoint_reference_id UUID, -- ID del dispositivo o foto
    
    captured_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Validación
    is_valid_location BOOLEAN DEFAULT true,
    validation_notes TEXT
);

-- Alertas de GPS y anomalías
CREATE TABLE IF NOT EXISTS gps_anomalies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    service_execution_id UUID NOT NULL REFERENCES service_executions(id) ON DELETE CASCADE,
    technician_id UUID NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
    
    anomaly_type VARCHAR(50) NOT NULL CHECK (anomaly_type IN (
        'too_far_from_location',       -- Muy lejos de la sede
        'too_far_from_device',          -- Muy lejos del dispositivo
        'impossible_movement',          -- Movimiento imposible entre puntos
        'no_gps_data',                  -- Sin datos GPS
        'poor_gps_accuracy',            -- Precisión muy baja
        'device_not_inspected_onsite'   -- Dispositivo marcado pero sin estar cerca
    )),
    
    severity VARCHAR(20) NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
    
    anomaly_description TEXT NOT NULL,
    anomaly_data JSONB, -- Datos técnicos de la anomalía
    
    -- Resolución
    is_resolved BOOLEAN DEFAULT false,
    resolved_at TIMESTAMP WITH TIME ZONE,
    resolved_by UUID REFERENCES user_profiles(id),
    resolution_notes TEXT,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Índices para performance
CREATE INDEX IF NOT EXISTS idx_device_inspection_gps_inspection ON device_inspection_gps(device_inspection_id);
CREATE INDEX IF NOT EXISTS idx_service_route_execution ON service_execution_route(service_execution_id);
CREATE INDEX IF NOT EXISTS idx_service_route_time ON service_execution_route(captured_at);
CREATE INDEX IF NOT EXISTS idx_gps_anomalies_service ON gps_anomalies(service_execution_id);
CREATE INDEX IF NOT EXISTS idx_gps_anomalies_unresolved ON gps_anomalies(is_resolved) WHERE is_resolved = false;

-- RLS Policies
ALTER TABLE device_inspection_gps ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_execution_route ENABLE ROW LEVEL SECURITY;
ALTER TABLE gps_anomalies ENABLE ROW LEVEL SECURITY;

-- Policy para device_inspection_gps
CREATE POLICY device_inspection_gps_company_isolation ON device_inspection_gps
    USING (
        EXISTS (
            SELECT 1 FROM device_inspections di
            JOIN service_executions se ON se.id = di.service_execution_id
            WHERE di.id = device_inspection_gps.device_inspection_id
            AND se.technician_id IN (
                SELECT id FROM user_profiles 
                WHERE company_id = (SELECT company_id FROM user_profiles WHERE id = auth.uid())
            )
        )
    );

-- Policy para service_execution_route
CREATE POLICY service_execution_route_company_isolation ON service_execution_route
    USING (
        EXISTS (
            SELECT 1 FROM service_executions se
            JOIN user_profiles up ON up.id = se.technician_id
            WHERE se.id = service_execution_route.service_execution_id
            AND up.company_id = (SELECT company_id FROM user_profiles WHERE id = auth.uid())
        )
    );

-- Policy para gps_anomalies
CREATE POLICY gps_anomalies_company_isolation ON gps_anomalies
    USING (company_id = (SELECT company_id FROM user_profiles WHERE id = auth.uid()));

-- Función para calcular distancia entre dos coordenadas GPS (Haversine)
CREATE OR REPLACE FUNCTION calculate_gps_distance(
    lat1 DECIMAL(10,8),
    lon1 DECIMAL(11,8),
    lat2 DECIMAL(10,8),
    lon2 DECIMAL(11,8)
) RETURNS DECIMAL(10,2) AS $$
DECLARE
    earth_radius CONSTANT DECIMAL := 6371000; -- metros
    dlat DECIMAL;
    dlon DECIMAL;
    a DECIMAL;
    c DECIMAL;
    distance DECIMAL;
BEGIN
    -- Convertir grados a radianes
    dlat := radians(lat2 - lat1);
    dlon := radians(lon2 - lon1);
    
    -- Fórmula Haversine
    a := sin(dlat/2) * sin(dlat/2) + 
         cos(radians(lat1)) * cos(radians(lat2)) * 
         sin(dlon/2) * sin(dlon/2);
    
    c := 2 * atan2(sqrt(a), sqrt(1-a));
    distance := earth_radius * c;
    
    RETURN ROUND(distance, 2);
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Trigger para validar GPS al insertar inspección de dispositivo
CREATE OR REPLACE FUNCTION validate_device_inspection_gps()
RETURNS TRIGGER AS $$
DECLARE
    location_lat DECIMAL(10,8);
    location_lng DECIMAL(11,8);
    device_lat DECIMAL(10,8);
    device_lng DECIMAL(11,8);
    distance_to_location DECIMAL(10,2);
    distance_to_device DECIMAL(10,2);
    max_distance_location CONSTANT DECIMAL := 500; -- 500 metros de la sede
    max_distance_device CONSTANT DECIMAL := 50; -- 50 metros del dispositivo
    v_company_id UUID;
    v_service_execution_id UUID;
    v_technician_id UUID;
BEGIN
    -- Obtener coordenadas de la sede
    SELECT cl.latitude, cl.longitude, se.id, se.technician_id, se.company_id
    INTO location_lat, location_lng, v_service_execution_id, v_technician_id, v_company_id
    FROM device_inspections di
    JOIN service_executions se ON se.id = di.service_execution_id
    JOIN scheduled_services ss ON ss.id = se.scheduled_service_id
    JOIN client_locations cl ON cl.id = ss.location_id
    WHERE di.id = NEW.device_inspection_id;
    
    -- Calcular distancia a la sede
    IF location_lat IS NOT NULL AND location_lng IS NOT NULL THEN
        distance_to_location := calculate_gps_distance(
            NEW.technician_latitude, 
            NEW.technician_longitude,
            location_lat,
            location_lng
        );
        NEW.distance_from_location_meters := distance_to_location;
        
        -- Validar si está muy lejos de la sede
        IF distance_to_location > max_distance_location THEN
            NEW.is_within_acceptable_range := false;
            NEW.gps_anomaly := true;
            NEW.anomaly_reason := 'Técnico está a ' || ROUND(distance_to_location) || 'm de la sede (máx: ' || max_distance_location || 'm)';
            
            -- Crear alerta de anomalía
            INSERT INTO gps_anomalies (
                company_id,
                service_execution_id,
                technician_id,
                anomaly_type,
                severity,
                anomaly_description,
                anomaly_data
            ) VALUES (
                v_company_id,
                v_service_execution_id,
                v_technician_id,
                'too_far_from_location',
                'high',
                'Técnico reportó inspección de dispositivo estando a ' || ROUND(distance_to_location) || ' metros de la sede',
                jsonb_build_object(
                    'device_inspection_gps_id', NEW.id,
                    'distance_meters', distance_to_location,
                    'max_allowed_meters', max_distance_location,
                    'technician_coords', jsonb_build_object('lat', NEW.technician_latitude, 'lng', NEW.technician_longitude),
                    'location_coords', jsonb_build_object('lat', location_lat, 'lng', location_lng)
                )
            );
        END IF;
    END IF;
    
    -- Obtener coordenadas del dispositivo específico (si existen)
    SELECT latitude, longitude
    INTO device_lat, device_lng
    FROM client_location_devices cld
    JOIN device_inspections di ON di.device_id = cld.id
    WHERE di.id = NEW.device_inspection_id;
    
    -- Calcular distancia al dispositivo específico
    IF device_lat IS NOT NULL AND device_lng IS NOT NULL THEN
        distance_to_device := calculate_gps_distance(
            NEW.technician_latitude,
            NEW.technician_longitude,
            device_lat,
            device_lng
        );
        NEW.distance_from_device_meters := distance_to_device;
        
        -- Validar si está muy lejos del dispositivo
        IF distance_to_device > max_distance_device THEN
            NEW.is_within_acceptable_range := false;
            NEW.gps_anomaly := true;
            NEW.anomaly_reason := COALESCE(NEW.anomaly_reason || ' | ', '') || 
                'Técnico está a ' || ROUND(distance_to_device) || 'm del dispositivo (máx: ' || max_distance_device || 'm)';
            
            -- Crear alerta de anomalía
            INSERT INTO gps_anomalies (
                company_id,
                service_execution_id,
                technician_id,
                anomaly_type,
                severity,
                anomaly_description,
                anomaly_data
            ) VALUES (
                v_company_id,
                v_service_execution_id,
                v_technician_id,
                'too_far_from_device',
                'critical',
                'Técnico reportó inspección estando a ' || ROUND(distance_to_device) || ' metros del dispositivo',
                jsonb_build_object(
                    'device_inspection_gps_id', NEW.id,
                    'distance_meters', distance_to_device,
                    'max_allowed_meters', max_distance_device,
                    'technician_coords', jsonb_build_object('lat', NEW.technician_latitude, 'lng', NEW.technician_longitude),
                    'device_coords', jsonb_build_object('lat', device_lat, 'lng', device_lng)
                )
            );
        END IF;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_validate_device_inspection_gps
    BEFORE INSERT ON device_inspection_gps
    FOR EACH ROW
    EXECUTE FUNCTION validate_device_inspection_gps();

COMMENT ON TABLE device_inspection_gps IS 'Tracking GPS por cada dispositivo inspeccionado para validar ubicación real del técnico';
COMMENT ON TABLE service_execution_route IS 'Ruta completa del técnico durante el servicio con puntos de control GPS';
COMMENT ON TABLE gps_anomalies IS 'Alertas automáticas de anomalías GPS detectadas durante servicios';
COMMENT ON FUNCTION calculate_gps_distance IS 'Calcula distancia en metros entre dos coordenadas GPS usando fórmula Haversine';
