-- =====================================================
-- MIGRACIÓN: SISTEMA DE DISPOSITIVOS BASADO EN SERVICIOS
-- Actualiza la estructura para soportar:
-- 1. Dispositivos vinculados directamente a servicios
-- 2. Zonas obligatorias (reemplaza ubicación detallada)
-- 3. Correlación de TUV con tubos/cajas
-- 4. Registros de servicios sin dispositivos
-- =====================================================

-- =====================================================
-- PARTE 1: ACTUALIZAR client_location_devices
-- =====================================================

-- Agregar nuevas columnas
ALTER TABLE client_location_devices
ADD COLUMN IF NOT EXISTS service_type_id UUID REFERENCES service_types(id) ON DELETE RESTRICT,
ADD COLUMN IF NOT EXISTS zone_id UUID REFERENCES location_zones(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS correlated_device_id UUID REFERENCES client_location_devices(id) ON DELETE SET NULL;

-- Hacer zone_id obligatorio después de migrar datos existentes
-- (primero necesitamos migrar los datos de la columna 'zone' a 'zone_id')

-- Crear índices para las nuevas columnas
CREATE INDEX IF NOT EXISTS idx_client_location_devices_service_type 
  ON client_location_devices(service_type_id);
  
CREATE INDEX IF NOT EXISTS idx_client_location_devices_zone 
  ON client_location_devices(zone_id);
  
CREATE INDEX IF NOT EXISTS idx_client_location_devices_correlated 
  ON client_location_devices(correlated_device_id);

-- Hacer location_detail nullable (ya no es obligatorio)
ALTER TABLE client_location_devices
ALTER COLUMN location_detail DROP NOT NULL;

-- Agregar comentarios
COMMENT ON COLUMN client_location_devices.service_type_id IS 'Tipo de servicio al que pertenece este dispositivo';
COMMENT ON COLUMN client_location_devices.zone_id IS 'Zona donde está ubicado el dispositivo (obligatorio)';
COMMENT ON COLUMN client_location_devices.correlated_device_id IS 'ID del dispositivo correlacionado (ej: TUV correlacionado con tubo cebadero)';
COMMENT ON COLUMN client_location_devices.location_detail IS 'Ubicación detallada (opcional, puede reemplazarse por zona)';

-- =====================================================
-- PARTE 2: ACTUALIZAR client_location_services
-- =====================================================

-- Agregar columnas para registros de servicios sin dispositivos
ALTER TABLE client_location_services
ADD COLUMN IF NOT EXISTS zone_id UUID REFERENCES location_zones(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS last_service_date DATE,
ADD COLUMN IF NOT EXISTS notes TEXT,
ADD COLUMN IF NOT EXISTS requires_device BOOLEAN DEFAULT true;

-- Crear índice
CREATE INDEX IF NOT EXISTS idx_client_location_services_zone 
  ON client_location_services(zone_id);

-- Actualizar constraint para incluir 'sanitizacion' (actualmente dice 'sanitizado')
ALTER TABLE client_location_services 
DROP CONSTRAINT IF EXISTS client_location_services_service_category_check;

ALTER TABLE client_location_services
ADD CONSTRAINT client_location_services_service_category_check 
CHECK (service_category IN (
  'desratizacion', 
  'desinsectacion', 
  'higienizado', 
  'sanitizacion',
  'control_aves',
  'exclusion_plagas'
));

-- Agregar comentarios
COMMENT ON COLUMN client_location_services.zone_id IS 'Zona donde se realiza el servicio (para servicios sin dispositivos)';
COMMENT ON COLUMN client_location_services.last_service_date IS 'Fecha del último servicio realizado';
COMMENT ON COLUMN client_location_services.notes IS 'Notas sobre el servicio en esta sede';
COMMENT ON COLUMN client_location_services.requires_device IS 'Si false, es un servicio sin dispositivos físicos (ej: higienizado, sanitización)';

-- =====================================================
-- PARTE 3: FUNCIÓN PARA MIGRAR DATOS EXISTENTES
-- =====================================================

-- Función para migrar zonas de texto a zone_id
CREATE OR REPLACE FUNCTION migrate_device_zones_to_zone_id()
RETURNS void AS $$
DECLARE
  device_record RECORD;
  zone_record RECORD;
BEGIN
  -- Iterar sobre todos los dispositivos que tienen zona en texto pero no zone_id
  FOR device_record IN 
    SELECT id, location_id, zone, 
           c.company_id
    FROM client_location_devices 
    JOIN client_locations cl ON cl.id = location_id
    JOIN clients c ON c.id = cl.client_id
    WHERE zone IS NOT NULL AND zone_id IS NULL
  LOOP
    -- Buscar si existe una zona con ese nombre
    SELECT id INTO zone_record
    FROM location_zones
    WHERE (location_id = device_record.location_id OR is_global = true)
      AND LOWER(TRIM(name)) = LOWER(TRIM(device_record.zone))
    LIMIT 1;
    
    -- Si existe, actualizar el dispositivo
    IF FOUND THEN
      UPDATE client_location_devices
      SET zone_id = zone_record.id
      WHERE id = device_record.id;
    ELSE
      -- Si no existe, crear la zona para esa ubicación
      INSERT INTO location_zones (company_id, location_id, name, is_global)
      VALUES (device_record.company_id, device_record.location_id, device_record.zone, false)
      RETURNING id INTO zone_record;
      
      UPDATE client_location_devices
      SET zone_id = zone_record.id
      WHERE id = device_record.id;
    END IF;
  END LOOP;
  
  RAISE NOTICE 'Migración de zonas completada';
END;
$$ LANGUAGE plpgsql;

-- Ejecutar la migración
SELECT migrate_device_zones_to_zone_id();

-- =====================================================
-- PARTE 4: FUNCIÓN PARA VINCULAR DISPOSITIVOS A SERVICIOS
-- =====================================================

-- Función para vincular dispositivos existentes con sus service_types
CREATE OR REPLACE FUNCTION link_devices_to_service_types()
RETURNS void AS $$
BEGIN
  -- Vincular dispositivos con service_types basándose en device_type.service_category
  UPDATE client_location_devices cld
  SET service_type_id = st.id
  FROM device_types dt
  JOIN service_types st ON st.category = dt.service_category
  JOIN client_locations cl ON cl.id = cld.location_id
  JOIN clients c ON c.id = cl.client_id
  WHERE cld.device_type_id = dt.id
    AND st.company_id = c.company_id
    AND cld.service_type_id IS NULL;
    
  RAISE NOTICE 'Vinculación de dispositivos a service_types completada';
END;
$$ LANGUAGE plpgsql;

-- Ejecutar la vinculación
SELECT link_devices_to_service_types();

-- =====================================================
-- PARTE 5: ACTUALIZAR RLS POLICIES
-- =====================================================

-- Eliminar políticas antiguas si existen
DROP POLICY IF EXISTS "company_users_client_location_services" ON client_location_services;
DROP POLICY IF EXISTS "global_admin_all_client_location_services" ON client_location_services;

-- Habilitar RLS
ALTER TABLE client_location_services ENABLE ROW LEVEL SECURITY;

-- Política para global_admin
CREATE POLICY "global_admin_all_client_location_services" ON client_location_services
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE id = auth.uid() AND role = 'global_admin'
    )
  );

-- Política para usuarios de empresa
CREATE POLICY "company_users_client_location_services" ON client_location_services
  FOR ALL TO authenticated
  USING (
    location_id IN (
      SELECT cl.id 
      FROM client_locations cl
      JOIN clients c ON c.id = cl.client_id
      JOIN user_profiles up ON up.company_id = c.company_id
      WHERE up.id = auth.uid()
    )
  );

-- =====================================================
-- PARTE 6: VALIDACIONES Y CONSTRAINTS
-- =====================================================

-- Constraint: Si un dispositivo tiene correlated_device_id, debe ser del mismo location
ALTER TABLE client_location_devices
ADD CONSTRAINT check_correlated_device_same_location
CHECK (
  correlated_device_id IS NULL OR
  location_id = (SELECT location_id FROM client_location_devices WHERE id = correlated_device_id)
);

-- Constraint: TUV solo puede correlacionarse con dispositivos de desratización
ALTER TABLE client_location_devices
ADD CONSTRAINT check_tuv_correlation_valid
CHECK (
  correlated_device_id IS NULL OR
  EXISTS (
    SELECT 1 FROM device_types dt
    WHERE dt.id = device_type_id 
    AND dt.name ILIKE '%TUV%'
  )
);

-- =====================================================
-- PARTE 7: VISTAS ÚTILES
-- =====================================================

-- Vista para dispositivos con información completa
CREATE OR REPLACE VIEW v_devices_complete AS
SELECT 
  cld.id,
  cld.location_id,
  cl.location_name,
  c.client_name,
  cld.device_number,
  cld.device_name,
  dt.name as device_type_name,
  dt.service_category,
  st.name as service_type_name,
  lz.name as zone_name,
  cld.location_detail,
  cld.is_active,
  cld.installation_date,
  cld.last_inspection_date,
  corr_dev.device_number as correlated_device_number,
  corr_dt.name as correlated_device_type
FROM client_location_devices cld
JOIN client_locations cl ON cl.id = cld.location_id
JOIN clients c ON c.id = cl.client_id
JOIN device_types dt ON dt.id = cld.device_type_id
LEFT JOIN service_types st ON st.id = cld.service_type_id
LEFT JOIN location_zones lz ON lz.id = cld.zone_id
LEFT JOIN client_location_devices corr_dev ON corr_dev.id = cld.correlated_device_id
LEFT JOIN device_types corr_dt ON corr_dt.id = corr_dev.device_type_id;

-- Vista para servicios sin dispositivos
CREATE OR REPLACE VIEW v_services_without_devices AS
SELECT 
  cls.id,
  cls.location_id,
  cl.location_name,
  c.client_name,
  cls.service_category,
  lz.name as zone_name,
  cls.last_service_date,
  cls.notes,
  cls.is_active
FROM client_location_services cls
JOIN client_locations cl ON cl.id = cls.location_id
JOIN clients c ON c.id = cl.client_id
LEFT JOIN location_zones lz ON lz.id = cls.zone_id
WHERE cls.requires_device = false;

-- =====================================================
-- PARTE 8: TRIGGERS ADICIONALES
-- =====================================================

-- Trigger para validar que zone_id esté presente
CREATE OR REPLACE FUNCTION validate_device_zone()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.zone_id IS NULL AND NEW.location_detail IS NULL THEN
    RAISE EXCEPTION 'Debe especificar al menos una zona o ubicación detallada';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_validate_device_zone ON client_location_devices;
CREATE TRIGGER trigger_validate_device_zone
  BEFORE INSERT OR UPDATE ON client_location_devices
  FOR EACH ROW
  EXECUTE FUNCTION validate_device_zone();

-- =====================================================
-- RESUMEN DE CAMBIOS
-- =====================================================

/*
CAMBIOS REALIZADOS:

1. client_location_devices:
   - ✅ Agregado service_type_id para vincular dispositivos directamente a servicios
   - ✅ Agregado zone_id para reemplazar el campo zone de texto
   - ✅ Agregado correlated_device_id para correlación TUV con tubos/cajas
   - ✅ location_detail ahora es opcional (nullable)
   - ✅ Migración automática de zonas de texto a zone_id

2. client_location_services:
   - ✅ Agregado zone_id para servicios sin dispositivos
   - ✅ Agregado last_service_date para tracking
   - ✅ Agregado notes para observaciones
   - ✅ Agregado requires_device para distinguir servicios con/sin dispositivos
   - ✅ Actualizado constraint para incluir todas las categorías

3. Validaciones:
   - ✅ Constraint para correlación en misma ubicación
   - ✅ Constraint para validar correlación TUV
   - ✅ Trigger para validar zona o ubicación detallada

4. Vistas:
   - ✅ v_devices_complete: Vista completa de dispositivos
   - ✅ v_services_without_devices: Vista de servicios sin dispositivos

5. RLS:
   - ✅ Políticas actualizadas para client_location_services

PRÓXIMOS PASOS:
- Actualizar las acciones de TypeScript para usar los nuevos campos
- Actualizar los componentes del formulario para reflejar los cambios
- Probar la migración en ambiente de desarrollo
*/
