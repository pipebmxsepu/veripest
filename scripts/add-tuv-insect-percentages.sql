-- Agregar campos de porcentaje por insecto al Equipo TUV
-- Cada porcentaje aparece cuando el conteo del insecto correspondiente es > 0

-- Moscas
INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, field_options, is_required, conditional_on, conditional_value, display_order, display_group)
SELECT dt.id, 'porcentaje_moscas', '% Moscas', 'number', NULL, false, 'moscas', 'gt:0', 9, 'captura'
FROM device_types dt WHERE dt.name = 'Equipo TUV' AND dt.company_id IS NULL
  AND NOT EXISTS (SELECT 1 FROM device_type_custom_fields WHERE device_type_id = dt.id AND field_name = 'porcentaje_moscas');

-- Moscas Metálicas
INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, field_options, is_required, conditional_on, conditional_value, display_order, display_group)
SELECT dt.id, 'porcentaje_moscas_metalicas', '% Moscas Metálicas', 'number', NULL, false, 'moscas_metalicas', 'gt:0', 11, 'captura'
FROM device_types dt WHERE dt.name = 'Equipo TUV' AND dt.company_id IS NULL
  AND NOT EXISTS (SELECT 1 FROM device_type_custom_fields WHERE device_type_id = dt.id AND field_name = 'porcentaje_moscas_metalicas');

-- Moscas Cadavéricas
INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, field_options, is_required, conditional_on, conditional_value, display_order, display_group)
SELECT dt.id, 'porcentaje_moscas_cadavericas', '% Moscas Cadavéricas', 'number', NULL, false, 'moscas_cadavericas', 'gt:0', 13, 'captura'
FROM device_types dt WHERE dt.name = 'Equipo TUV' AND dt.company_id IS NULL
  AND NOT EXISTS (SELECT 1 FROM device_type_custom_fields WHERE device_type_id = dt.id AND field_name = 'porcentaje_moscas_cadavericas');

-- Drosófilas
INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, field_options, is_required, conditional_on, conditional_value, display_order, display_group)
SELECT dt.id, 'porcentaje_drosofilas', '% Drosófilas', 'number', NULL, false, 'drosofilas', 'gt:0', 15, 'captura'
FROM device_types dt WHERE dt.name = 'Equipo TUV' AND dt.company_id IS NULL
  AND NOT EXISTS (SELECT 1 FROM device_type_custom_fields WHERE device_type_id = dt.id AND field_name = 'porcentaje_drosofilas');

-- Avispas
INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, field_options, is_required, conditional_on, conditional_value, display_order, display_group)
SELECT dt.id, 'porcentaje_avispas', '% Avispas', 'number', NULL, false, 'avispas', 'gt:0', 17, 'captura'
FROM device_types dt WHERE dt.name = 'Equipo TUV' AND dt.company_id IS NULL
  AND NOT EXISTS (SELECT 1 FROM device_type_custom_fields WHERE device_type_id = dt.id AND field_name = 'porcentaje_avispas');

-- Zancudos / Mosquitos
INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, field_options, is_required, conditional_on, conditional_value, display_order, display_group)
SELECT dt.id, 'porcentaje_zancudos', '% Zancudos / Mosquitos', 'number', NULL, false, 'zancudos_mosquitos', 'gt:0', 19, 'captura'
FROM device_types dt WHERE dt.name = 'Equipo TUV' AND dt.company_id IS NULL
  AND NOT EXISTS (SELECT 1 FROM device_type_custom_fields WHERE device_type_id = dt.id AND field_name = 'porcentaje_zancudos');

-- Polillas
INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, field_options, is_required, conditional_on, conditional_value, display_order, display_group)
SELECT dt.id, 'porcentaje_polillas', '% Polillas', 'number', NULL, false, 'polillas', 'gt:0', 21, 'captura'
FROM device_types dt WHERE dt.name = 'Equipo TUV' AND dt.company_id IS NULL
  AND NOT EXISTS (SELECT 1 FROM device_type_custom_fields WHERE device_type_id = dt.id AND field_name = 'porcentaje_polillas');

-- Otros Insectos
INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, field_options, is_required, conditional_on, conditional_value, display_order, display_group)
SELECT dt.id, 'porcentaje_otros_insectos', '% Otros Insectos', 'number', NULL, false, 'otros_insectos', 'gt:0', 23, 'captura'
FROM device_types dt WHERE dt.name = 'Equipo TUV' AND dt.company_id IS NULL
  AND NOT EXISTS (SELECT 1 FROM device_type_custom_fields WHERE device_type_id = dt.id AND field_name = 'porcentaje_otros_insectos');

-- Verificar
SELECT dtcf.display_order, dtcf.field_name, dtcf.field_label, dtcf.conditional_on, dtcf.conditional_value
FROM device_type_custom_fields dtcf
JOIN device_types dt ON dt.id = dtcf.device_type_id
WHERE dt.name = 'Equipo TUV' AND dt.company_id IS NULL
ORDER BY dtcf.display_order;
