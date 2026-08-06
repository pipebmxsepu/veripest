-- Corregir todos los conditional_value de Captura Viva
-- La opción real en DB es 'Captura' (no 'Con captura')

-- 1. Corregir cantidad_roedores
UPDATE device_type_custom_fields SET
  conditional_value = 'Captura'
WHERE field_name = 'cantidad_roedores'
  AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Captura Viva' AND company_id IS NULL);

-- 2. Corregir especie_capturada si ya existe
UPDATE device_type_custom_fields SET
  conditional_value = 'Captura'
WHERE field_name = 'especie_capturada'
  AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Captura Viva' AND company_id IS NULL);

-- 3. Insertar especie_capturada si no existe (con valor correcto)
INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, field_options, is_required, conditional_on, conditional_value, display_order, display_group)
SELECT dt.id, 'especie_capturada', 'Especie', 'select',
  ARRAY['Rata café', 'Rata negra', 'Ratón', 'Laucha', 'Otro'],
  false, 'estado', 'Captura', 4, 'captura'
FROM device_types dt
WHERE dt.name = 'Captura Viva' AND dt.company_id IS NULL
  AND NOT EXISTS (SELECT 1 FROM device_type_custom_fields WHERE device_type_id = dt.id AND field_name = 'especie_capturada');

-- 4. Insertar especie_otra si no existe
INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, field_options, is_required, conditional_on, conditional_value, display_order, display_group)
SELECT dt.id, 'especie_otra', 'Especificar especie', 'text',
  NULL, false, 'especie_capturada', 'Otro', 5, 'captura'
FROM device_types dt
WHERE dt.name = 'Captura Viva' AND dt.company_id IS NULL
  AND NOT EXISTS (SELECT 1 FROM device_type_custom_fields WHERE device_type_id = dt.id AND field_name = 'especie_otra');

-- 5. Verificar
SELECT
  dtcf.field_name AS "Campo",
  dtcf.field_label AS "Etiqueta",
  dtcf.field_options AS "Opciones",
  dtcf.conditional_on AS "Depende de",
  dtcf.conditional_value AS "Valor requerido",
  dtcf.display_group AS "Grupo"
FROM device_type_custom_fields dtcf
JOIN device_types dt ON dt.id = dtcf.device_type_id
WHERE dt.name = 'Captura Viva' AND dt.company_id IS NULL
ORDER BY dtcf.display_order;
