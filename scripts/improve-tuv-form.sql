-- ============================================================
-- MEJORA COMPLETA FORMULARIO TUV
-- 1. display_group + display_order para secciones
-- 2. % insectos: number → select (10%-100%)
-- 3. Agregar foto_lamina (photo)
-- 4. Renombrar "Usó Láminas Pegajosas"
-- 5. Eliminar "Producto Utilizado" (se maneja en summary step)
-- ============================================================

-- ── 0. Eliminar campo producto_usado (ya no se usa en formularios) ──
DELETE FROM device_type_custom_fields
WHERE field_name = 'producto_usado'
  AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Equipo TUV');

-- ── 1. Asignar display_group y reordenar campos existentes ──

-- Presencia
UPDATE device_type_custom_fields SET display_group = 'presencia', display_order = 1
WHERE field_name = 'estado' AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Equipo TUV');

-- Saturación (solo visible cuando Saturada)
UPDATE device_type_custom_fields SET display_group = 'saturacion', display_order = 2
WHERE field_name = 'porcentaje_saturacion' AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Equipo TUV');

-- Conteo de insectos
UPDATE device_type_custom_fields SET display_group = 'conteo', display_order = 3
WHERE field_name = 'tipo_insectos' AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Equipo TUV');

-- Porcentajes por insecto → select con opciones redondeadas (ya insertados en migration anterior)
UPDATE device_type_custom_fields
SET field_type = 'select',
    field_options = ARRAY['10%','20%','30%','40%','50%','60%','70%','80%','90%','100%']::text[],
    display_group = 'conteo'
WHERE field_name IN (
  'porcentaje_moscas', 'porcentaje_moscas_metalicas', 'porcentaje_moscas_cadavericas',
  'porcentaje_drosofilas', 'porcentaje_avispas', 'porcentaje_zancudos',
  'porcentaje_polillas'
) AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Equipo TUV');

-- Mantenimiento
UPDATE device_type_custom_fields SET display_group = 'mantenimiento', display_order = 4
WHERE field_name = 'uso_laminas' AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Equipo TUV');

UPDATE device_type_custom_fields SET display_group = 'mantenimiento', display_order = 5
WHERE field_name = 'cantidad_producto' AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Equipo TUV');

-- Cierre
UPDATE device_type_custom_fields SET display_group = 'cierre', display_order = 6
WHERE field_name = 'motivo_mal_estado' AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Equipo TUV');

UPDATE device_type_custom_fields SET display_group = 'cierre', display_order = 7
WHERE field_name = 'observaciones' AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Equipo TUV');

-- ── 2. Renombrar "Usó Láminas Pegajosas" ──
UPDATE device_type_custom_fields
SET field_label = '¿Aplicó láminas nuevas?'
WHERE field_name = 'uso_laminas'
  AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Equipo TUV');

-- ── 3. Agregar campo foto_lamina ──
INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, field_options, is_required, conditional_on, conditional_value, display_order, display_group)
SELECT dt.id, 'foto_lamina', 'Foto de la Lámina', 'photo', NULL, false, 'estado', 'Saturada', 3, 'saturacion'
FROM device_types dt WHERE dt.name = 'Equipo TUV'
  AND NOT EXISTS (SELECT 1 FROM device_type_custom_fields WHERE device_type_id = dt.id AND field_name = 'foto_lamina');

-- ── 4. Reordenar porcentajes dentro de conteo ──
UPDATE device_type_custom_fields SET display_order = 31 WHERE field_name = 'porcentaje_moscas'
  AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Equipo TUV');
UPDATE device_type_custom_fields SET display_order = 32 WHERE field_name = 'porcentaje_drosofilas'
  AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Equipo TUV');
UPDATE device_type_custom_fields SET display_order = 33 WHERE field_name = 'porcentaje_avispas'
  AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Equipo TUV');
UPDATE device_type_custom_fields SET display_order = 34 WHERE field_name = 'porcentaje_polillas'
  AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Equipo TUV');
UPDATE device_type_custom_fields SET display_order = 35 WHERE field_name = 'porcentaje_zancudos'
  AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Equipo TUV');
UPDATE device_type_custom_fields SET display_order = 36 WHERE field_name = 'porcentaje_moscas_metalicas'
  AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Equipo TUV');
UPDATE device_type_custom_fields SET display_order = 37 WHERE field_name = 'porcentaje_moscas_cadavericas'
  AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Equipo TUV');

-- ── 5. Verificar ──
SELECT dtcf.display_order, dtcf.display_group, dtcf.field_name, dtcf.field_label, dtcf.field_type, dtcf.conditional_on, dtcf.conditional_value
FROM device_type_custom_fields dtcf
JOIN device_types dt ON dt.id = dtcf.device_type_id
WHERE dt.name = 'Equipo TUV'
ORDER BY dtcf.display_order;
