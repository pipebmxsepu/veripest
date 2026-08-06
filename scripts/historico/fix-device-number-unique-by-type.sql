-- =====================================================
-- CAMBIA LA CONSTRAINT UNIQUE A (location_id, device_type_id, device_number)
-- Permite que mismo número coexista entre distintos tipos de dispositivo
-- Ej: Tubo Cebadero #1 y Captura Viva #1 en la misma sede
-- =====================================================

-- Drop old partial unique index (location-wide)
DROP INDEX IF EXISTS client_location_devices_location_id_device_number_active_key;

-- Create new partial unique index (per device type)
CREATE UNIQUE INDEX IF NOT EXISTS client_location_devices_location_id_device_type_id_device_number_active_key
ON client_location_devices (location_id, device_type_id, device_number)
WHERE is_active = true;

COMMENT ON INDEX client_location_devices_location_id_device_type_id_device_number_active_key IS
  'Ensures device numbers are unique per location AND device type for active devices only';
