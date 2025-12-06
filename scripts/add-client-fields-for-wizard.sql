-- Agregar campos necesarios para el wizard de creación de clientes

-- Campos que ya existen en la tabla clients:
-- client_name, client_type, client_rut, legal_representative
-- contact_person, contact_email, contact_phone, contact_position
-- address, city, region
-- monthly_contract_value, payment_terms_days, payment_method, billing_email
-- requires_photos, requires_detailed_reports, is_public_entity
-- is_active, notes, special_instructions

-- Agregar nuevos campos necesarios
ALTER TABLE clients
ADD COLUMN IF NOT EXISTS fantasy_name VARCHAR(255),
ADD COLUMN IF NOT EXISTS service_frequency VARCHAR(50) CHECK (service_frequency IN (
    'monthly', 'bimonthly', 'quarterly', 'four_monthly', 'semiannual', 'annual', 'on_demand', 'not_defined'
)),
ADD COLUMN IF NOT EXISTS tax_address TEXT,
ADD COLUMN IF NOT EXISTS property_address TEXT,
ADD COLUMN IF NOT EXISTS corporate_email VARCHAR(255),
ADD COLUMN IF NOT EXISTS requester_name VARCHAR(255),
ADD COLUMN IF NOT EXISTS requester_email VARCHAR(255),
ADD COLUMN IF NOT EXISTS reminder_enabled BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS reminder_days_before INTEGER DEFAULT 5;

-- Comentarios para documentación
COMMENT ON COLUMN clients.fantasy_name IS 'Nombre comercial o fantasía del cliente';
COMMENT ON COLUMN clients.service_frequency IS 'Frecuencia de servicio contratada';
COMMENT ON COLUMN clients.tax_address IS 'Dirección tributaria del cliente';
COMMENT ON COLUMN clients.property_address IS 'Dirección del inmueble a tratar';
COMMENT ON COLUMN clients.corporate_email IS 'Correo corporativo para envío de certificados';
COMMENT ON COLUMN clients.requester_name IS 'Nombre de la persona que solicita el servicio';
COMMENT ON COLUMN clients.requester_email IS 'Correo de la persona que solicita el servicio';
COMMENT ON COLUMN clients.reminder_enabled IS 'Si el cliente requiere recordatorio antes del servicio';
COMMENT ON COLUMN clients.reminder_days_before IS 'Días de anticipación para el recordatorio';

-- Verificación
SELECT 
    'Campos agregados exitosamente' AS status,
    COUNT(*) AS total_columns
FROM information_schema.columns
WHERE table_name = 'clients'
AND column_name IN (
    'fantasy_name', 'service_frequency', 'tax_address', 'property_address',
    'corporate_email', 'requester_name', 'requester_email',
    'reminder_enabled', 'reminder_days_before'
);
