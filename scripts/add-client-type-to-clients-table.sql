-- Add client_type_id column to clients table
ALTER TABLE clients 
ADD COLUMN IF NOT EXISTS client_type_id UUID REFERENCES client_types(id);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_clients_client_type ON clients(client_type_id);

-- Optional: Set default client_type for existing clients
-- Update existing clients to have a default type (commercial)
UPDATE clients c
SET client_type_id = (
    SELECT ct.id FROM client_types ct 
    WHERE ct.company_id = c.company_id 
    AND ct.type_code = 'commercial'
    LIMIT 1
)
WHERE client_type_id IS NULL;
