-- =====================================================
-- SISTEMA DE ZONAS/UBICACIONES PARA DISPOSITIVOS
-- =====================================================

-- Crear tabla de zonas/ubicaciones
CREATE TABLE IF NOT EXISTS location_zones (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
    location_id UUID REFERENCES client_locations(id) ON DELETE CASCADE,
    
    name VARCHAR(255) NOT NULL,
    description TEXT,
    
    is_global BOOLEAN DEFAULT false,
    is_active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    UNIQUE(location_id, name)
);

-- Insertar zonas globales predefinidas
INSERT INTO location_zones (company_id, location_id, name, description, is_global) VALUES
(NULL, NULL, 'Perímetro', 'Área perimetral externa del establecimiento', true),
(NULL, NULL, 'Deslinde', 'Zona de deslinde o límite de propiedad', true),
(NULL, NULL, 'Interior', 'Área interior general', true),
(NULL, NULL, 'Exterior', 'Área exterior general', true),
(NULL, NULL, 'Baños', 'Servicios higiénicos y baños', true),
(NULL, NULL, 'Cocina', 'Área de cocina o preparación de alimentos', true),
(NULL, NULL, 'Almacén', 'Bodega o área de almacenamiento', true),
(NULL, NULL, 'Oficinas', 'Área de oficinas administrativas', true),
(NULL, NULL, 'Producción', 'Área de producción o manufactura', true),
(NULL, NULL, 'Recepción', 'Área de recepción o entrada principal', true),
(NULL, NULL, 'Estacionamiento', 'Área de estacionamiento de vehículos', true),
(NULL, NULL, 'Jardín', 'Áreas verdes y jardines', true),
(NULL, NULL, 'Techo', 'Área de techo o azotea', true),
(NULL, NULL, 'Sótano', 'Área de sótano o subterráneo', true),
(NULL, NULL, 'Pasillos', 'Pasillos y corredores', true)
ON CONFLICT (location_id, name) DO NOTHING;

-- Índices
CREATE INDEX IF NOT EXISTS idx_location_zones_location ON location_zones(location_id);
CREATE INDEX IF NOT EXISTS idx_location_zones_company ON location_zones(company_id);
CREATE INDEX IF NOT EXISTS idx_location_zones_global ON location_zones(is_global) WHERE is_global = true;

-- Trigger para updated_at
CREATE TRIGGER update_location_zones_updated_at 
    BEFORE UPDATE ON location_zones
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

-- RLS
ALTER TABLE location_zones ENABLE ROW LEVEL SECURITY;

-- Global admin puede ver todo
CREATE POLICY "global_admin_all_location_zones" ON location_zones
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM user_profiles 
            WHERE id = auth.uid() AND role = 'global_admin'
        )
    );

-- Usuarios de empresa pueden ver zonas globales y de su empresa
CREATE POLICY "company_users_location_zones" ON location_zones
    FOR ALL TO authenticated
    USING (
        is_global = true OR
        company_id IN (
            SELECT company_id FROM user_profiles 
            WHERE id = auth.uid()
        )
    );

COMMENT ON TABLE location_zones IS 'Zonas/ubicaciones predefinidas para dispositivos en sedes';
COMMENT ON COLUMN location_zones.is_global IS 'Si es true, la zona está disponible para todas las empresas';
COMMENT ON COLUMN location_zones.location_id IS 'Si es NULL y is_global=true, es una zona predefinida del sistema';
