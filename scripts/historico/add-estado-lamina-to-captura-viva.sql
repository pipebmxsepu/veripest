-- Agrega campo estado_lamina y auto_trigger a "Captura Viva con Lámina"

-- 1. Insertar campo estado_lamina si no existe
INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, field_options, is_required, display_order, conditional_on, conditional_value)
SELECT
  dt.id,
  'estado_lamina',
  'Estado de la Lámina',
  'select',
  ARRAY['Buena', 'Con polvo', 'Con suciedad', 'Con insectos', 'Mojada', 'Saturada'],
  true,
  2,
  'unidad_presente',
  'true'
FROM device_types dt
WHERE dt.name = 'Captura Viva con Lámina'
  AND dt.company_id IS NULL
  AND NOT EXISTS (
    SELECT 1 FROM device_type_custom_fields dtcf
    WHERE dtcf.device_type_id = dt.id AND dtcf.field_name = 'estado_lamina'
  );

-- 2. Hacer que reemplazo_lamina dependa de estado_lamina y tenga auto_trigger
UPDATE device_type_custom_fields
SET conditional_on = 'estado_lamina',
    conditional_value = 'any',
    auto_trigger = 'auto_true_unless:estado_lamina=Buena'
WHERE field_name = 'reemplazo_lamina'
  AND device_type_id IN (
    SELECT id FROM device_types
    WHERE name = 'Captura Viva con Lámina'
      AND company_id IS NULL
  );

-- 3. Verificación
SELECT
  dtcf.field_name AS "Campo",
  dtcf.field_label AS "Etiqueta",
  dtcf.field_type AS "Tipo",
  dtcf.field_options AS "Opciones",
  dtcf.conditional_on AS "Depende de",
  dtcf.auto_trigger AS "Auto Trigger"
FROM device_type_custom_fields dtcf
JOIN device_types dt ON dt.id = dtcf.device_type_id
WHERE dt.name = 'Captura Viva con Lámina'
  AND dt.company_id IS NULL
ORDER BY dtcf.display_order;
