-- ============================================================
-- Migration: Fix missing columns and constraints
-- Run AFTER: create-operational-complete-system.sql
-- Run AFTER: update-inspection-schema-v4.sql
-- Run AFTER: add-device-qr-geolocation.sql
-- Run AFTER: add-product-service-category.sql
-- ============================================================

-- 1. Add certificate columns to service_executions
--    Used by: complete-execution/route.ts, automatic-certificate.ts, certificates.ts
ALTER TABLE service_executions
  ADD COLUMN IF NOT EXISTS certificate_number VARCHAR(100),
  ADD COLUMN IF NOT EXISTS certificate_sent_to VARCHAR(255);

-- 2. Add pending_validation to scheduled_services.status CHECK constraint
--    Used by: complete-execution/route.ts line 67
--    Current CHECK only allows: scheduled, confirmed, in_progress, completed, cancelled, rescheduled
ALTER TABLE scheduled_services
  DROP CONSTRAINT IF EXISTS scheduled_services_status_check;

ALTER TABLE scheduled_services
  ADD CONSTRAINT scheduled_services_status_check
  CHECK (status IN (
    'scheduled', 'confirmed', 'in_progress', 'completed',
    'cancelled', 'rescheduled', 'pending_validation'
  ));

-- 3. Ensure device_inspections has all required columns
--    These should already exist from update-inspection-schema-v4.sql
--    but running IF NOT EXISTS is safe
ALTER TABLE device_inspections
  ADD COLUMN IF NOT EXISTS form_data JSONB DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS units_consumed INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS bait_grams_used INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS photo_urls TEXT[] DEFAULT '{}';

-- 4. Ensure inventory_products has service_category column
--    Should already exist from add-product-service-category.sql
ALTER TABLE inventory_products
  ADD COLUMN IF NOT EXISTS service_category VARCHAR(100);

-- 5. Ensure service_execution_route table exists (used by start-execution and record-inspection)
CREATE TABLE IF NOT EXISTS service_execution_route (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_execution_id UUID NOT NULL REFERENCES service_executions(id) ON DELETE CASCADE,
  latitude DECIMAL(10, 8),
  longitude DECIMAL(11, 8),
  accuracy_meters DECIMAL(10, 2),
  checkpoint_type VARCHAR(50),
  checkpoint_reference_id UUID,
  captured_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 6. Ensure device_inspection_gps table exists (used by record-inspection)
CREATE TABLE IF NOT EXISTS device_inspection_gps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  device_inspection_id UUID NOT NULL REFERENCES device_inspections(id) ON DELETE CASCADE,
  technician_latitude DECIMAL(10, 8),
  technician_longitude DECIMAL(11, 8),
  gps_accuracy_meters DECIMAL(10, 2),
  captured_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
