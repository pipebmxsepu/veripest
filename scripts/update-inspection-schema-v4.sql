-- ============================================================
-- update-inspection-schema-v4.sql
-- Ejecutar en Supabase SQL Editor
-- ============================================================
-- ESTRUCTURA REAL de device_type_custom_fields:
--   id, device_type_id, field_name, field_label, field_type,
--   field_options TEXT[], is_required, default_value, display_order, created_at
--
-- ESTRUCTURA REAL de device_types:
--   id, company_id (NULL = global), name, service_category, ...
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
-- 3. Limpiar formularios anteriores (tipos globales = company_id IS NULL en device_types)
-- ─────────────────────────────────────────────────────────────
DELETE FROM device_type_custom_fields
WHERE device_type_id IN (
  SELECT id FROM device_types WHERE company_id IS NULL
);

-- ─────────────────────────────────────────────────────────────
-- 4. Formulario: TUBO CEBADERO
-- ─────────────────────────────────────────────────────────────
DO $$
DECLARE
  v_type_id UUID;
BEGIN
  SELECT id INTO v_type_id FROM device_types
  WHERE LOWER(name) LIKE '%tubo%'
    AND company_id IS NULL
  LIMIT 1;

  IF v_type_id IS NULL THEN
    RAISE NOTICE 'device_type Tubo no encontrado, saltando.';
    RETURN;
  END IF;

  INSERT INTO device_type_custom_fields
    (device_type_id, field_name, field_label, field_type, is_required, field_options,
     conditional_on, conditional_value, auto_trigger, display_group, input_hint, display_order)
  VALUES
    -- PRESENCIA
    (v_type_id, 'unidad_presente',     'Unidad presente en terreno',    'boolean', true,  NULL,
     NULL, NULL, NULL, 'presencia', NULL, 1),

    -- ESTADO FISICO
    (v_type_id, 'estado_conservacion', 'Estado de la unidad',           'select',  true,
     ARRAY['Buena','Deteriorada','Dañada','Bloqueada','Extraviada'],
     'unidad_presente', 'true', NULL, 'estado_fisico', NULL, 2),

    (v_type_id, 'repone_unidad',       '¿Se repone la unidad física?',  'boolean', false, NULL,
     'estado_conservacion', 'Dañada', NULL, 'estado_fisico',
     'El sistema sumará +1 tubo al resumen de materiales', 3),

    -- CEBO
    (v_type_id, 'presenta_actividad',  '¿Hay actividad de plaga?',      'boolean', true,  NULL,
     'unidad_presente', 'true', NULL, 'cebo', NULL, 4),

    (v_type_id, 'porcentaje_consumo',  'Consumo del cebo',              'select',  true,
     ARRAY['0%','25%','50%','75%','100%'],
     'unidad_presente', 'true', NULL, 'cebo',
     'Con 100% el sistema forzará la reposición de cebo', 5),

    (v_type_id, 'repone_cebo',         '¿Se repone el cebo?',           'boolean', false, NULL,
     'unidad_presente', 'true',
     'force_true_if:porcentaje_consumo=100%',
     'cebo', NULL, 6),

    (v_type_id, 'gramos_cebo_1',       'Gramos de cebo (g)',            'number',  false, NULL,
     'repone_cebo', 'true', NULL, 'cebo',
     'Primer producto — asigna el producto en el resumen final', 7),

    (v_type_id, 'gramos_cebo_2',       'Segundo producto (g)',          'number',  false, NULL,
     'repone_cebo', 'true', NULL, 'cebo',
     'Solo si usaste dos productos distintos en esta unidad', 8),

    -- ESTADO FINAL
    (v_type_id, 'unidad_operativa',    '¿La unidad queda operativa?',   'boolean', true,  NULL,
     'unidad_presente', 'true', NULL, 'estado_final', NULL, 9),

    (v_type_id, 'motivo_no_operativa', 'Motivo',                        'select',  false,
     ARRAY['Dañada irreparable','Extraviada','Bloqueada','Mojada','En reparación'],
     'unidad_operativa', 'false', NULL, 'estado_final', NULL, 10),

    (v_type_id, 'observaciones',       'Observaciones',                 'text',    false, NULL,
     NULL, NULL, NULL, 'estado_final',
     'Opcional — notas adicionales sobre esta unidad', 11);

  RAISE NOTICE 'Formulario Tubo Cebadero insertado (id: %)', v_type_id;
END$$;

-- ─────────────────────────────────────────────────────────────
-- 5. Formulario: CAJA CEBADORA
-- ─────────────────────────────────────────────────────────────
DO $$
DECLARE
  v_type_id UUID;
BEGIN
  SELECT id INTO v_type_id FROM device_types
  WHERE LOWER(name) LIKE '%caja%' AND LOWER(name) LIKE '%cebad%'
    AND company_id IS NULL
  LIMIT 1;

  IF v_type_id IS NULL THEN
    -- Intentar solo con 'caja'
    SELECT id INTO v_type_id FROM device_types
    WHERE LOWER(name) LIKE '%caja%'
      AND company_id IS NULL
    LIMIT 1;
  END IF;

  IF v_type_id IS NULL THEN
    RAISE NOTICE 'device_type Caja Cebadora no encontrado, saltando.';
    RETURN;
  END IF;

  INSERT INTO device_type_custom_fields
    (device_type_id, field_name, field_label, field_type, is_required, field_options,
     conditional_on, conditional_value, auto_trigger, display_group, input_hint, display_order)
  VALUES
    (v_type_id, 'unidad_presente',     'Unidad presente en terreno',    'boolean', true,  NULL,
     NULL, NULL, NULL, 'presencia', NULL, 1),
    (v_type_id, 'estado_conservacion', 'Estado de la unidad',           'select',  true,
     ARRAY['Buena','Deteriorada','Dañada','Bloqueada','Extraviada'],
     'unidad_presente', 'true', NULL, 'estado_fisico', NULL, 2),
    (v_type_id, 'repone_unidad',       '¿Se repone la unidad física?',  'boolean', false, NULL,
     'estado_conservacion', 'Dañada', NULL, 'estado_fisico',
     'El sistema sumará +1 caja al resumen de materiales', 3),
    (v_type_id, 'presenta_actividad',  '¿Hay actividad de plaga?',      'boolean', true,  NULL,
     'unidad_presente', 'true', NULL, 'cebo', NULL, 4),
    (v_type_id, 'porcentaje_consumo',  'Consumo del cebo',              'select',  true,
     ARRAY['0%','25%','50%','75%','100%'],
     'unidad_presente', 'true', NULL, 'cebo',
     'Con 100% el sistema forzará la reposición de cebo', 5),
    (v_type_id, 'repone_cebo',         '¿Se repone el cebo?',           'boolean', false, NULL,
     'unidad_presente', 'true',
     'force_true_if:porcentaje_consumo=100%',
     'cebo', NULL, 6),
    (v_type_id, 'gramos_cebo_1',       'Gramos de cebo (g)',            'number',  false, NULL,
     'repone_cebo', 'true', NULL, 'cebo',
     'Primer producto — asigna el producto en el resumen final', 7),
    (v_type_id, 'gramos_cebo_2',       'Segundo producto (g)',          'number',  false, NULL,
     'repone_cebo', 'true', NULL, 'cebo',
     'Solo si usaste dos productos distintos en esta unidad', 8),
    (v_type_id, 'unidad_operativa',    '¿La unidad queda operativa?',   'boolean', true,  NULL,
     'unidad_presente', 'true', NULL, 'estado_final', NULL, 9),
    (v_type_id, 'motivo_no_operativa', 'Motivo',                        'select',  false,
     ARRAY['Dañada irreparable','Extraviada','Bloqueada','Mojada','En reparación'],
     'unidad_operativa', 'false', NULL, 'estado_final', NULL, 10),
    (v_type_id, 'observaciones',       'Observaciones',                 'text',    false, NULL,
     NULL, NULL, NULL, 'estado_final', 'Opcional', 11);

  RAISE NOTICE 'Formulario Caja Cebadora insertado (id: %)', v_type_id;
END$$;

-- ─────────────────────────────────────────────────────────────
-- 6. Formulario: EQUIPO TUV
-- ─────────────────────────────────────────────────────────────
DO $$
DECLARE
  v_type_id UUID;
BEGIN
  SELECT id INTO v_type_id FROM device_types
  WHERE LOWER(name) LIKE '%tuv%'
    AND company_id IS NULL
  LIMIT 1;

  IF v_type_id IS NULL THEN
    RAISE NOTICE 'device_type TUV no encontrado, saltando.';
    RETURN;
  END IF;

  INSERT INTO device_type_custom_fields
    (device_type_id, field_name, field_label, field_type, is_required, field_options,
     conditional_on, conditional_value, auto_trigger, display_group, input_hint, display_order)
  VALUES
    (v_type_id, 'equipo_presente',        'Equipo presente',                  'boolean', true,  NULL,
     NULL, NULL, NULL, 'presencia', NULL, 1),

    (v_type_id, 'estado_equipo',          'Estado del equipo',                'select',  true,
     ARRAY['Correcto funcionamiento','Falla eléctrica','Dañado','Desconectado'],
     'equipo_presente', 'true', NULL, 'estado_fisico', NULL, 2),

    (v_type_id, 'foto_lamina',            'Foto de la lámina',                'photo',   false, NULL,
     'equipo_presente', 'true', NULL, 'conteo',
     'La IA analizará la foto y pre-completará saturación y conteo (próximamente)', 3),

    (v_type_id, 'porcentaje_saturacion',  'Saturación de la lámina (%)',      'number',  true,  NULL,
     'equipo_presente', 'true', NULL, 'conteo',
     'Número entre 0 y 100', 4),

    (v_type_id, 'moscas',                 'Moscas',                           'number',  false, NULL,
     'equipo_presente', 'true', NULL, 'conteo', 'Default 0', 5),
    (v_type_id, 'moscas_metalicas',       'Moscas metálicas',                 'number',  false, NULL,
     'equipo_presente', 'true', NULL, 'conteo', 'Default 0', 6),
    (v_type_id, 'moscas_cadavericas',     'Moscas cadavéricas',               'number',  false, NULL,
     'equipo_presente', 'true', NULL, 'conteo', 'Default 0', 7),
    (v_type_id, 'drosofilas',             'Drosófilas',                       'number',  false, NULL,
     'equipo_presente', 'true', NULL, 'conteo', 'Default 0', 8),
    (v_type_id, 'avispas',                'Avispas',                          'number',  false, NULL,
     'equipo_presente', 'true', NULL, 'conteo', 'Default 0', 9),
    (v_type_id, 'zancudos_mosquitos',     'Zancudos / Mosquitos',             'number',  false, NULL,
     'equipo_presente', 'true', NULL, 'conteo', 'Default 0', 10),
    (v_type_id, 'polillas',               'Polillas',                         'number',  false, NULL,
     'equipo_presente', 'true', NULL, 'conteo', 'Default 0', 11),
    (v_type_id, 'otros_insectos',         'Otros insectos',                   'number',  false, NULL,
     'equipo_presente', 'true', NULL, 'conteo', 'Default 0', 12),

    (v_type_id, 'cambio_placa_adhesiva',  '¿Cambio de lámina adhesiva?',      'boolean', false, NULL,
     'equipo_presente', 'true', NULL, 'mantenimiento',
     'El sistema sumará +1 lámina al resumen', 13),
    (v_type_id, 'cantidad_placas',        'Cantidad de láminas',              'number',  false, NULL,
     'cambio_placa_adhesiva', 'true', NULL, 'mantenimiento', 'Default 1', 14),
    (v_type_id, 'cambio_tubo',            '¿Cambio de tubo UV?',              'boolean', false, NULL,
     'equipo_presente', 'true', NULL, 'mantenimiento',
     'El sistema sumará +1 tubo UV al resumen', 15),

    (v_type_id, 'queda_operativo',        '¿El equipo queda operativo?',      'boolean', true,  NULL,
     'equipo_presente', 'true', NULL, 'estado_final', NULL, 16),
    (v_type_id, 'motivo_no_operativo',    'Motivo',                           'select',  false,
     ARRAY['Mojado','Roto','Falla eléctrica','Sin lámina','Tubo quemado','Desconectado'],
     'queda_operativo', 'false', NULL, 'estado_final', NULL, 17),
    (v_type_id, 'observaciones',          'Observaciones',                    'text',    false, NULL,
     NULL, NULL, NULL, 'estado_final', 'Opcional', 18);

  RAISE NOTICE 'Formulario TUV insertado (id: %)', v_type_id;
END$$;

-- ─────────────────────────────────────────────────────────────
-- 7. Formulario: TRAMPA PEGAJOSA / CAPTURA VIVA
-- ─────────────────────────────────────────────────────────────
DO $$
DECLARE
  v_type_id UUID;
BEGIN
  SELECT id INTO v_type_id FROM device_types
  WHERE (LOWER(name) LIKE '%trampa%' OR LOWER(name) LIKE '%captura%' OR LOWER(name) LIKE '%pegajosa%')
    AND company_id IS NULL
  LIMIT 1;

  IF v_type_id IS NULL THEN
    RAISE NOTICE 'device_type Trampa/Captura no encontrado, saltando.';
    RETURN;
  END IF;

  INSERT INTO device_type_custom_fields
    (device_type_id, field_name, field_label, field_type, is_required, field_options,
     conditional_on, conditional_value, auto_trigger, display_group, input_hint, display_order)
  VALUES
    (v_type_id, 'trampa_presente',     'Trampa presente',                   'boolean', true,  NULL,
     NULL, NULL, NULL, 'presencia', NULL, 1),
    (v_type_id, 'estado_trampa',       'Estado de la trampa',               'select',  true,
     ARRAY['Buena','Deteriorada','Dañada'],
     'trampa_presente', 'true', NULL, 'estado_fisico', NULL, 2),
    (v_type_id, 'presenta_capturas',   '¿Hay capturas?',                    'boolean', true,  NULL,
     'trampa_presente', 'true', NULL, 'cebo', NULL, 3),
    (v_type_id, 'cantidad_capturas',   'Cantidad de capturas (u)',          'number',  false, NULL,
     'presenta_capturas', 'true', NULL, 'cebo', NULL, 4),
    (v_type_id, 'tipo_insecto_captura','Tipo de insecto capturado',         'text',    false, NULL,
     'presenta_capturas', 'true', NULL, 'cebo',
     'Ej: cucarachas, hormigas, moscas', 5),
    (v_type_id, 'repone_trampa',       '¿Se repone la trampa?',             'boolean', false, NULL,
     'trampa_presente', 'true', NULL, 'mantenimiento',
     'El sistema sumará +1 trampa al resumen', 6),
    (v_type_id, 'trampa_operativa',    '¿La trampa queda operativa?',       'boolean', true,  NULL,
     'trampa_presente', 'true', NULL, 'estado_final', NULL, 7),
    (v_type_id, 'motivo_no_operativa', 'Motivo',                            'select',  false,
     ARRAY['Dañada','Extraviada','Bloqueada'],
     'trampa_operativa', 'false', NULL, 'estado_final', NULL, 8),
    (v_type_id, 'observaciones',       'Observaciones',                     'text',    false, NULL,
     NULL, NULL, NULL, 'estado_final', 'Opcional', 9);

  RAISE NOTICE 'Formulario Trampa/Captura insertado (id: %)', v_type_id;
END$$;

-- ─────────────────────────────────────────────────────────────
-- 8. Formulario: DESINSECTACION / HIGIENIZADO / SANITIZADO
-- ─────────────────────────────────────────────────────────────
DO $$
DECLARE
  v_type_id UUID;
BEGIN
  FOR v_type_id IN
    SELECT id FROM device_types
    WHERE (LOWER(name) LIKE '%desinsect%'
        OR LOWER(name) LIKE '%higien%'
        OR LOWER(name) LIKE '%sanit%')
      AND company_id IS NULL
  LOOP
    INSERT INTO device_type_custom_fields
      (device_type_id, field_name, field_label, field_type, is_required, field_options,
       conditional_on, conditional_value, auto_trigger, display_group, input_hint, display_order)
    VALUES
      (v_type_id, 'area_tratada',         'Área tratada',                  'multiselect', true,
       ARRAY['Interior','Exterior','Perimetro','Baños','Cocina','Bodega','Patio','Otro'],
       NULL, NULL, NULL, 'presencia', NULL, 1),
      (v_type_id, 'producto_1',           'Producto principal',            'text',        true,  NULL,
       NULL, NULL, NULL, 'mantenimiento',
       'Nombre del producto — se confirma en el resumen', 2),
      (v_type_id, 'cantidad_producto_1',  'Cantidad producto 1',           'number',      true,  NULL,
       NULL, NULL, NULL, 'mantenimiento', 'En cc, ml o gr', 3),
      (v_type_id, 'usa_segundo_producto', '¿Usó un segundo producto?',     'boolean',     false, NULL,
       NULL, NULL, NULL, 'mantenimiento', NULL, 4),
      (v_type_id, 'producto_2',           'Segundo producto',              'text',        false, NULL,
       'usa_segundo_producto', 'true', NULL, 'mantenimiento', NULL, 5),
      (v_type_id, 'cantidad_producto_2',  'Cantidad producto 2',           'number',      false, NULL,
       'usa_segundo_producto', 'true', NULL, 'mantenimiento', NULL, 6),
      (v_type_id, 'tiempo_reingreso',     'Tiempo de reingreso',           'select',      true,
       ARRAY['30 min','1 hora','2 horas','4 horas','8 horas','24 horas'],
       NULL, NULL, NULL, 'estado_final', NULL, 7),
      (v_type_id, 'observaciones',        'Observaciones',                 'text',        false, NULL,
       NULL, NULL, NULL, 'estado_final', 'Opcional', 8);

    RAISE NOTICE 'Formulario Desinsectacion/Higienizado insertado (id: %)', v_type_id;
  END LOOP;
END$$;

-- ─────────────────────────────────────────────────────────────
-- 9. Verificacion final
-- ─────────────────────────────────────────────────────────────
SELECT
  dt.name AS tipo_dispositivo,
  COUNT(f.id) AS campos
FROM device_types dt
LEFT JOIN device_type_custom_fields f ON f.device_type_id = dt.id
WHERE dt.company_id IS NULL
GROUP BY dt.name
ORDER BY dt.name;
