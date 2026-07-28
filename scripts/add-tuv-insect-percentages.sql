-- Agregar campos de porcentaje por insecto al Equipo TUV (v1 schema)
-- Los porcentajes aparecen cuando el insecto está seleccionado en tipo_insectos (multiselect)
-- Primero eliminar los campos antiguos que condicionaban en moscas/drosofilas (que no existen en v1)

DELETE FROM device_type_custom_fields
WHERE device_type_id IN (SELECT id FROM device_types WHERE name = 'Equipo TUV')
  AND field_name IN (
    'porcentaje_moscas', 'porcentaje_moscas_metalicas', 'porcentaje_moscas_cadavericas',
    'porcentaje_drosofilas', 'porcentaje_avispas', 'porcentaje_zancudos',
    'porcentaje_polillas', 'porcentaje_otros_insectos'
  );

-- Moscas: aparece cuando tipo_insectos incluye "Moscas"
INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, field_options, is_required, conditional_on, conditional_value, display_order, display_group)
SELECT dt.id, 'porcentaje_moscas', '% Moscas', 'number', NULL, false, 'tipo_insectos', 'includes:Moscas', 10, 'captura'
FROM device_types dt WHERE dt.name = 'Equipo TUV'
  AND NOT EXISTS (SELECT 1 FROM device_type_custom_fields WHERE device_type_id = dt.id AND field_name = 'porcentaje_moscas');

-- Moscas Metálicas
INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, field_options, is_required, conditional_on, conditional_value, display_order, display_group)
SELECT dt.id, 'porcentaje_moscas_metalicas', '% Moscas Metálicas', 'number', NULL, false, 'tipo_insectos', 'includes:Mosca metálica', 11, 'captura'
FROM device_types dt WHERE dt.name = 'Equipo TUV'
  AND NOT EXISTS (SELECT 1 FROM device_type_custom_fields WHERE device_type_id = dt.id AND field_name = 'porcentaje_moscas_metalicas');

-- Moscas Cadavéricas
INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, field_options, is_required, conditional_on, conditional_value, display_order, display_group)
SELECT dt.id, 'porcentaje_moscas_cadavericas', '% Moscas Cadavéricas', 'number', NULL, false, 'tipo_insectos', 'includes:Moscas cadavéricas', 12, 'captura'
FROM device_types dt WHERE dt.name = 'Equipo TUV'
  AND NOT EXISTS (SELECT 1 FROM device_type_custom_fields WHERE device_type_id = dt.id AND field_name = 'porcentaje_moscas_cadavericas');

-- Drosófilas
INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, field_options, is_required, conditional_on, conditional_value, display_order, display_group)
SELECT dt.id, 'porcentaje_drosofilas', '% Drosófilas', 'number', NULL, false, 'tipo_insectos', 'includes:Drosófilas', 13, 'captura'
FROM device_types dt WHERE dt.name = 'Equipo TUV'
  AND NOT EXISTS (SELECT 1 FROM device_type_custom_fields WHERE device_type_id = dt.id AND field_name = 'porcentaje_drosofilas');

-- Avispas
INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, field_options, is_required, conditional_on, conditional_value, display_order, display_group)
SELECT dt.id, 'porcentaje_avispas', '% Avispas', 'number', NULL, false, 'tipo_insectos', 'includes:Avispas', 14, 'captura'
FROM device_types dt WHERE dt.name = 'Equipo TUV'
  AND NOT EXISTS (SELECT 1 FROM device_type_custom_fields WHERE device_type_id = dt.id AND field_name = 'porcentaje_avispas');

-- Zancudos
INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, field_options, is_required, conditional_on, conditional_value, display_order, display_group)
SELECT dt.id, 'porcentaje_zancudos', '% Zancudos', 'number', NULL, false, 'tipo_insectos', 'includes:Zancudos', 15, 'captura'
FROM device_types dt WHERE dt.name = 'Equipo TUV'
  AND NOT EXISTS (SELECT 1 FROM device_type_custom_fields WHERE device_type_id = dt.id AND field_name = 'porcentaje_zancudos');

-- Polillas
INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, field_options, is_required, conditional_on, conditional_value, display_order, display_group)
SELECT dt.id, 'porcentaje_polillas', '% Polillas', 'number', NULL, false, 'tipo_insectos', 'includes:Polillas', 16, 'captura'
FROM device_types dt WHERE dt.name = 'Equipo TUV'
  AND NOT EXISTS (SELECT 1 FROM device_type_custom_fields WHERE device_type_id = dt.id AND field_name = 'porcentaje_polillas');

-- Otros (no tiene campo dedicado en el multiselect, pero por si acaso)
-- No se agrega porque "Otros" no es una opción en tipo_insectos

-- Verificar
SELECT dt.name as device_type, dtcf.field_name, dtcf.field_label, dtcf.conditional_on, dtcf.conditional_value, dtcf.display_order, dtcf.display_group
FROM device_type_custom_fields dtcf
JOIN device_types dt ON dt.id = dtcf.device_type_id
WHERE dt.name = 'Equipo TUV'
ORDER BY dtcf.display_order;
