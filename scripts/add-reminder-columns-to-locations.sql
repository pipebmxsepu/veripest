-- Add reminder columns to client_locations table
ALTER TABLE client_locations
ADD COLUMN IF NOT EXISTS reminder_enabled BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS reminder_days_before INTEGER DEFAULT 7;

-- Add comment
COMMENT ON COLUMN client_locations.reminder_enabled IS 'Si está habilitado el sistema de recordatorios para esta sede';
COMMENT ON COLUMN client_locations.reminder_days_before IS 'Días antes del servicio para enviar recordatorio';

-- Update existing records to have reminder enabled by default
UPDATE client_locations
SET reminder_enabled = false
WHERE reminder_enabled IS NULL;
