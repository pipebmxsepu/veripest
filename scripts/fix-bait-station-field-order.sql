-- ============================================
-- FIX: Reordenar campos para flujo lógico correcto
-- repone_unidad (orden 4) ANTES de cantidad_cebo_gr (orden 5)
-- ============================================

-- 1. ELIMINAR TODOS los campos custom de Tubo Cebadero
DELETE FROM device_type_custom_fields
WHERE device_type_id = (SELECT id FROM device_types WHERE name = 'Tubo Cebadero' AND service_category = 'desratizacion' AND company_id IS NULL);

-- 2. ELIMINAR TODOS los campos custom de Caja Cebadora
DELETE FROM device_type_custom_fields
WHERE device_type_id = (SELECT id FROM device_types WHERE name = 'Caja Cebadora' AND service_category = 'desratizacion' AND company_id IS NULL);

-- 3. RECREAR campos con orden correcto para TUBO CEBADERO
WITH t AS (SELECT id FROM device_types WHERE name = 'Tubo Cebadero' AND service_category = 'desratizacion' AND company_id IS NULL)
INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, field_options, is_required, display_order, conditional_on, conditional_value, display_group, auto_trigger)
SELECT t.id, f.field_name, f.field_label, f.field_type, f.field_options::text[], f.is_required, f.display_order, f.conditional_on, f.conditional_value, f.display_group, f.auto_trigger
FROM t, (VALUES
  -- PRESENCIA
  ('unidad_presente',      'Unidad (plástico) Presente',       'boolean', NULL,                                                                       true,  1, NULL,                    NULL,               'presencia', NULL),
  -- INSPECCIÓN
  ('motivo_ausencia',      'Motivo de Ausencia',               'select',  ARRAY['Extraviada','Bloqueada'],                                               true,  2, 'unidad_presente',        'false',             'inspeccion', NULL),
  ('estado_dispositivo',   'Estado del Dispositivo',           'select',  ARRAY['Buena','Deteriorada','Dañada'],                                          true,  3, 'unidad_presente',        'true',              'inspeccion', NULL),
  ('repone_unidad',        'Reponer Dispositivo (plástico)',   'boolean', NULL,                                                                       false, 4, NULL,                    NULL,               'inspeccion', NULL),
  -- CEBO
  ('cantidad_cebo_gr',     'Cantidad de Cebo (gramos)',        'number',  NULL,                                                                       false, 5, 'repone_cebo',            'true',             'cebo', NULL),
  ('condicion_cebo',       'Condición del Cebo (rodenticida)', 'select',  ARRAY['Consumo normal','Cebo húmedo','Cebo temperatura elevada','Cebo en mal estado'], false, 6, 'unidad_presente&&estado_dispositivo', 'true&&not_in:Dañada', 'cebo', NULL),
  ('porcentaje_consumo',   '% Consumo de Cebo',                'select',  ARRAY['0%','25%','50%','75%','100%'],                                         false, 7, 'condicion_cebo',         'Consumo normal',   'cebo', NULL),
  ('repone_cebo',          'Reponer Cebo (rodenticida)',       'boolean', NULL,                                                                       false, 8, 'unidad_presente&&estado_dispositivo', 'true&&not_in:Dañada', 'cebo', 'force_true_if:porcentaje_consumo_in_50%,80%,100%|force_false_if:porcentaje_consumo_in_0%,25%'),
  -- ESTADO FINAL
  ('unidad_operativa',     'Dispositivo Queda Operativo',      'boolean', NULL,                                                                       true,  9, NULL,                    NULL,               'cierre', NULL),
  ('motivo_no_operativa',  'Motivo No Operativo',              'select',  ARRAY['Dañada irreparable','Extraviada','Bloqueada sin acceso','Mojada','En reparación'], false, 10, 'unidad_operativa',       'false',            'cierre', NULL),
  ('observaciones',        'Observaciones',                    'text',    NULL,                                                                       false, 11, NULL,                   NULL,               'cierre', NULL)
) AS f(field_name, field_label, field_type, field_options, is_required, display_order, conditional_on, conditional_value, display_group, auto_trigger);

-- 4. RECREAR campos con orden correcto para CAJA CEBADORA
WITH t AS (SELECT id FROM device_types WHERE name = 'Caja Cebadora' AND service_category = 'desratizacion' AND company_id IS NULL)
INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, field_options, is_required, display_order, conditional_on, conditional_value, display_group, auto_trigger)
SELECT t.id, f.field_name, f.field_label, f.field_type, f.field_options::text[], f.is_required, f.display_order, f.conditional_on, f.conditional_value, f.display_group, f.auto_trigger
FROM t, (VALUES
  ('unidad_presente',      'Unidad (plástico) Presente',       'boolean', NULL,                                                                       true,  1, NULL,                    NULL,               'presencia', NULL),
  ('motivo_ausencia',      'Motivo de Ausencia',               'select',  ARRAY['Extraviada','Bloqueada'],                                               true,  2, 'unidad_presente',        'false',             'inspeccion', NULL),
  ('estado_dispositivo',   'Estado del Dispositivo',           'select',  ARRAY['Buena','Deteriorada','Dañada'],                                          true,  3, 'unidad_presente',        'true',              'inspeccion', NULL),
  ('repone_unidad',        'Reponer Dispositivo (plástico)',   'boolean', NULL,                                                                       false, 4, NULL,                    NULL,               'inspeccion', NULL),
  ('cantidad_cebo_gr',     'Cantidad de Cebo (gramos)',        'number',  NULL,                                                                       false, 5, 'repone_cebo',            'true',             'cebo', NULL),
  ('condicion_cebo',       'Condición del Cebo (rodenticida)', 'select',  ARRAY['Consumo normal','Cebo húmedo','Cebo temperatura elevada','Cebo en mal estado'], false, 6, 'unidad_presente&&estado_dispositivo', 'true&&not_in:Dañada', 'cebo', NULL),
  ('porcentaje_consumo',   '% Consumo de Cebo',                'select',  ARRAY['0%','25%','50%','75%','100%'],                                         false, 7, 'condicion_cebo',         'Consumo normal',   'cebo', NULL),
  ('repone_cebo',          'Reponer Cebo (rodenticida)',       'boolean', NULL,                                                                       false, 8, 'unidad_presente&&estado_dispositivo', 'true&&not_in:Dañada', 'cebo', 'force_true_if:porcentaje_consumo_in_50%,80%,100%|force_false_if:porcentaje_consumo_in_0%,25%'),
  ('unidad_operativa',     'Dispositivo Queda Operativo',      'boolean', NULL,                                                                       true,  9, NULL,                    NULL,               'cierre', NULL),
  ('motivo_no_operativa',  'Motivo No Operativa',              'select',  ARRAY['Dañada irreparable','Extraviada','Bloqueada sin acceso','Mojada','En reparación'], false, 10, 'unidad_operativa',       'false',            'cierre', NULL),
  ('observaciones',        'Observaciones',                    'text',    NULL,                                                                       false, 11, NULL,                   NULL,               'cierre', NULL)
) AS f(field_name, field_label, field_type, field_options, is_required, display_order, conditional_on, conditional_value, display_group, auto_trigger);

-- 5. VERIFICAR orden
SELECT
  dt.name AS "Dispositivo",
  dtcf.field_name AS "Campo",
  dtcf.field_label AS "Label",
  dtcf.display_order AS "Orden",
  dtcf.display_group AS "Grupo"
FROM device_type_custom_fields dtcf
JOIN device_types dt ON dt.id = dtcf.device_type_id
WHERE dt.name IN ('Tubo Cebadero', 'Caja Cebadora')
  AND dt.service_category = 'desratizacion'
  AND dt.company_id IS NULL
ORDER BY dt.name, dtcf.display_order;
