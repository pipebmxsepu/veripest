-- Migration: Merge technician_availability into work_schedules
-- Adds per-day time flexibility to work_schedules
-- Migrates existing availability data
-- Drops technician_availability table

-- 1. Add per-day columns to work_schedules
ALTER TABLE work_schedules
  ADD COLUMN IF NOT EXISTS monday_start TIME DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS monday_end TIME DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS monday_lunch_start TIME DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS monday_lunch_end TIME DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS tuesday_start TIME DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS tuesday_end TIME DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS tuesday_lunch_start TIME DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS tuesday_lunch_end TIME DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS wednesday_start TIME DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS wednesday_end TIME DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS wednesday_lunch_start TIME DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS wednesday_lunch_end TIME DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS thursday_start TIME DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS thursday_end TIME DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS thursday_lunch_start TIME DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS thursday_lunch_end TIME DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS friday_start TIME DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS friday_end TIME DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS friday_lunch_start TIME DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS friday_lunch_end TIME DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS saturday_start TIME DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS saturday_end TIME DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS saturday_lunch_start TIME DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS saturday_lunch_end TIME DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS sunday_start TIME DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS sunday_end TIME DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS sunday_lunch_start TIME DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS sunday_lunch_end TIME DEFAULT NULL;

-- 2. Migrate data from technician_availability into work_schedules
-- For each availability row, update the corresponding per-day columns
DO $$
DECLARE
  avail_rec RECORD;
  day_name TEXT;
BEGIN
  FOR avail_rec IN
    SELECT ta.technician_id, ta.day_of_week, ta.start_time, ta.end_time,
           ws.id as schedule_id
    FROM technician_availability ta
    JOIN work_schedules ws ON ws.technician_id = ta.technician_id AND ws.is_active = true
    WHERE ta.is_active = true
  LOOP
    day_name := CASE avail_rec.day_of_week
      WHEN 0 THEN 'sunday'
      WHEN 1 THEN 'monday'
      WHEN 2 THEN 'tuesday'
      WHEN 3 THEN 'wednesday'
      WHEN 4 THEN 'thursday'
      WHEN 5 THEN 'friday'
      WHEN 6 THEN 'saturday'
    END;

    EXECUTE format(
      'UPDATE work_schedules SET %I_start = $1, %I_end = $2, updated_at = NOW() WHERE id = $3',
      day_name, day_name
    ) USING avail_rec.start_time, avail_rec.end_time, avail_rec.schedule_id;
  END LOOP;
END $$;

-- 3. Drop technician_availability table (commented out for safety — run manually after verification)
-- DROP TABLE IF EXISTS technician_availability;

-- 4. Update RLS policy to allow global_admin access
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Company admins can manage work schedules' AND tablename = 'work_schedules') THEN
    DROP POLICY "Company admins can manage work schedules" ON work_schedules;
  END IF;
END $$;

CREATE POLICY "Company admins can manage work schedules"
  ON work_schedules FOR ALL
  USING (
    company_id IN (
      SELECT company_id FROM user_profiles WHERE id = auth.uid() AND role IN ('company_admin', 'global_admin')
    )
  );
