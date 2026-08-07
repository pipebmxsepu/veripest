-- Mismo patron que 20260807000003, aplicado a Captura Viva con Lamina.
-- Ademas remapea estado_lamina/reemplazo_lamina/trampa_reseteada/
-- cebo_en_trampa de "estado not_in/any Extraviada,Bloqueada" a
-- "unidad_presente=true".
--
-- No se tocan las 2 inspecciones reales existentes (custom_data es JSON sin
-- esquema rigido).

INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, field_options, is_required, display_order, conditional_on, conditional_value, display_group, auto_trigger)
SELECT dt.id, 'unidad_presente', 'Unidad Presente', 'boolean', NULL, true, 9001, NULL, NULL, 'presencia', NULL
FROM device_types dt WHERE dt.name = 'Captura Viva con Lámina';

INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, field_options, is_required, display_order, conditional_on, conditional_value, display_group, auto_trigger)
SELECT dt.id, 'motivo_ausencia', 'Motivo de Ausencia', 'select', ARRAY['Extraviada','Bloqueada'], true, 9002, 'unidad_presente', 'false', 'inspeccion', NULL
FROM device_types dt WHERE dt.name = 'Captura Viva con Lámina';

UPDATE device_type_custom_fields f
   SET field_label = 'Estado de Captura',
       field_options = ARRAY['Sin captura','Captura'],
       conditional_on = 'unidad_presente',
       conditional_value = 'true',
       display_group = 'captura'
  FROM device_types dt
 WHERE dt.id = f.device_type_id AND dt.name = 'Captura Viva con Lámina' AND f.field_name = 'estado';

UPDATE device_type_custom_fields f
   SET conditional_on = 'unidad_presente', conditional_value = 'true'
  FROM device_types dt
 WHERE dt.id = f.device_type_id AND dt.name = 'Captura Viva con Lámina'
   AND f.field_name IN ('estado_lamina', 'reemplazo_lamina', 'trampa_reseteada', 'cebo_en_trampa');

UPDATE device_type_custom_fields f
   SET conditional_on = 'unidad_presente||repone_unidad', conditional_value = 'true||true'
  FROM device_types dt
 WHERE dt.id = f.device_type_id AND dt.name = 'Captura Viva con Lámina' AND f.field_name = 'unidad_operativa';

UPDATE device_type_custom_fields f
   SET conditional_on = 'unidad_presente', conditional_value = 'false'
  FROM device_types dt
 WHERE dt.id = f.device_type_id AND dt.name = 'Captura Viva con Lámina' AND f.field_name = 'repone_unidad';

UPDATE device_type_custom_fields f
   SET display_order = f.display_order + 10000
  FROM device_types dt
 WHERE dt.id = f.device_type_id AND dt.name = 'Captura Viva con Lámina';

WITH orden_grupo AS (
  SELECT * FROM (VALUES
    ('presencia',1),('inspeccion',2),('saturacion',3),('conteo',4),
    ('captura',5),('lamina',6),('cebo',7),('mantenimiento',8),('cierre',9)
  ) AS t(grupo, rango)
),
renumerado AS (
  SELECT f.id,
         ROW_NUMBER() OVER (
           PARTITION BY f.device_type_id
           ORDER BY COALESCE(g.rango, 99), f.display_order, f.field_name
         ) AS nuevo_orden
  FROM device_type_custom_fields f
  JOIN device_types dt ON dt.id = f.device_type_id AND dt.name = 'Captura Viva con Lámina'
  LEFT JOIN orden_grupo g ON g.grupo = LOWER(COALESCE(f.display_group, ''))
)
UPDATE device_type_custom_fields f
   SET display_order = r.nuevo_orden
  FROM renumerado r
 WHERE f.id = r.id AND f.display_order IS DISTINCT FROM r.nuevo_orden;
