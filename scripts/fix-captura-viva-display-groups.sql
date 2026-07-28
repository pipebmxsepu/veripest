-- Asignar display_group y display_order correctos a Captura Viva
-- Para que la estructura sea igual a Captura Viva con Lámina

-- INSPECCIÓN
UPDATE device_type_custom_fields SET display_group = 'inspeccion', display_order = 1
WHERE field_name = 'estado'
  AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Captura Viva' AND company_id IS NULL);

-- CAPTURA
UPDATE device_type_custom_fields SET display_group = 'captura', display_order = 2
WHERE field_name = 'cantidad_roedores'
  AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Captura Viva' AND company_id IS NULL);

UPDATE device_type_custom_fields SET display_group = 'captura', display_order = 3
WHERE field_name = 'especie_capturada'
  AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Captura Viva' AND company_id IS NULL);

UPDATE device_type_custom_fields SET display_group = 'captura', display_order = 4
WHERE field_name = 'especie_otra'
  AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Captura Viva' AND company_id IS NULL);

-- CIERRE
UPDATE device_type_custom_fields SET display_group = 'cierre', display_order = 5
WHERE field_name = 'unidad_operativa'
  AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Captura Viva' AND company_id IS NULL);

UPDATE device_type_custom_fields SET display_group = 'cierre', display_order = 6
WHERE field_name = 'motivo_no_operativa'
  AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Captura Viva' AND company_id IS NULL);

UPDATE device_type_custom_fields SET display_group = 'cierre', display_order = 7
WHERE field_name = 'observaciones'
  AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Captura Viva' AND company_id IS NULL);

-- Verificar
SELECT
  dtcf.display_order AS "Orden",
  dtcf.display_group AS "Grupo",
  dtcf.field_name AS "Campo",
  dtcf.field_label AS "Etiqueta",
  dtcf.field_type AS "Tipo",
  dtcf.conditional_on AS "Depende de",
  dtcf.conditional_value AS "Valor"
FROM device_type_custom_fields dtcf
JOIN device_types dt ON dt.id = dtcf.device_type_id
WHERE dt.name = 'Captura Viva' AND dt.company_id IS NULL
ORDER BY dtcf.display_order;
