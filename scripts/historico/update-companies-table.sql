-- Actualizar la tabla companies con todos los nuevos campos
-- Ejecutar este script en Supabase SQL Editor

ALTER TABLE companies 
ADD COLUMN IF NOT EXISTS razon_social TEXT,
ADD COLUMN IF NOT EXISTS contact_name TEXT NOT NULL DEFAULT '',
ADD COLUMN IF NOT EXISTS contact_phone TEXT NOT NULL DEFAULT '',
ADD COLUMN IF NOT EXISTS region TEXT NOT NULL DEFAULT '',
ADD COLUMN IF NOT EXISTS city TEXT NOT NULL DEFAULT '',
ADD COLUMN IF NOT EXISTS legal_representative TEXT NOT NULL DEFAULT '',
ADD COLUMN IF NOT EXISTS legal_representative_rut TEXT NOT NULL DEFAULT '',
ADD COLUMN IF NOT EXISTS company_size TEXT CHECK (company_size IN ('micro', 'pequeña', 'mediana', 'grande')),
ADD COLUMN IF NOT EXISTS industry_focus TEXT CHECK (industry_focus IN ('residencial', 'comercial', 'industrial', 'mixto')),
ADD COLUMN IF NOT EXISTS service_areas TEXT[], -- Array de zonas de servicio
ADD COLUMN IF NOT EXISTS billing_email TEXT,
ADD COLUMN IF NOT EXISTS website TEXT,
ADD COLUMN IF NOT EXISTS notes TEXT, -- Notas internas del admin
ADD COLUMN IF NOT EXISTS trial_ends_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

-- Actualizar el constraint del status para incluir 'trial'
ALTER TABLE companies 
DROP CONSTRAINT IF EXISTS companies_status_check;

ALTER TABLE companies 
ADD CONSTRAINT companies_status_check 
CHECK (status IN ('active', 'suspended', 'inactive', 'trial'));

-- Crear índices para mejorar el rendimiento
CREATE INDEX IF NOT EXISTS idx_companies_region ON companies(region);
CREATE INDEX IF NOT EXISTS idx_companies_status ON companies(status);
CREATE INDEX IF NOT EXISTS idx_companies_company_size ON companies(company_size);
CREATE INDEX IF NOT EXISTS idx_companies_industry_focus ON companies(industry_focus);

-- Función para actualizar updated_at automáticamente
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Trigger para actualizar updated_at automáticamente
DROP TRIGGER IF EXISTS update_companies_updated_at ON companies;
CREATE TRIGGER update_companies_updated_at
    BEFORE UPDATE ON companies
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Comentarios para documentar la tabla
COMMENT ON COLUMN companies.razon_social IS 'Razón social legal de la empresa';
COMMENT ON COLUMN companies.contact_name IS 'Nombre de la persona de contacto principal';
COMMENT ON COLUMN companies.contact_phone IS 'Teléfono de contacto principal';
COMMENT ON COLUMN companies.region IS 'Región donde opera la empresa';
COMMENT ON COLUMN companies.city IS 'Ciudad principal de operación';
COMMENT ON COLUMN companies.legal_representative IS 'Nombre del representante legal';
COMMENT ON COLUMN companies.legal_representative_rut IS 'RUT del representante legal';
COMMENT ON COLUMN companies.company_size IS 'Tamaño de la empresa: micro, pequeña, mediana, grande';
COMMENT ON COLUMN companies.industry_focus IS 'Enfoque principal: residencial, comercial, industrial, mixto';
COMMENT ON COLUMN companies.service_areas IS 'Array de comunas/zonas donde prestan servicios';
COMMENT ON COLUMN companies.billing_email IS 'Email específico para facturación';
COMMENT ON COLUMN companies.website IS 'Sitio web de la empresa';
COMMENT ON COLUMN companies.notes IS 'Notas internas para uso del administrador global';
COMMENT ON COLUMN companies.trial_ends_at IS 'Fecha de finalización del período de prueba';
