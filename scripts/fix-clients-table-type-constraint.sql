-- Drop the old CHECK constraint that validates client_type as string values
ALTER TABLE clients DROP CONSTRAINT IF EXISTS clients_client_type_check;

-- Change the column type to UUID to reference client_types table
ALTER TABLE clients ALTER COLUMN client_type TYPE UUID USING NULL;

-- Add foreign key to client_types table
ALTER TABLE clients 
ADD CONSTRAINT fk_clients_client_type 
FOREIGN KEY (client_type) REFERENCES client_types(id) ON DELETE SET NULL;

-- Create index for better query performance
CREATE INDEX IF NOT EXISTS idx_clients_client_type ON clients(client_type);

-- Update existing clients without type to use a default type (optional)
-- This will set all clients without a type to the first available type in their company
UPDATE clients c
SET client_type = (
    SELECT ct.id 
    FROM client_types ct 
    WHERE ct.company_id = c.company_id 
    AND ct.type_code = 'commercial'
    LIMIT 1
)
WHERE c.client_type IS NULL;

COMMENT ON COLUMN clients.client_type IS 'UUID reference to client_types table';
