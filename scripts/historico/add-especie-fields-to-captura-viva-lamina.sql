-- Agrega campos de captura a "Captura Viva con Lámina"
-- (especie, cantidad, etc. que están en el fallback pero no en la DB)

-- 1. animal_capturado
INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, field_options, is_required, display_order, conditional_on, conditional_value)
SELECT dt.id, 'animal_capturado', 'Animal Capturado', 'boolean', NULL, false, 4, 'estado', 'Captura'
FROM device_types dt
WHERE dt.name = 'Captura Viva con Lámina' AND dt.company_id IS NULL
  AND NOT EXISTS (SELECT 1 FROM device_type_custom_fields WHERE device_type_id = dt.id AND field_name = 'animal_capturado');

-- 2. especie_capturada
INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, field_options, is_required, display_order, conditional_on, conditional_value)
SELECT dt.id, 'especie_capturada', 'Especie', 'select', ARRAY['Rata café', 'Rata negra', 'Ratón', 'Laucha', 'Otro'], false, 5, 'animal_capturado', 'true'
FROM device_types dt
WHERE dt.name = 'Captura Viva con Lámina' AND dt.company_id IS NULL
  AND NOT EXISTS (SELECT 1 FROM device_type_custom_fields WHERE device_type_id = dt.id AND field_name = 'especie_capturada');

-- 3. especie_otra
INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, field_options, is_required, display_order, conditional_on, conditional_value)
SELECT dt.id, 'especie_otra', 'Especificar especie', 'text', NULL, false, 6, 'especie_capturada', 'Otro'
FROM device_types dt
WHERE dt.name = 'Captura Viva con Lámina' AND dt.company_id IS NULL
  AND NOT EXISTS (SELECT 1 FROM device_type_custom_fields WHERE device_type_id = dt.id AND field_name = 'especie_otra');

-- Verificación
SELECT
  dtcf.field_name AS "Campo",
  dtcf.field_label AS "Etiqueta",
  dtcf.field_type AS "Tipo",
  dtcf.field_options AS "Opciones",
  dtcf.conditional_on AS "Depende de",
  dtcf.conditional_value AS "Valor"
FROM device_type_custom_fields dtcf
JOIN device_types dt ON dt.id = dtcf.device_type_id
WHERE dt.name = 'Captura Viva con Lámina' AND dt.company_id IS NULL
ORDER BY dtcf.display_order;
