-- =====================================================
-- AGREGAR QR Y GEOLOCALIZACIÓN A DISPOSITIVOS E INSPECCIONES
-- =====================================================
-- Este script agrega las columnas necesarias para verificación de presencia

-- 1. Agregar columna de código QR único a dispositivos
ALTER TABLE client_location_devices 
ADD COLUMN IF NOT EXISTS qr_code VARCHAR(100) UNIQUE;

-- 2. Generar códigos QR únicos para dispositivos existentes
UPDATE client_location_devices 
SET qr_code = 'DEV-' || SUBSTRING(id::text, 1, 8) || '-' || LPAD(device_number, 3, '0')
WHERE qr_code IS NULL;

-- 3. Agregar columnas de geolocalización a inspecciones
ALTER TABLE device_inspections 
ADD COLUMN IF NOT EXISTS scan_latitude DECIMAL(10, 8),
ADD COLUMN IF NOT EXISTS scan_longitude DECIMAL(11, 8),
ADD COLUMN IF NOT EXISTS scan_accuracy DECIMAL(10, 2),
ADD COLUMN IF NOT EXISTS scan_timestamp TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS qr_scanned BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS qr_code_scanned VARCHAR(100),
ADD COLUMN IF NOT EXISTS distance_from_location DECIMAL(10, 2);

-- 4. Agregar columnas de ubicación GPS a las sedes de clientes (si no existen)
ALTER TABLE client_locations
ADD COLUMN IF NOT EXISTS latitude DECIMAL(10, 8),
ADD COLUMN IF NOT EXISTS longitude DECIMAL(11, 8);

-- 5. Crear tabla de logs de verificación para trazabilidad completa
CREATE TABLE IF NOT EXISTS inspection_verification_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    device_inspection_id UUID REFERENCES device_inspections(id) ON DELETE CASCADE,
    technician_id UUID REFERENCES user_profiles(id),
    
    -- Datos del escaneo
    qr_code_scanned VARCHAR(100),
    expected_qr_code VARCHAR(100),
    qr_match BOOLEAN,
    
    -- Geolocalización
    latitude DECIMAL(10, 8),
    longitude DECIMAL(11, 8),
    accuracy DECIMAL(10, 2),
    
    -- Ubicación esperada (de la sede)
    expected_latitude DECIMAL(10, 8),
    expected_longitude DECIMAL(11, 8),
    distance_meters DECIMAL(10, 2),
    within_radius BOOLEAN,
    
    -- Verificación
    verification_status VARCHAR(20) CHECK (verification_status IN ('valid', 'invalid_qr', 'out_of_range', 'no_gps', 'suspicious')),
    
    -- Metadata
    device_info TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Índices para logs
CREATE INDEX IF NOT EXISTS idx_verification_logs_inspection ON inspection_verification_logs(device_inspection_id);
CREATE INDEX IF NOT EXISTS idx_verification_logs_technician ON inspection_verification_logs(technician_id);
CREATE INDEX IF NOT EXISTS idx_verification_logs_status ON inspection_verification_logs(verification_status);
CREATE INDEX IF NOT EXISTS idx_verification_logs_date ON inspection_verification_logs(created_at);

-- RLS para logs de verificación
ALTER TABLE inspection_verification_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view verification logs" ON inspection_verification_logs
FOR ALL TO authenticated USING (
    EXISTS (
        SELECT 1 FROM user_profiles up
        WHERE up.id = auth.uid()
        AND (
            up.role IN ('global_admin', 'company_admin')
            OR inspection_verification_logs.technician_id = auth.uid()
        )
    )
);

-- 6. Crear función para calcular distancia entre coordenadas (Haversine)
CREATE OR REPLACE FUNCTION calculate_distance_meters(
    lat1 DECIMAL, lon1 DECIMAL,
    lat2 DECIMAL, lon2 DECIMAL
) RETURNS DECIMAL AS $$
DECLARE
    R DECIMAL := 6371000; -- Radio de la Tierra en metros
    dlat DECIMAL;
    dlon DECIMAL;
    a DECIMAL;
    c DECIMAL;
BEGIN
    IF lat1 IS NULL OR lon1 IS NULL OR lat2 IS NULL OR lon2 IS NULL THEN
        RETURN NULL;
    END IF;
    
    dlat := radians(lat2 - lat1);
    dlon := radians(lon2 - lon1);
    
    a := sin(dlat/2) * sin(dlat/2) + 
         cos(radians(lat1)) * cos(radians(lat2)) * 
         sin(dlon/2) * sin(dlon/2);
    c := 2 * atan2(sqrt(a), sqrt(1-a));
    
    RETURN R * c;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- 7. Trigger para generar QR automáticamente en nuevos dispositivos
CREATE OR REPLACE FUNCTION generate_device_qr_code()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.qr_code IS NULL THEN
        NEW.qr_code := 'DEV-' || SUBSTRING(NEW.id::text, 1, 8) || '-' || LPAD(NEW.device_number, 3, '0');
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_generate_device_qr ON client_location_devices;
CREATE TRIGGER trigger_generate_device_qr
    BEFORE INSERT ON client_location_devices
    FOR EACH ROW
    EXECUTE FUNCTION generate_device_qr_code();

COMMENT ON COLUMN client_location_devices.qr_code IS 'Código QR único para verificación de presencia física';
COMMENT ON COLUMN device_inspections.qr_scanned IS 'Indica si el técnico escaneó el QR del dispositivo';
COMMENT ON COLUMN device_inspections.distance_from_location IS 'Distancia en metros desde la ubicación del cliente';
COMMENT ON TABLE inspection_verification_logs IS 'Registro de trazabilidad para verificar presencia física del técnico';
