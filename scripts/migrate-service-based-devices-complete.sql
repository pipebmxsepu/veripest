-- ============================================================================
-- Migration Script: Service-Based Devices System
-- ============================================================================
-- This script updates the database to support service-based device management
-- Execute each step in order and verify success before proceeding
-- ============================================================================

-- ============================================================================
-- STEP 1: Add new columns to client_location_devices
-- ============================================================================
-- Adds: service_type_id, zone_id, correlated_device_id
ALTER TABLE client_location_devices
ADD COLUMN IF NOT EXISTS service_type_id UUID REFERENCES service_types(id),
ADD COLUMN IF NOT EXISTS zone_id UUID REFERENCES location_zones(id),
ADD COLUMN IF NOT EXISTS correlated_device_id UUID REFERENCES client_location_devices(id);

-- ============================================================================
-- STEP 2: Make location_detail nullable
-- ============================================================================
-- Location detail is now optional and can be replaced by zone selection
ALTER TABLE client_location_devices
ALTER COLUMN location_detail DROP NOT NULL;

-- ============================================================================
-- STEP 3: Add constraint for location information
-- ============================================================================
-- Ensures at least zone_id or location_detail exists
ALTER TABLE client_location_devices
DROP CONSTRAINT IF EXISTS check_location_info;

ALTER TABLE client_location_devices
ADD CONSTRAINT check_location_info 
CHECK (zone_id IS NOT NULL OR location_detail IS NOT NULL);

-- ============================================================================
-- STEP 4: Create trigger function to validate TUV correlation
-- ============================================================================
-- Validates that only TUV devices can have correlated devices
-- and that correlated devices are in the same location
CREATE OR REPLACE FUNCTION validate_tuv_correlation()
RETURNS TRIGGER AS $$
BEGIN
  -- If there's a correlated device, verify this is a TUV device
  IF NEW.correlated_device_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM device_types dt 
      WHERE dt.id = NEW.device_type_id 
      AND dt.name ILIKE '%TUV%'
    ) THEN
      RAISE EXCEPTION 'Only TUV devices can have correlated devices';
    END IF;
    
    -- Verify correlated device is in the same location
    IF NOT EXISTS (
      SELECT 1 FROM client_location_devices 
      WHERE id = NEW.correlated_device_id 
      AND location_id = NEW.location_id
    ) THEN
      RAISE EXCEPTION 'Correlated device must be in the same location';
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- STEP 5: Create trigger for TUV correlation validation
-- ============================================================================
DROP TRIGGER IF EXISTS trigger_validate_tuv_correlation ON client_location_devices;
CREATE TRIGGER trigger_validate_tuv_correlation
  BEFORE INSERT OR UPDATE ON client_location_devices
  FOR EACH ROW
  EXECUTE FUNCTION validate_tuv_correlation();

-- ============================================================================
-- STEP 6: Update client_location_services for service-only registrations
-- ============================================================================
-- Adds support for services without physical devices (Higienizado, Sanitización)
ALTER TABLE client_location_services
ADD COLUMN IF NOT EXISTS zone_id UUID REFERENCES location_zones(id),
ADD COLUMN IF NOT EXISTS requires_device BOOLEAN DEFAULT true,
ADD COLUMN IF NOT EXISTS last_service_date TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS notes TEXT;

-- ============================================================================
-- STEP 7: Create function to migrate existing zone text to zone_id
-- ============================================================================
-- Converts free-text zones to location_zones references
CREATE OR REPLACE FUNCTION migrate_device_zones_to_zone_id()
RETURNS void AS $$
DECLARE
  device_record RECORD;
  zone_record RECORD;
BEGIN
  FOR device_record IN 
    SELECT d.id, d.location_id, d.zone,
           c.company_id
    FROM client_location_devices d
    JOIN client_locations cl ON cl.id = d.location_id
    JOIN clients c ON c.id = cl.client_id
    WHERE d.zone IS NOT NULL AND d.zone_id IS NULL
  LOOP
    -- Try to find matching zone
    SELECT id INTO zone_record
    FROM location_zones
    WHERE location_id = device_record.location_id
    AND LOWER(name) = LOWER(device_record.zone)
    LIMIT 1;
    
    -- If zone doesn't exist, create it
    IF NOT FOUND THEN
      INSERT INTO location_zones (location_id, name, company_id)
      VALUES (device_record.location_id, device_record.zone, device_record.company_id)
      RETURNING id INTO zone_record;
    END IF;
    
    -- Update device with zone_id
    UPDATE client_location_devices
    SET zone_id = zone_record.id
    WHERE id = device_record.id;
  END LOOP;
  
  RAISE NOTICE 'Zone migration completed successfully';
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- STEP 8: Run the zone migration
-- ============================================================================
SELECT migrate_device_zones_to_zone_id();

-- ============================================================================
-- STEP 9: Create function to link devices to service types
-- ============================================================================
-- Links existing devices to their corresponding service_type_id
CREATE OR REPLACE FUNCTION link_devices_to_service_types()
RETURNS void AS $$
DECLARE
  device_record RECORD;
  updated_count INTEGER := 0;
BEGIN
  FOR device_record IN 
    SELECT d.id, d.device_type_id, dt.service_category, cl.id as location_id, c.company_id
    FROM client_location_devices d
    JOIN device_types dt ON dt.id = d.device_type_id
    JOIN client_locations cl ON cl.id = d.location_id
    JOIN clients c ON c.id = cl.client_id
    WHERE d.service_type_id IS NULL
  LOOP
    -- Find matching service type
    UPDATE client_location_devices d
    SET service_type_id = (
      SELECT st.id 
      FROM service_types st
      WHERE st.company_id = device_record.company_id
      AND st.category = device_record.service_category
      LIMIT 1
    )
    WHERE d.id = device_record.id;
    
    updated_count := updated_count + 1;
  END LOOP;
  
  RAISE NOTICE 'Linked % devices to service types', updated_count;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- STEP 10: Run the service type linking
-- ============================================================================
SELECT link_devices_to_service_types();

-- ============================================================================
-- STEP 11: Create indexes for better performance
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_devices_service_type ON client_location_devices(service_type_id);
CREATE INDEX IF NOT EXISTS idx_devices_zone ON client_location_devices(zone_id);
CREATE INDEX IF NOT EXISTS idx_devices_correlated ON client_location_devices(correlated_device_id);
CREATE INDEX IF NOT EXISTS idx_services_zone ON client_location_services(zone_id);

-- ============================================================================
-- STEP 12: Create view for complete device information
-- ============================================================================
-- Provides a comprehensive view of devices with all related information
CREATE OR REPLACE VIEW v_devices_complete AS
SELECT 
  d.id,
  d.device_number,
  d.location_detail,
  d.installation_date,
  d.status,
  d.zone as zone_text,
  dt.name as device_type_name,
  dt.service_category,
  st.name as service_type_name,
  lz.name as zone_name,
  cl.name as location_name,
  c.name as client_name,
  comp.name as company_name,
  corr_d.device_number as correlated_device_number,
  corr_dt.name as correlated_device_type
FROM client_location_devices d
JOIN device_types dt ON dt.id = d.device_type_id
LEFT JOIN service_types st ON st.id = d.service_type_id
LEFT JOIN location_zones lz ON lz.id = d.zone_id
JOIN client_locations cl ON cl.id = d.location_id
JOIN clients c ON c.id = cl.client_id
JOIN companies comp ON comp.id = c.company_id
LEFT JOIN client_location_devices corr_d ON corr_d.id = d.correlated_device_id
LEFT JOIN device_types corr_dt ON corr_dt.id = corr_d.device_type_id;

-- ============================================================================
-- STEP 13: Update RLS policies
-- ============================================================================
-- Ensures security policies work with new columns
DROP POLICY IF EXISTS "Users can view devices from their company" ON client_location_devices;
CREATE POLICY "Users can view devices from their company" ON client_location_devices
  FOR SELECT USING (
    location_id IN (
      SELECT cl.id FROM client_locations cl
      JOIN clients c ON c.id = cl.client_id
      WHERE c.company_id = (SELECT company_id FROM user_profiles WHERE user_id = auth.uid())
    )
  );

DROP POLICY IF EXISTS "Users can insert devices in their company" ON client_location_devices;
CREATE POLICY "Users can insert devices in their company" ON client_location_devices
  FOR INSERT WITH CHECK (
    location_id IN (
      SELECT cl.id FROM client_locations cl
      JOIN clients c ON c.id = cl.client_id
      WHERE c.company_id = (SELECT company_id FROM user_profiles WHERE user_id = auth.uid())
    )
  );

DROP POLICY IF EXISTS "Users can update devices in their company" ON client_location_devices;
CREATE POLICY "Users can update devices in their company" ON client_location_devices
  FOR UPDATE USING (
    location_id IN (
      SELECT cl.id FROM client_locations cl
      JOIN clients c ON c.id = cl.client_id
      WHERE c.company_id = (SELECT company_id FROM user_profiles WHERE user_id = auth.uid())
    )
  );

DROP POLICY IF EXISTS "Users can delete devices in their company" ON client_location_devices;
CREATE POLICY "Users can delete devices in their company" ON client_location_devices
  FOR DELETE USING (
    location_id IN (
      SELECT cl.id FROM client_locations cl
      JOIN clients c ON c.id = cl.client_id
      WHERE c.company_id = (SELECT company_id FROM user_profiles WHERE user_id = auth.uid())
    )
  );

-- ============================================================================
-- STEP 14: Verification queries
-- ============================================================================
-- Run these to verify the migration was successful

-- Check new columns exist
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'client_location_devices'
AND column_name IN ('service_type_id', 'zone_id', 'correlated_device_id');

-- Check how many devices have zone_id populated
SELECT 
  COUNT(*) as total_devices,
  COUNT(zone_id) as devices_with_zone_id,
  COUNT(service_type_id) as devices_with_service_type
FROM client_location_devices;

-- Check the new view works
SELECT * FROM v_devices_complete LIMIT 5;

-- ============================================================================
-- OPTIONAL CLEANUP: Drop migration functions
-- ============================================================================
-- Uncomment these lines if you want to remove the migration functions
-- DROP FUNCTION IF EXISTS migrate_device_zones_to_zone_id();
-- DROP FUNCTION IF EXISTS link_devices_to_service_types();

-- ============================================================================
-- Migration Complete!
-- ============================================================================
