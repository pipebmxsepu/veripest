-- =====================================================
-- CAMBIA LA CONSTRAINT UNIQUE A (location_id, zone_id, device_number)
-- Los números de dispositivo son únicos por zona, no por tipo
-- Ej: Exterior: 001 (Tubo Cebadero), 002 (Captura Viva), 003 (Captura Viva con Lámina)
-- =====================================================

-- Drop old indices
DROP INDEX IF EXISTS client_location_devices_location_id_device_number_active_key;
DROP INDEX IF EXISTS client_location_devices_location_id_device_type_id_device_number_active_key;

-- Create new partial unique index (per zone)
CREATE UNIQUE INDEX IF NOT EXISTS client_location_devices_location_id_zone_id_device_number_active_key
ON client_location_devices (location_id, zone_id, device_number)
WHERE is_active = true AND zone_id IS NOT NULL;

COMMENT ON INDEX client_location_devices_location_id_zone_id_device_number_active_key IS
  'Ensures device numbers are unique per location AND zone for active devices only';
