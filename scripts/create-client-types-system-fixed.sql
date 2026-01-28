-- Create client_types table for customizable client types
CREATE TABLE IF NOT EXISTS client_types (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
    type_name VARCHAR(100) NOT NULL,
    type_code VARCHAR(50) NOT NULL,
    description TEXT,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(company_id, type_code)
);

CREATE INDEX IF NOT EXISTS idx_client_types_company ON client_types(company_id);
CREATE INDEX IF NOT EXISTS idx_client_types_active ON client_types(is_active);

ALTER TABLE client_types ENABLE ROW LEVEL SECURITY;

-- Drop existing policies first (without FOR/TO/USING clauses)
DROP POLICY IF EXISTS "Global admin can manage all client types" ON client_types;
DROP POLICY IF EXISTS "Company users can view their client types" ON client_types;
DROP POLICY IF EXISTS "Company admin can manage their client types" ON client_types;

-- Create policies
CREATE POLICY "Global admin can manage all client types" ON client_types 
FOR ALL TO authenticated 
USING (
    EXISTS (SELECT 1 FROM user_profiles WHERE user_profiles.id = auth.uid() AND user_profiles.role = 'global_admin')
);

CREATE POLICY "Company users can view their client types" ON client_types 
FOR SELECT TO authenticated 
USING (
    EXISTS (
        SELECT 1 FROM user_profiles p
        WHERE p.id = auth.uid() 
        AND p.company_id = client_types.company_id
    )
);

CREATE POLICY "Company admin can manage their client types" ON client_types 
FOR ALL TO authenticated 
USING (
    EXISTS (
        SELECT 1 FROM user_profiles p
        WHERE p.id = auth.uid() 
        AND p.company_id = client_types.company_id
        AND p.role = 'company_admin'
    )
);

-- Insert default client types
INSERT INTO client_types (company_id, type_name, type_code, description)
SELECT 
    c.id, 'Residencial', 'residential', 'Clientes residenciales y hogares'
FROM companies c
WHERE NOT EXISTS (
    SELECT 1 FROM client_types ct 
    WHERE ct.company_id = c.id AND ct.type_code = 'residential'
);

INSERT INTO client_types (company_id, type_name, type_code, description)
SELECT 
    c.id, 'Comercial', 'commercial', 'Comercios, tiendas y negocios'
FROM companies c
WHERE NOT EXISTS (
    SELECT 1 FROM client_types ct 
    WHERE ct.company_id = c.id AND ct.type_code = 'commercial'
);

INSERT INTO client_types (company_id, type_name, type_code, description)
SELECT 
    c.id, 'Industrial', 'industrial', 'Fábricas y plantas industriales'
FROM companies c
WHERE NOT EXISTS (
    SELECT 1 FROM client_types ct 
    WHERE ct.company_id = c.id AND ct.type_code = 'industrial'
);

INSERT INTO client_types (company_id, type_name, type_code, description)
SELECT 
    c.id, 'Público', 'public', 'Entidades públicas y gubernamentales'
FROM companies c
WHERE NOT EXISTS (
    SELECT 1 FROM client_types ct 
    WHERE ct.company_id = c.id AND ct.type_code = 'public'
);

COMMENT ON TABLE client_types IS 'Tipos de cliente personalizables por empresa';
