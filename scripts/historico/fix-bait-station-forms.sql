-- ============================================
-- FIX: Formulario corregido para Tubo Cebadero y Caja Cebadora
-- Flujo: Unidad Presente → Estado → Condición Cebo → % Consumo → Repone Cebo → Cantidad → Unidad Operativa → Observaciones
-- ============================================

-- ============================================
-- 1. LIMPIAR CAMPOS DUPLICADOS Y OBSOLETOS
-- ============================================

-- Eliminar campos obsoletos de Tubo Cebadero
DELETE FROM device_type_custom_fields
WHERE device_type_id = (SELECT id FROM device_types WHERE name = 'Tubo Cebadero' AND service_category = 'desratizacion' AND company_id IS NULL)
  AND field_name IN (
    'presenta_actividad',      -- Redundante con % Consumo
    'motivo_reposicion_cebo',  -- No necesario
    'motivo_reposicion_otro',  -- No necesario
    'producto_cebo_2',         -- No necesario
    'cantidad_cebo_gr_2',      -- No necesario
    'producto_cebo_1',         -- Reemplazado por cantidad_cebo_gr
    'cantidad_cebo',           -- Reemplazado por cantidad_cebo_gr
    'comportamiento',          -- Reemplazado por estado_dispositivo
    'repone_unidad'            -- Se recrea con condiciones correctas
  );

-- Eliminar campos obsoletos de Caja Cebadora
DELETE FROM device_type_custom_fields
WHERE device_type_id = (SELECT id FROM device_types WHERE name = 'Caja Cebadora' AND service_category = 'desratizacion' AND company_id IS NULL)
  AND field_name IN (
    'presenta_actividad',
    'motivo_reposicion_cebo',
    'motivo_reposicion_otro',
    'producto_cebo_2',
    'cantidad_cebo_gr_2',
    'producto_cebo_1',
    'cantidad_cebo',
    'comportamiento',
    'repone_unidad'
  );

-- ============================================
-- 2. CAMPOS CORREGIDOS PARA TUBO CEBADERO
-- ============================================

WITH t AS (SELECT id FROM device_types WHERE name = 'Tubo Cebadero' AND service_category = 'desratizacion' AND company_id IS NULL)
INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, field_options, is_required, display_order, conditional_on, conditional_value, display_group, auto_trigger)
SELECT t.id, f.field_name, f.field_label, f.field_type, f.field_options::text[], f.is_required, f.display_order, f.conditional_on, f.conditional_value, f.display_group, f.auto_trigger
FROM t, (VALUES
  -- 1. Unidad Presente
  ('unidad_presente',      'Unidad (plástico) Presente',       'boolean', NULL,                                                                       true,  1, NULL,                    NULL,               'presencia', NULL),
  -- 2. Estado del Dispositivo (solo si unidad presente)
  ('estado_dispositivo',   'Estado del Dispositivo',           'select',  ARRAY['Buena','Deteriorada','Dañada','Extraviada','Bloqueada'],        true,  2, 'unidad_presente',        'true',             'inspeccion', NULL),
  -- 3. Condición del Cebo (solo si unidad presente Y estado no es Extraviada/Bloqueada)
  ('condicion_cebo',       'Condición del Cebo (rodenticida)', 'select',  ARRAY['Consumo normal','Cebo húmedo','Cebo temperatura elevada','Cebo en mal estado'], false, 3, 'unidad_presente&&estado_dispositivo', 'true&&not_in:Extraviada,Bloqueada', 'cebo', NULL),
  -- 4. % Consumo (solo si condición = Consumo normal)
  ('porcentaje_consumo',   '% Consumo de Cebo',                'select',  ARRAY['0%','25%','50%','75%','100%'],                            false, 4, 'condicion_cebo',         'Consumo normal',   'cebo', NULL),
  -- 5. Repone Cebo (auto-trigger: 50%+ fuerza Sí, 0%/25% fuerza No)
  ('repone_cebo',          'Reponer Cebo (rodenticida)',       'boolean', NULL,                                                                       false, 5, 'unidad_presente&&estado_dispositivo', 'true&&not_in:Extraviada,Bloqueada', 'cebo', 'force_true_if:porcentaje_consumo_in_50%,80%,100%|force_false_if:porcentaje_consumo_in_0%,25%'),
  -- 6. Cantidad de Cebo (solo si repone_cebo = true)
  ('cantidad_cebo_gr',     'Cantidad de Cebo (gramos)',        'number',  NULL,                                                                       false, 6, 'repone_cebo',            'true',             'cebo', NULL),
  -- 7. Repone Unidad (solo si estado = Dañada/Extraviada/Bloqueada O unidad no presente)
  ('repone_unidad',        'Reponer Dispositivo (plástico)',   'boolean', NULL,                                                                       false, 7, NULL,                    NULL,               'cierre', NULL),
  -- 8. Unidad Operativa (siempre)
  ('unidad_operativa',     'Dispositivo Queda Operativo',      'boolean', NULL,                                                                       true,  8, NULL,                    NULL,               'cierre', NULL),
  -- 9. Motivo No Operativa (solo si unidad_operativa = false)
  ('motivo_no_operativa',  'Motivo No Operativo',              'select',  ARRAY['Dañada irreparable','Extraviada','Bloqueada sin acceso','Mojada','En reparación'], false, 9, 'unidad_operativa',       'false',            'cierre', NULL),
  -- 10. Observaciones (siempre)
  ('observaciones',        'Observaciones',                    'text',    NULL,                                                                       false, 10, NULL,                   NULL,               'cierre', NULL)
) AS f(field_name, field_label, field_type, field_options, is_required, display_order, conditional_on, conditional_value, display_group, auto_trigger);

-- ============================================
-- 3. CAMPOS CORREGIDOS PARA CAJA CEBADORA
-- ============================================

WITH t AS (SELECT id FROM device_types WHERE name = 'Caja Cebadora' AND service_category = 'desratizacion' AND company_id IS NULL)
INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, field_options, is_required, display_order, conditional_on, conditional_value, display_group, auto_trigger)
SELECT t.id, f.field_name, f.field_label, f.field_type, f.field_options::text[], f.is_required, f.display_order, f.conditional_on, f.conditional_value, f.display_group, f.auto_trigger
FROM t, (VALUES
  ('unidad_presente',      'Unidad (plástico) Presente',       'boolean', NULL,                                                                       true,  1, NULL,                    NULL,               'presencia', NULL),
  ('estado_dispositivo',   'Estado del Dispositivo',           'select',  ARRAY['Buena','Deteriorada','Dañada','Extraviada','Bloqueada'],        true,  2, 'unidad_presente',        'true',             'inspeccion', NULL),
  ('condicion_cebo',       'Condición del Cebo (rodenticida)', 'select',  ARRAY['Consumo normal','Cebo húmedo','Cebo temperatura elevada','Cebo en mal estado'], false, 3, 'unidad_presente&&estado_dispositivo', 'true&&not_in:Extraviada,Bloqueada', 'cebo', NULL),
  ('porcentaje_consumo',   '% Consumo de Cebo',                'select',  ARRAY['0%','25%','50%','75%','100%'],                            false, 4, 'condicion_cebo',         'Consumo normal',   'cebo', NULL),
  ('repone_cebo',          'Reponer Cebo (rodenticida)',       'boolean', NULL,                                                                       false, 5, 'unidad_presente&&estado_dispositivo', 'true&&not_in:Extraviada,Bloqueada', 'cebo', 'force_true_if:porcentaje_consumo_in_50%,80%,100%|force_false_if:porcentaje_consumo_in_0%,25%'),
  ('cantidad_cebo_gr',     'Cantidad de Cebo (gramos)',        'number',  NULL,                                                                       false, 6, 'repone_cebo',            'true',             'cebo', NULL),
  ('repone_unidad',        'Reponer Dispositivo (plástico)',   'boolean', NULL,                                                                       false, 7, NULL,                    NULL,               'cierre', NULL),
  ('unidad_operativa',     'Dispositivo Queda Operativo',      'boolean', NULL,                                                                       true,  8, NULL,                    NULL,               'cierre', NULL),
  ('motivo_no_operativa',  'Motivo No Operativo',              'select',  ARRAY['Dañada irreparable','Extraviada','Bloqueada sin acceso','Mojada','En reparación'], false, 9, 'unidad_operativa',       'false',            'cierre', NULL),
  ('observaciones',        'Observaciones',                    'text',    NULL,                                                                       false, 10, NULL,                   NULL,               'cierre', NULL)
) AS f(field_name, field_label, field_type, field_options, is_required, display_order, conditional_on, conditional_value, display_group, auto_trigger);

-- ============================================
-- 4. VERIFICACIÓN
-- ============================================

SELECT
  dt.name AS "Dispositivo",
  dtcf.field_name AS "Campo",
  dtcf.field_label AS "Label",
  dtcf.field_type AS "Tipo",
  dtcf.is_required AS "Requerido",
  dtcf.conditional_on AS "Condición",
  dtcf.conditional_value AS "Valor Condición",
  dtcf.auto_trigger AS "Auto Trigger",
  dtcf.display_group AS "Grupo",
  dtcf.display_order AS "Orden"
FROM device_type_custom_fields dtcf
JOIN device_types dt ON dt.id = dtcf.device_type_id
WHERE dt.name IN ('Tubo Cebadero', 'Caja Cebadora')
  AND dt.service_category = 'desratizacion'
  AND dt.company_id IS NULL
ORDER BY dt.name, dtcf.display_order;
