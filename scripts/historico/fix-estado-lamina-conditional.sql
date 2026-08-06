-- Corrección: estado_lamina no debe depender de unidad_presente (no existe en este dispositivo)
-- Solo depende de que el formulario esté visible

UPDATE device_type_custom_fields
SET conditional_on = NULL,
    conditional_value = NULL
WHERE field_name = 'estado_lamina'
  AND device_type_id IN (
    SELECT id FROM device_types
    WHERE name = 'Captura Viva con Lámina'
      AND company_id IS NULL
  );

-- Verificación
SELECT
  dtcf.field_name AS "Campo",
  dtcf.conditional_on AS "Depende de",
  dtcf.auto_trigger AS "Auto Trigger"
FROM device_type_custom_fields dtcf
JOIN device_types dt ON dt.id = dtcf.device_type_id
WHERE dt.name = 'Captura Viva con Lámina'
  AND dt.company_id IS NULL
ORDER BY dtcf.display_order;
