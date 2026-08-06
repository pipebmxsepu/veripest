-- Fix device number unique constraint to allow reusing numbers from deleted devices
-- This allows soft-deleted devices to keep their numbers while active devices can reuse them

-- Drop the existing unique constraint
ALTER TABLE client_location_devices 
DROP CONSTRAINT IF EXISTS client_location_devices_location_id_device_number_key;

-- Create a partial unique index that only applies to active devices
-- This allows the same device_number to exist multiple times in a location
-- as long as only one is active at a time
CREATE UNIQUE INDEX IF NOT EXISTS client_location_devices_location_id_device_number_active_key 
ON client_location_devices (location_id, device_number) 
WHERE is_active = true;

-- Add a comment explaining the constraint
COMMENT ON INDEX client_location_devices_location_id_device_number_active_key IS 
'Ensures device numbers are unique per location for active devices only, allowing number reuse after deletion';
