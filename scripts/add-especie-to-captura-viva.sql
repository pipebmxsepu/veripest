-- Agregar campos de especie a Captura Viva (faltaban en la DB)
-- La opción del select 'estado' es 'Captura' (no 'Con captura')

-- 1. Insertar especie_capturada si no existe
INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, field_options, is_required, conditional_on, conditional_value, display_order, display_group)
SELECT
  dt.id,
  'especie_capturada',
  'Especie',
  'select',
  ARRAY['Rata café', 'Rata negra', 'Ratón', 'Laucha', 'Otro'],
  false,
  'estado',
  'Captura',
  4,
  'captura'
FROM device_types dt
WHERE dt.name = 'Captura Viva'
  AND dt.company_id IS NULL
  AND NOT EXISTS (
    SELECT 1 FROM device_type_custom_fields dtcf
    WHERE dtcf.device_type_id = dt.id
      AND dtcf.field_name = 'especie_capturada'
  );

-- 3. Insertar especie_otra si no existe
INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, field_options, is_required, conditional_on, conditional_value, display_order, display_group)
SELECT
  dt.id,
  'especie_otra',
  'Especificar especie',
  'text',
  NULL,
  false,
  'especie_capturada',
  'Otro',
  5,
  'captura'
FROM device_types dt
WHERE dt.name = 'Captura Viva'
  AND dt.company_id IS NULL
  AND NOT EXISTS (
    SELECT 1 FROM device_type_custom_fields dtcf
    WHERE dtcf.device_type_id = dt.id
      AND dtcf.field_name = 'especie_otra'
  );

-- 4. Renombrar cantidad_producto a cantidad_laminas_usadas en Captura Viva con Lámina
UPDATE device_type_custom_fields
SET field_name  = 'cantidad_laminas_usadas',
    field_label = 'Cantidad de Láminas Usadas'
WHERE field_name = 'cantidad_producto'
  AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Captura Viva con Lámina' AND company_id IS NULL);

-- 5. Verificación
SELECT
  dt.name AS "Tipo",
  dtcf.field_name AS "Campo",
  dtcf.field_label AS "Etiqueta",
  dtcf.conditional_on AS "Depende de",
  dtcf.conditional_value AS "Valor"
FROM device_type_custom_fields dtcf
JOIN device_types dt ON dt.id = dtcf.device_type_id
WHERE dt.name IN ('Captura Viva', 'Captura Viva con Lámina')
  AND dt.company_id IS NULL
ORDER BY dt.name, dtcf.display_order;
