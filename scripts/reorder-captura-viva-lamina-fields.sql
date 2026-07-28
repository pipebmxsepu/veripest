-- Reordena campos de "Captura Viva con Lámina" y elimina animal_capturado

-- 1. Eliminar campo animal_capturado (ya no es necesario)
DELETE FROM device_type_custom_fields
WHERE field_name = 'animal_capturado'
  AND device_type_id IN (
    SELECT id FROM device_types WHERE name = 'Captura Viva con Lámina' AND company_id IS NULL
  );

-- 2. Hacer que especie_capturada dependa de estado = 'Captura' en vez de animal_capturado
UPDATE device_type_custom_fields
SET conditional_on = 'estado',
    conditional_value = 'Captura'
WHERE field_name = 'especie_capturada'
  AND device_type_id IN (
    SELECT id FROM device_types WHERE name = 'Captura Viva con Lámina' AND company_id IS NULL
  );

-- 3. Hacer que cantidad_roedores dependa de estado = 'Captura'
UPDATE device_type_custom_fields
SET conditional_on = 'estado',
    conditional_value = 'Captura'
WHERE field_name = 'cantidad_roedores'
  AND device_type_id IN (
    SELECT id FROM device_types WHERE name = 'Captura Viva con Lámina' AND company_id IS NULL
  );

-- 4. Renombrar estado a "Estado de la Unidad"
UPDATE device_type_custom_fields
SET field_label = 'Estado de la Unidad'
WHERE field_name = 'estado'
  AND device_type_id IN (
    SELECT id FROM device_types WHERE name = 'Captura Viva con Lámina' AND company_id IS NULL
  );

-- 5. Renombrar cantidad_roedores
UPDATE device_type_custom_fields
SET field_label = 'Cantidad de Roedores'
WHERE field_name = 'cantidad_roedores'
  AND device_type_id IN (
    SELECT id FROM device_types WHERE name = 'Captura Viva con Lámina' AND company_id IS NULL
  );

-- 6. Asignar display_group para secciones visuales
UPDATE device_type_custom_fields SET display_group = 'inspeccion' WHERE field_name = 'estado' AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Captura Viva con Lámina' AND company_id IS NULL);
UPDATE device_type_custom_fields SET display_group = 'captura' WHERE field_name IN ('cantidad_roedores', 'especie_capturada', 'especie_otra') AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Captura Viva con Lámina' AND company_id IS NULL);
UPDATE device_type_custom_fields SET display_group = 'lamina' WHERE field_name IN ('estado_lamina', 'reemplazo_lamina', 'producto_usado', 'cantidad_producto') AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Captura Viva con Lámina' AND company_id IS NULL);
UPDATE device_type_custom_fields SET display_group = 'cierre' WHERE field_name IN ('unidad_operativa', 'motivo_no_operativa', 'observaciones') AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Captura Viva con Lámina' AND company_id IS NULL);

-- 7. Reordenar display_order
UPDATE device_type_custom_fields SET display_order = 1 WHERE field_name = 'estado' AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Captura Viva con Lámina' AND company_id IS NULL);
UPDATE device_type_custom_fields SET display_order = 2 WHERE field_name = 'cantidad_roedores' AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Captura Viva con Lámina' AND company_id IS NULL);
UPDATE device_type_custom_fields SET display_order = 3 WHERE field_name = 'especie_capturada' AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Captura Viva con Lámina' AND company_id IS NULL);
UPDATE device_type_custom_fields SET display_order = 4 WHERE field_name = 'especie_otra' AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Captura Viva con Lámina' AND company_id IS NULL);
UPDATE device_type_custom_fields SET display_order = 5 WHERE field_name = 'estado_lamina' AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Captura Viva con Lámina' AND company_id IS NULL);
UPDATE device_type_custom_fields SET display_order = 6 WHERE field_name = 'reemplazo_lamina' AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Captura Viva con Lámina' AND company_id IS NULL);
UPDATE device_type_custom_fields SET display_order = 7 WHERE field_name = 'producto_usado' AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Captura Viva con Lámina' AND company_id IS NULL);
UPDATE device_type_custom_fields SET display_order = 8 WHERE field_name = 'cantidad_producto' AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Captura Viva con Lámina' AND company_id IS NULL);
UPDATE device_type_custom_fields SET display_order = 9 WHERE field_name = 'unidad_operativa' AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Captura Viva con Lámina' AND company_id IS NULL);
UPDATE device_type_custom_fields SET display_order = 10 WHERE field_name = 'motivo_no_operativa' AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Captura Viva con Lámina' AND company_id IS NULL);
UPDATE device_type_custom_fields SET display_order = 11 WHERE field_name = 'observaciones' AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Captura Viva con Lámina' AND company_id IS NULL);

-- Verificación
SELECT
  dtcf.display_order AS "Orden",
  dtcf.field_name AS "Campo",
  dtcf.field_label AS "Etiqueta",
  dtcf.field_type AS "Tipo",
  dtcf.display_group AS "Seccion",
  dtcf.conditional_on AS "Depende de",
  dtcf.conditional_value AS "Valor",
  dtcf.auto_trigger AS "Auto Trigger"
FROM device_type_custom_fields dtcf
JOIN device_types dt ON dt.id = dtcf.device_type_id
WHERE dt.name = 'Captura Viva con Lámina' AND dt.company_id IS NULL
ORDER BY dtcf.display_order;
