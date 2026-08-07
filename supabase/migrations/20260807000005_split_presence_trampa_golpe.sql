-- Mismo patron para Trampa de Golpe, con dos diferencias respecto a los
-- otros tipos:
--
-- 1. "estado" no se acota a Sin captura/Captura: una trampa de golpe se
--    puede disparar sin atrapar nada, asi que se preservan sus valores
--    propios (Intacta/Disparada/Dañada) en vez de copiar el vocabulario de
--    Captura Viva. "Roedor Capturado" pasa a depender de estado=Disparada
--    en vez de unidad_presente directamente.
--
-- 2. De paso corrige dos bugs preexistentes, no relacionados con esta
--    migracion pero descubiertos al revisar el campo:
--    - roedor_capturado dependia de estado="Captura", un valor que nunca
--      existio en las opciones de este tipo (Intacta/Disparada/Dañada/
--      Bloqueada/Extraviada) -> el campo jamas se mostraba.
--    - especie_otra quedo apuntando a "Otro roedor" despues de que
--      20260807000002_unify_form_wording.sql unifico las opciones de
--      especie_capturada a "Otro" en todos los tipos.
--
-- Tambien se pone unidad_operativa como requerido (is_required=true), como
-- en los otros 7 tipos que lo tienen -- aqui estaba en false, otra
-- inconsistencia que aprovecha corregir esta migracion.
--
-- No hay inspecciones reales de Trampa de Golpe todavia (verificado).

INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, field_options, is_required, display_order, conditional_on, conditional_value, display_group, auto_trigger)
SELECT dt.id, 'unidad_presente', 'Unidad Presente', 'boolean', NULL, true, 9001, NULL, NULL, 'presencia', NULL
FROM device_types dt WHERE dt.name = 'Trampa de Golpe';

INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, field_options, is_required, display_order, conditional_on, conditional_value, display_group, auto_trigger)
SELECT dt.id, 'motivo_ausencia', 'Motivo de Ausencia', 'select', ARRAY['Extraviada','Bloqueada'], true, 9002, 'unidad_presente', 'false', 'inspeccion', NULL
FROM device_types dt WHERE dt.name = 'Trampa de Golpe';

UPDATE device_type_custom_fields f
   SET field_options = ARRAY['Intacta','Disparada','Dañada'],
       conditional_on = 'unidad_presente',
       conditional_value = 'true'
  FROM device_types dt
 WHERE dt.id = f.device_type_id AND dt.name = 'Trampa de Golpe' AND f.field_name = 'estado';

UPDATE device_type_custom_fields f
   SET conditional_on = 'estado', conditional_value = 'Disparada'
  FROM device_types dt
 WHERE dt.id = f.device_type_id AND dt.name = 'Trampa de Golpe' AND f.field_name = 'roedor_capturado';

UPDATE device_type_custom_fields f
   SET conditional_value = 'Otro'
  FROM device_types dt
 WHERE dt.id = f.device_type_id AND dt.name = 'Trampa de Golpe' AND f.field_name = 'especie_otra';

UPDATE device_type_custom_fields f
   SET conditional_on = 'unidad_presente', conditional_value = 'true'
  FROM device_types dt
 WHERE dt.id = f.device_type_id AND dt.name = 'Trampa de Golpe' AND f.field_name = 'trampa_reseteada';

UPDATE device_type_custom_fields f
   SET conditional_on = 'unidad_presente||repone_unidad', conditional_value = 'true||true', is_required = true
  FROM device_types dt
 WHERE dt.id = f.device_type_id AND dt.name = 'Trampa de Golpe' AND f.field_name = 'unidad_operativa';

UPDATE device_type_custom_fields f
   SET conditional_on = 'unidad_presente', conditional_value = 'false'
  FROM device_types dt
 WHERE dt.id = f.device_type_id AND dt.name = 'Trampa de Golpe' AND f.field_name = 'repone_unidad';

UPDATE device_type_custom_fields f
   SET display_order = f.display_order + 10000
  FROM device_types dt
 WHERE dt.id = f.device_type_id AND dt.name = 'Trampa de Golpe';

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
  JOIN device_types dt ON dt.id = f.device_type_id AND dt.name = 'Trampa de Golpe'
  LEFT JOIN orden_grupo g ON g.grupo = LOWER(COALESCE(f.display_group, ''))
)
UPDATE device_type_custom_fields f
   SET display_order = r.nuevo_orden
  FROM renumerado r
 WHERE f.id = r.id AND f.display_order IS DISTINCT FROM r.nuevo_orden;
