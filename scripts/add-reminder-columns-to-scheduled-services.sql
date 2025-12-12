-- Add reminder columns to scheduled_services table

ALTER TABLE scheduled_services 
ADD COLUMN IF NOT EXISTS requires_reminder BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS reminder_days_before INTEGER DEFAULT 3 CHECK (reminder_days_before >= 0),
ADD COLUMN IF NOT EXISTS reminder_status VARCHAR(20) DEFAULT 'pending' CHECK (reminder_status IN ('pending', 'reminded', 'confirmed', 'cancelled'));

-- Create index for reminder queries
CREATE INDEX IF NOT EXISTS idx_scheduled_services_reminder_status ON scheduled_services(reminder_status) WHERE requires_reminder = true;

-- Update existing services to have default reminder settings
UPDATE scheduled_services 
SET requires_reminder = false, 
    reminder_days_before = 3,
    reminder_status = 'pending'
WHERE requires_reminder IS NULL;

COMMENT ON COLUMN scheduled_services.requires_reminder IS 'Si el servicio requiere recordatorio antes de ejecutarse';
COMMENT ON COLUMN scheduled_services.reminder_days_before IS 'Cuántos días antes del servicio se debe recordar';
COMMENT ON COLUMN scheduled_services.reminder_status IS 'Estado del recordatorio: pending, reminded, confirmed, cancelled';
