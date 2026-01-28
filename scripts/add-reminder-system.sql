-- Add reminder fields to scheduled_services table
ALTER TABLE scheduled_services 
ADD COLUMN IF NOT EXISTS requires_reminder BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS reminder_days_before INTEGER DEFAULT 3,
ADD COLUMN IF NOT EXISTS reminder_status VARCHAR(20) DEFAULT 'pending' CHECK (reminder_status IN ('pending', 'sent', 'confirmed', 'not_needed'));

-- Add reminder fields to company_clients table (if not exists)
ALTER TABLE company_clients 
ADD COLUMN IF NOT EXISTS requires_reminder BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS reminder_days_before INTEGER DEFAULT 3;

-- Create index for faster reminder queries
CREATE INDEX IF NOT EXISTS idx_scheduled_services_reminder ON scheduled_services(requires_reminder, scheduled_date, reminder_status);

COMMENT ON COLUMN scheduled_services.requires_reminder IS 'Indica si este servicio requiere recordatorio al cliente';
COMMENT ON COLUMN scheduled_services.reminder_days_before IS 'Días antes del servicio para enviar recordatorio';
COMMENT ON COLUMN scheduled_services.reminder_status IS 'Estado del recordatorio: pending, sent, confirmed, not_needed';
COMMENT ON COLUMN company_clients.requires_reminder IS 'Todos los servicios de este cliente requieren recordatorio por defecto';
COMMENT ON COLUMN company_clients.reminder_days_before IS 'Días antes por defecto para recordatorios de este cliente';
