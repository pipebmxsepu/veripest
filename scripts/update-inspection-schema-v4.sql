-- ============================================================
-- update-inspection-schema-v4.sql
-- Ejecutar en Supabase SQL Editor
-- ============================================================
-- ESTRUCTURA REAL de device_type_custom_fields:
--   id, device_type_id, field_name, field_label, field_type,
--   field_options TEXT[], is_required, default_value, display_order, created_at
--
-- NOTA: este script usa INSERT ... SELECT sin PL/pgSQL para maxima compatibilidad.
-- Si un tipo de dispositivo no existe en la DB, ese INSERT simplemente no inserta
-- nada (no falla). Ejecutar una sola vez.
-- ============================================================

-- ─────────────────────────────────────────────────────────────
-- 1. Extender device_type_custom_fields con metadata v4
-- ─────────────────────────────────────────────────────────────
ALTER TABLE device_type_custom_fields
  ADD COLUMN IF NOT EXISTS conditional_on    VARCHAR(100),
  ADD COLUMN IF NOT EXISTS conditional_value TEXT,
  ADD COLUMN IF NOT EXISTS auto_trigger      TEXT,
  ADD COLUMN IF NOT EXISTS display_group     VARCHAR(50),
  ADD COLUMN IF NOT EXISTS input_hint        TEXT;

-- Extender el CHECK de field_type para incluir 'photo'
ALTER TABLE device_type_custom_fields
  DROP CONSTRAINT IF EXISTS device_type_custom_fields_field_type_check;

ALTER TABLE device_type_custom_fields
  ADD CONSTRAINT device_type_custom_fields_field_type_check
  CHECK (field_type IN ('text','number','select','multiselect','boolean','date','photo'));

-- ─────────────────────────────────────────────────────────────
-- 2. Extender device_inspections con JSONB y contadores
-- ─────────────────────────────────────────────────────────────
ALTER TABLE device_inspections
  ADD COLUMN IF NOT EXISTS form_data        JSONB   DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS units_consumed   INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS bait_grams_used  INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS photo_urls       TEXT[]  DEFAULT '{}';

-- ─────────────────────────────────────────────────────────────
-- 3. Limpiar formularios anteriores (solo tipos globales)
-- ─────────────────────────────────────────────────────────────
DELETE FROM device_type_custom_fields
WHERE device_type_id IN (
  SELECT id FROM device_types WHERE company_id IS NULL
);

-- ─────────────────────────────────────────────────────────────
-- 4. TUBO CEBADERO
-- ─────────────────────────────────────────────────────────────
INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, is_required, field_options,
   conditional_on, conditional_value, auto_trigger, display_group, input_hint, display_order)
SELECT
  dt.id,
  v.field_name, v.field_label, v.field_type, v.is_required, v.field_options,
  v.conditional_on, v.conditional_value, v.auto_trigger, v.display_group, v.input_hint, v.display_order
FROM device_types dt
CROSS JOIN (VALUES
  ('unidad_presente',     'Unidad presente en terreno',     'boolean', true,  NULL::TEXT[],
   NULL, NULL, NULL, 'presencia', NULL, 1),

  ('estado_conservacion', 'Estado de la unidad',            'select',  true,
   ARRAY['Buena','Deteriorada','Dañada','Bloqueada','Extraviada'],
   'unidad_presente', 'true', NULL, 'estado_fisico', NULL, 2),

  ('repone_unidad',       '¿Se repone la unidad física?',   'boolean', false, NULL::TEXT[],
   'estado_conservacion', 'Dañada', NULL, 'estado_fisico',
   'El sistema sumará +1 tubo al resumen', 3),

  ('presenta_actividad',  '¿Hay actividad de plaga?',       'boolean', true,  NULL::TEXT[],
   'unidad_presente', 'true', NULL, 'cebo', NULL, 4),

  ('porcentaje_consumo',  'Consumo del cebo',               'select',  true,
   ARRAY['0%','25%','50%','75%','100%'],
   'unidad_presente', 'true', NULL, 'cebo',
   'Con 80% o 100% se fuerza reposición', 5),

  ('repone_cebo',         '¿Se repone el cebo?',            'boolean', false, NULL::TEXT[],
   'unidad_presente', 'true', 'force_true_if:porcentaje_consumo_in_80%,100%',
   'cebo', NULL, 6),

  ('gramos_cebo_1',       'Gramos de cebo (g)',             'number',  false, NULL::TEXT[],
   'repone_cebo', 'true', NULL, 'cebo',
   'Primer producto — asigna el producto en el resumen final', 7),

  ('gramos_cebo_2',       'Segundo producto (g)',           'number',  false, NULL::TEXT[],
   'repone_cebo', 'true', NULL, 'cebo',
   'Solo si usaste dos productos distintos en esta unidad', 8),

  ('unidad_operativa',    '¿La unidad queda operativa?',    'boolean', true,  NULL::TEXT[],
   'unidad_presente', 'true', NULL, 'estado_final', NULL, 9),

  ('motivo_no_operativa', 'Motivo no operativa',            'select',  false,
   ARRAY['Dañada irreparable','Extraviada','Bloqueada','Mojada','En reparación'],
   'unidad_operativa', 'false', NULL, 'estado_final', NULL, 10),

  ('observaciones',       'Observaciones',                  'text',    false, NULL::TEXT[],
   NULL, NULL, NULL, 'estado_final', 'Opcional', 11)

) AS v(field_name, field_label, field_type, is_required, field_options,
       conditional_on, conditional_value, auto_trigger, display_group, input_hint, display_order)
WHERE LOWER(dt.name) LIKE '%tubo%'
  AND dt.company_id IS NULL
LIMIT 11;

-- ─────────────────────────────────────────────────────────────
-- 5. CAJA CEBADORA
-- ─────────────────────────────────────────────────────────────
INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, is_required, field_options,
   conditional_on, conditional_value, auto_trigger, display_group, input_hint, display_order)
SELECT
  dt.id,
  v.field_name, v.field_label, v.field_type, v.is_required, v.field_options,
  v.conditional_on, v.conditional_value, v.auto_trigger, v.display_group, v.input_hint, v.display_order
FROM device_types dt
CROSS JOIN (VALUES
  ('unidad_presente',     'Unidad presente en terreno',     'boolean', true,  NULL::TEXT[],
   NULL, NULL, NULL, 'presencia', NULL, 1),
  ('estado_conservacion', 'Estado de la unidad',            'select',  true,
   ARRAY['Buena','Deteriorada','Dañada','Bloqueada','Extraviada'],
   'unidad_presente', 'true', NULL, 'estado_fisico', NULL, 2),
  ('repone_unidad',       '¿Se repone la unidad física?',   'boolean', false, NULL::TEXT[],
   'estado_conservacion', 'Dañada', NULL, 'estado_fisico',
   'El sistema sumará +1 caja al resumen', 3),
  ('presenta_actividad',  '¿Hay actividad de plaga?',       'boolean', true,  NULL::TEXT[],
   'unidad_presente', 'true', NULL, 'cebo', NULL, 4),
  ('porcentaje_consumo',  'Consumo del cebo',               'select',  true,
   ARRAY['0%','25%','50%','75%','100%'],
   'unidad_presente', 'true', NULL, 'cebo',
   'Con 80% o 100% se fuerza reposición', 5),
  ('repone_cebo',         '¿Se repone el cebo?',            'boolean', false, NULL::TEXT[],
   'unidad_presente', 'true', 'force_true_if:porcentaje_consumo_in_80%,100%',
   'cebo', NULL, 6),
  ('gramos_cebo_1',       'Gramos de cebo (g)',             'number',  false, NULL::TEXT[],
   'repone_cebo', 'true', NULL, 'cebo',
   'Primer producto — asigna el producto en el resumen final', 7),
  ('gramos_cebo_2',       'Segundo producto (g)',           'number',  false, NULL::TEXT[],
   'repone_cebo', 'true', NULL, 'cebo',
   'Solo si usaste dos productos distintos en esta unidad', 8),
  ('unidad_operativa',    '¿La unidad queda operativa?',    'boolean', true,  NULL::TEXT[],
   'unidad_presente', 'true', NULL, 'estado_final', NULL, 9),
  ('motivo_no_operativa', 'Motivo no operativa',            'select',  false,
   ARRAY['Dañada irreparable','Extraviada','Bloqueada','Mojada','En reparación'],
   'unidad_operativa', 'false', NULL, 'estado_final', NULL, 10),
  ('observaciones',       'Observaciones',                  'text',    false, NULL::TEXT[],
   NULL, NULL, NULL, 'estado_final', 'Opcional', 11)
) AS v(field_name, field_label, field_type, is_required, field_options,
       conditional_on, conditional_value, auto_trigger, display_group, input_hint, display_order)
WHERE (LOWER(dt.name) LIKE '%caja%' AND LOWER(dt.name) LIKE '%cebad%')
   OR (LOWER(dt.name) LIKE '%caja%')
  AND dt.company_id IS NULL
LIMIT 11;

-- ─────────────────────────────────────────────────────────────
-- 6. EQUIPO TUV
-- ─────────────────────────────────────────────────────────────
INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, is_required, field_options,
   conditional_on, conditional_value, auto_trigger, display_group, input_hint, display_order)
SELECT
  dt.id,
  v.field_name, v.field_label, v.field_type, v.is_required, v.field_options,
  v.conditional_on, v.conditional_value, v.auto_trigger, v.display_group, v.input_hint, v.display_order
FROM device_types dt
CROSS JOIN (VALUES
  ('equipo_presente',       'Equipo presente',                  'boolean', true,  NULL::TEXT[],
   NULL, NULL, NULL, 'presencia', NULL, 1),
  ('estado_equipo',         'Estado del equipo',                'select',  true,
   ARRAY['Correcto funcionamiento','Falla eléctrica','Dañado','Desconectado'],
   'equipo_presente', 'true', NULL, 'estado_fisico', NULL, 2),
  ('foto_lamina',           'Foto de la lámina',                'photo',   false, NULL::TEXT[],
   'equipo_presente', 'true', NULL, 'conteo',
   'La IA analizará la foto (próximamente)', 3),
  ('porcentaje_saturacion', 'Saturación de la lámina (%)',      'number',  true,  NULL::TEXT[],
   'equipo_presente', 'true', NULL, 'conteo', 'Número entre 0 y 100', 4),
  ('moscas',                'Moscas',                           'number',  false, NULL::TEXT[],
   'equipo_presente', 'true', NULL, 'conteo', 'Default 0', 5),
  ('moscas_metalicas',      'Moscas metálicas',                 'number',  false, NULL::TEXT[],
   'equipo_presente', 'true', NULL, 'conteo', 'Default 0', 6),
  ('moscas_cadavericas',    'Moscas cadavéricas',               'number',  false, NULL::TEXT[],
   'equipo_presente', 'true', NULL, 'conteo', 'Default 0', 7),
  ('drosofilas',            'Drosófilas',                       'number',  false, NULL::TEXT[],
   'equipo_presente', 'true', NULL, 'conteo', 'Default 0', 8),
  ('avispas',               'Avispas',                          'number',  false, NULL::TEXT[],
   'equipo_presente', 'true', NULL, 'conteo', 'Default 0', 9),
  ('zancudos_mosquitos',    'Zancudos / Mosquitos',             'number',  false, NULL::TEXT[],
   'equipo_presente', 'true', NULL, 'conteo', 'Default 0', 10),
  ('polillas',              'Polillas',                         'number',  false, NULL::TEXT[],
   'equipo_presente', 'true', NULL, 'conteo', 'Default 0', 11),
  ('otros_insectos',        'Otros insectos',                   'number',  false, NULL::TEXT[],
   'equipo_presente', 'true', NULL, 'conteo', 'Default 0', 12),
  ('cambio_placa_adhesiva', '¿Cambio de lámina adhesiva?',      'boolean', false, NULL::TEXT[],
   'equipo_presente', 'true', NULL, 'mantenimiento',
   'El sistema sumará +1 lámina al resumen', 13),
  ('cantidad_placas',       'Cantidad de láminas',              'number',  false, NULL::TEXT[],
   'cambio_placa_adhesiva', 'true', NULL, 'mantenimiento', 'Default 1', 14),
  ('cambio_tubo',           '¿Cambio de tubo UV?',              'boolean', false, NULL::TEXT[],
   'equipo_presente', 'true', NULL, 'mantenimiento',
   'El sistema sumará +1 tubo UV al resumen', 15),
  ('queda_operativo',       '¿El equipo queda operativo?',      'boolean', true,  NULL::TEXT[],
   'equipo_presente', 'true', NULL, 'estado_final', NULL, 16),
  ('motivo_no_operativo',   'Motivo no operativo',              'select',  false,
   ARRAY['Mojado','Roto','Falla eléctrica','Sin lámina','Tubo quemado','Desconectado'],
   'queda_operativo', 'false', NULL, 'estado_final', NULL, 17),
  ('observaciones',         'Observaciones',                    'text',    false, NULL::TEXT[],
   NULL, NULL, NULL, 'estado_final', 'Opcional', 18)
) AS v(field_name, field_label, field_type, is_required, field_options,
       conditional_on, conditional_value, auto_trigger, display_group, input_hint, display_order)
WHERE LOWER(dt.name) LIKE '%tuv%'
  AND dt.company_id IS NULL
LIMIT 18;

-- ─────────────────────────────────────────────────────────────
-- 7. TRAMPA PEGAJOSA / CAPTURA VIVA
-- ─────────────────────────────────────────────────────────────
INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, is_required, field_options,
   conditional_on, conditional_value, auto_trigger, display_group, input_hint, display_order)
SELECT
  dt.id,
  v.field_name, v.field_label, v.field_type, v.is_required, v.field_options,
  v.conditional_on, v.conditional_value, v.auto_trigger, v.display_group, v.input_hint, v.display_order
FROM device_types dt
CROSS JOIN (VALUES
  ('trampa_presente',      'Trampa presente',                  'boolean', true,  NULL::TEXT[],
   NULL, NULL, NULL, 'presencia', NULL, 1),
  ('estado_trampa',        'Estado de la trampa',              'select',  true,
   ARRAY['Buena','Deteriorada','Dañada'],
   'trampa_presente', 'true', NULL, 'estado_fisico', NULL, 2),
  ('presenta_capturas',    '¿Hay capturas?',                   'boolean', true,  NULL::TEXT[],
   'trampa_presente', 'true', NULL, 'capturas', NULL, 3),
  ('cantidad_capturas',    'Cantidad de capturas (u)',         'number',  false, NULL::TEXT[],
   'presenta_capturas', 'true', NULL, 'capturas', NULL, 4),
  ('tipo_insecto_captura', 'Tipo de insecto capturado',        'text',    false, NULL::TEXT[],
   'presenta_capturas', 'true', NULL, 'capturas',
   'Ej: cucarachas, hormigas, moscas', 5),
  ('repone_trampa',        '¿Se repone la trampa?',            'boolean', false, NULL::TEXT[],
   'trampa_presente', 'true', NULL, 'mantenimiento',
   'El sistema sumará +1 trampa al resumen', 6),
  ('trampa_operativa',     '¿La trampa queda operativa?',      'boolean', true,  NULL::TEXT[],
   'trampa_presente', 'true', NULL, 'estado_final', NULL, 7),
  ('motivo_no_operativa',  'Motivo no operativa',              'select',  false,
   ARRAY['Dañada','Extraviada','Bloqueada'],
   'trampa_operativa', 'false', NULL, 'estado_final', NULL, 8),
  ('observaciones',        'Observaciones',                    'text',    false, NULL::TEXT[],
   NULL, NULL, NULL, 'estado_final', 'Opcional', 9)
) AS v(field_name, field_label, field_type, is_required, field_options,
       conditional_on, conditional_value, auto_trigger, display_group, input_hint, display_order)
WHERE (LOWER(dt.name) LIKE '%trampa%'
    OR LOWER(dt.name) LIKE '%captura%'
    OR LOWER(dt.name) LIKE '%pegajosa%')
  AND dt.company_id IS NULL
LIMIT 9;

-- ─────────────────────────────────────────────────────────────
-- 8. DESINSECTACION / HIGIENIZADO / SANITIZADO
--    Se inserta por cada tipo que coincida con el patron
-- ─────────────────────────────────────────────────────────────
INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, is_required, field_options,
   conditional_on, conditional_value, auto_trigger, display_group, input_hint, display_order)
SELECT
  dt.id,
  v.field_name, v.field_label, v.field_type, v.is_required, v.field_options,
  v.conditional_on, v.conditional_value, v.auto_trigger, v.display_group, v.input_hint, v.display_order
FROM device_types dt
CROSS JOIN (VALUES
  ('area_tratada',          'Área tratada',                    'multiselect', true,
   ARRAY['Interior','Exterior','Perímetro','Baños','Cocina','Bodega','Patio','Otro'],
   NULL, NULL, NULL, 'presencia', NULL, 1),
  ('producto_1',            'Producto principal',              'text',        true,  NULL::TEXT[],
   NULL, NULL, NULL, 'mantenimiento',
   'Se confirma en el resumen final', 2),
  ('cantidad_producto_1',   'Cantidad producto 1',             'number',      true,  NULL::TEXT[],
   NULL, NULL, NULL, 'mantenimiento', 'En cc, ml o gr', 3),
  ('usa_segundo_producto',  '¿Usó un segundo producto?',       'boolean',     false, NULL::TEXT[],
   NULL, NULL, NULL, 'mantenimiento', NULL, 4),
  ('producto_2',            'Segundo producto',                'text',        false, NULL::TEXT[],
   'usa_segundo_producto', 'true', NULL, 'mantenimiento', NULL, 5),
  ('cantidad_producto_2',   'Cantidad producto 2',             'number',      false, NULL::TEXT[],
   'usa_segundo_producto', 'true', NULL, 'mantenimiento', NULL, 6),
  ('tiempo_reingreso',      'Tiempo de reingreso',             'select',      true,
   ARRAY['30 min','1 hora','2 horas','4 horas','8 horas','24 horas'],
   NULL, NULL, NULL, 'estado_final', NULL, 7),
  ('observaciones',         'Observaciones',                   'text',        false, NULL::TEXT[],
   NULL, NULL, NULL, 'estado_final', 'Opcional', 8)
) AS v(field_name, field_label, field_type, is_required, field_options,
       conditional_on, conditional_value, auto_trigger, display_group, input_hint, display_order)
WHERE (LOWER(dt.name) LIKE '%desinsect%'
    OR LOWER(dt.name) LIKE '%higien%'
    OR LOWER(dt.name) LIKE '%sanit%')
  AND dt.company_id IS NULL;

-- ─────────────────────────────────────────────────────────────
-- 9. Verificacion final — muestra campos por tipo de dispositivo
-- ─────────────────────────────────────────────────────────────
SELECT
  dt.name         AS tipo_dispositivo,
  COUNT(f.id)     AS campos_insertados
FROM device_types dt
LEFT JOIN device_type_custom_fields f ON f.device_type_id = dt.id
WHERE dt.company_id IS NULL
GROUP BY dt.name
ORDER BY dt.name;
