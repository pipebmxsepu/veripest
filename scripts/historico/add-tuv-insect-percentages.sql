-- Reordenar campos de porcentaje por insecto en Equipo TUV
-- Los % deben aparecer JUSTO DESPUÉS de "Tipo de Insectos que Saturaron" (order=3)
-- y ANTES de "Usó Láminas Pegajosas" (order=4)

-- Primero eliminar los porcentajes viejos con display_order incorrecto
DELETE FROM device_type_custom_fields
WHERE device_type_id IN (SELECT id FROM device_types WHERE name = 'Equipo TUV')
  AND field_name IN (
    'porcentaje_moscas', 'porcentaje_moscas_metalicas', 'porcentaje_moscas_cadavericas',
    'porcentaje_drosofilas', 'porcentaje_avispas', 'porcentaje_zancudos',
    'porcentaje_polillas'
  );

-- Insertar porcentajes con display_order correcto (4-10, justo después de tipo_insectos=3)
-- Moscas → order 4
INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, field_options, is_required, conditional_on, conditional_value, display_order, display_group)
SELECT dt.id, 'porcentaje_moscas', '% Moscas', 'number', NULL, false, 'tipo_insectos', 'includes:Moscas', 4, 'captura'
FROM device_types dt WHERE dt.name = 'Equipo TUV'
  AND NOT EXISTS (SELECT 1 FROM device_type_custom_fields WHERE device_type_id = dt.id AND field_name = 'porcentaje_moscas');

-- Drosófilas → order 5
INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, field_options, is_required, conditional_on, conditional_value, display_order, display_group)
SELECT dt.id, 'porcentaje_drosofilas', '% Drosófilas', 'number', NULL, false, 'tipo_insectos', 'includes:Drosófilas', 5, 'captura'
FROM device_types dt WHERE dt.name = 'Equipo TUV'
  AND NOT EXISTS (SELECT 1 FROM device_type_custom_fields WHERE device_type_id = dt.id AND field_name = 'porcentaje_drosofilas');

-- Avispas → order 6
INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, field_options, is_required, conditional_on, conditional_value, display_order, display_group)
SELECT dt.id, 'porcentaje_avispas', '% Avispas', 'number', NULL, false, 'tipo_insectos', 'includes:Avispas', 6, 'captura'
FROM device_types dt WHERE dt.name = 'Equipo TUV'
  AND NOT EXISTS (SELECT 1 FROM device_type_custom_fields WHERE device_type_id = dt.id AND field_name = 'porcentaje_avispas');

-- Polillas → order 7
INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, field_options, is_required, conditional_on, conditional_value, display_order, display_group)
SELECT dt.id, 'porcentaje_polillas', '% Polillas', 'number', NULL, false, 'tipo_insectos', 'includes:Polillas', 7, 'captura'
FROM device_types dt WHERE dt.name = 'Equipo TUV'
  AND NOT EXISTS (SELECT 1 FROM device_type_custom_fields WHERE device_type_id = dt.id AND field_name = 'porcentaje_polillas');

-- Zancudos → order 8
INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, field_options, is_required, conditional_on, conditional_value, display_order, display_group)
SELECT dt.id, 'porcentaje_zancudos', '% Zancudos', 'number', NULL, false, 'tipo_insectos', 'includes:Zancudos', 8, 'captura'
FROM device_types dt WHERE dt.name = 'Equipo TUV'
  AND NOT EXISTS (SELECT 1 FROM device_type_custom_fields WHERE device_type_id = dt.id AND field_name = 'porcentaje_zancudos');

-- Mosca metálica → order 9
INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, field_options, is_required, conditional_on, conditional_value, display_order, display_group)
SELECT dt.id, 'porcentaje_moscas_metalicas', '% Mosca metálica', 'number', NULL, false, 'tipo_insectos', 'includes:Mosca metálica', 9, 'captura'
FROM device_types dt WHERE dt.name = 'Equipo TUV'
  AND NOT EXISTS (SELECT 1 FROM device_type_custom_fields WHERE device_type_id = dt.id AND field_name = 'porcentaje_moscas_metalicas');

-- Moscas cadavéricas → order 10
INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, field_options, is_required, conditional_on, conditional_value, display_order, display_group)
SELECT dt.id, 'porcentaje_moscas_cadavericas', '% Moscas cadavéricas', 'number', NULL, false, 'tipo_insectos', 'includes:Moscas cadavéricas', 10, 'captura'
FROM device_types dt WHERE dt.name = 'Equipo TUV'
  AND NOT EXISTS (SELECT 1 FROM device_type_custom_fields WHERE device_type_id = dt.id AND field_name = 'porcentaje_moscas_cadavericas');

-- Ahora reordenar los campos existentes que estaban después de tipo_insectos
-- uso_laminas: 4 → 11
-- producto_usado: 5 → 12
-- cantidad_producto: 6 → 13
-- motivo_mal_estado: 7 → 14
-- observaciones: 8 → 15
UPDATE device_type_custom_fields SET display_order = 11 WHERE field_name = 'uso_laminas'
  AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Equipo TUV');
UPDATE device_type_custom_fields SET display_order = 12 WHERE field_name = 'producto_usado'
  AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Equipo TUV');
UPDATE device_type_custom_fields SET display_order = 13 WHERE field_name = 'cantidad_producto'
  AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Equipo TUV');
UPDATE device_type_custom_fields SET display_order = 14 WHERE field_name = 'motivo_mal_estado'
  AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Equipo TUV');
UPDATE device_type_custom_fields SET display_order = 15 WHERE field_name = 'observaciones'
  AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Equipo TUV');

-- Verificar orden final
SELECT dtcf.display_order, dtcf.field_name, dtcf.field_label, dtcf.conditional_on, dtcf.conditional_value
FROM device_type_custom_fields dtcf
JOIN device_types dt ON dt.id = dtcf.device_type_id
WHERE dt.name = 'Equipo TUV'
ORDER BY dtcf.display_order;
