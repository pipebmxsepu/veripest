-- Tabla para áreas personalizadas por sede
CREATE TABLE IF NOT EXISTS client_location_areas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    location_id UUID NOT NULL REFERENCES client_locations(id) ON DELETE CASCADE,
    
    area_name VARCHAR(255) NOT NULL,
    area_description TEXT,
    
    -- Orden de visualización
    display_order INTEGER DEFAULT 0,
    
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    UNIQUE(location_id, area_name)
);

-- Índice para búsquedas rápidas
CREATE INDEX idx_client_location_areas_location ON client_location_areas(location_id);

-- Trigger para updated_at
CREATE TRIGGER update_client_location_areas_updated_at
    BEFORE UPDATE ON client_location_areas
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- RLS
ALTER TABLE client_location_areas ENABLE ROW LEVEL SECURITY;

-- Política para global_admin
CREATE POLICY "global_admin_all_client_location_areas" ON client_location_areas
    FOR ALL TO authenticated
    USING (is_global_admin());

-- Política para usuarios de la empresa
CREATE POLICY "company_users_client_location_areas" ON client_location_areas
    FOR ALL TO authenticated
    USING (
        location_id IN (
            SELECT cl.id FROM client_locations cl
            JOIN clients c ON cl.client_id = c.id
            WHERE c.company_id IN (SELECT company_id FROM user_profiles WHERE id = auth.uid())
        )
    );

SELECT 'Tabla client_location_areas creada exitosamente' AS status;
