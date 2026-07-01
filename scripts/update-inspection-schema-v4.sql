-- ============================================================
-- update-inspection-schema-v4.sql
-- Ejecutar en Supabase SQL Editor
-- Consolida v2 y v3. Agrega metadata de condicionalidad a
-- device_type_custom_fields y columnas JSONB a device_inspections.
-- ============================================================

-- ─────────────────────────────────────────────────────────────
-- 1. Extender device_type_custom_fields con metadata
-- ─────────────────────────────────────────────────────────────
ALTER TABLE device_type_custom_fields
  ADD COLUMN IF NOT EXISTS conditional_on    VARCHAR(100),  -- field_name que activa este campo
  ADD COLUMN IF NOT EXISTS conditional_value TEXT,          -- valor que lo activa ('true','100%', etc.)
  ADD COLUMN IF NOT EXISTS auto_trigger      TEXT,          -- e.g. 'force_true_if:porcentaje_consumo=100%'
  ADD COLUMN IF NOT EXISTS display_group     VARCHAR(50),   -- 'presencia'|'estado_fisico'|'cebo'|'conteo'|'mantenimiento'|'estado_final'
  ADD COLUMN IF NOT EXISTS input_hint        TEXT,          -- texto de ayuda bajo el campo
  ADD COLUMN IF NOT EXISTS field_order       INTEGER DEFAULT 0;

-- ─────────────────────────────────────────────────────────────
-- 2. Extender device_inspections con JSONB y contadores
-- ─────────────────────────────────────────────────────────────
ALTER TABLE device_inspections
  ADD COLUMN IF NOT EXISTS form_data         JSONB    DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS units_consumed    INTEGER  DEFAULT 0,
  ADD COLUMN IF NOT EXISTS bait_grams_used   INTEGER  DEFAULT 0,
  ADD COLUMN IF NOT EXISTS photo_urls        TEXT[]   DEFAULT '{}';

-- ─────────────────────────────────────────────────────────────
-- 3. Limpiar formularios anteriores y reemplazar con v4
--    (aplica solo a tipos globales: company_id IS NULL)
-- ─────────────────────────────────────────────────────────────
DELETE FROM device_type_custom_fields
WHERE company_id IS NULL;

-- ─────────────────────────────────────────────────────────────
-- 4. Formulario: TUBO CEBADERO
-- ─────────────────────────────────────────────────────────────
DO $$
DECLARE
  v_type_id UUID;
BEGIN
  SELECT id INTO v_type_id FROM device_types
  WHERE LOWER(name) LIKE '%tubo%' AND company_id IS NULL LIMIT 1;

  IF v_type_id IS NULL THEN RETURN; END IF;

  INSERT INTO device_type_custom_fields
    (device_type_id, company_id, field_name, field_label, field_type, is_required, field_options,
     conditional_on, conditional_value, auto_trigger, display_group, input_hint, field_order)
  VALUES
    -- GRUPO: presencia
    (v_type_id, NULL, 'unidad_presente',      'Unidad presente en terreno',   'boolean', true,  NULL,
     NULL, NULL, NULL, 'presencia', NULL, 1),

    -- GRUPO: estado_fisico
    (v_type_id, NULL, 'estado_conservacion',  'Estado de la unidad',          'select',  true,
     '["Buena","Deteriorada","Dañada","Bloqueada","Extraviada"]',
     'unidad_presente', 'true', NULL, 'estado_fisico', NULL, 2),

    (v_type_id, NULL, 'repone_unidad',        '¿Se repone la unidad física?', 'boolean', false, NULL,
     'estado_conservacion', 'Dañada', NULL, 'estado_fisico',
     'El sistema sumará +1 tubo al resumen de materiales', 3),

    -- GRUPO: cebo
    (v_type_id, NULL, 'presenta_actividad',   '¿Hay actividad de plaga?',     'boolean', true,  NULL,
     'unidad_presente', 'true', NULL, 'cebo', NULL, 4),

    (v_type_id, NULL, 'porcentaje_consumo',   'Consumo del cebo',             'select',  true,
     '["0%","25%","50%","75%","100%"]',
     'unidad_presente', 'true', NULL, 'cebo',
     'Si el consumo es 100% se repondrá cebo obligatoriamente', 5),

    (v_type_id, NULL, 'repone_cebo',          '¿Se repone el cebo?',          'boolean', false, NULL,
     'unidad_presente', 'true',
     'force_true_if:porcentaje_consumo=100%',
     'cebo', NULL, 6),

    (v_type_id, NULL, 'gramos_cebo_1',        'Gramos de cebo usados (g)',    'number',  false, NULL,
     'repone_cebo', 'true', NULL, 'cebo',
     'Primer producto de cebo — el producto se selecciona en el resumen', 7),

    (v_type_id, NULL, 'gramos_cebo_2',        'Segundo producto (g)',         'number',  false, NULL,
     'repone_cebo', 'true', NULL, 'cebo',
     'Solo si usaste dos productos distintos en esta unidad', 8),

    -- GRUPO: estado_final
    (v_type_id, NULL, 'unidad_operativa',     '¿La unidad queda operativa?',  'boolean', true,  NULL,
     'unidad_presente', 'true', NULL, 'estado_final', NULL, 9),

    (v_type_id, NULL, 'motivo_no_operativa',  'Motivo',                       'select',  false,
     '["Dañada irreparable","Extraviada","Bloqueada","Mojada","En reparación"]',
     'unidad_operativa', 'false', NULL, 'estado_final', NULL, 10),

    (v_type_id, NULL, 'observaciones',        'Observaciones',                'text',    false, NULL,
     NULL, NULL, NULL, 'estado_final', 'Opcional — notas adicionales sobre esta unidad', 11);
END$$;

-- ─────────────────────────────────────────────────────────────
-- 5. Formulario: CAJA CEBADORA (misma estructura que Tubo)
-- ─────────────────────────────────────────────────────────────
DO $$
DECLARE
  v_type_id UUID;
BEGIN
  SELECT id INTO v_type_id FROM device_types
  WHERE LOWER(name) LIKE '%caja%' AND LOWER(name) LIKE '%cebad%'
    AND company_id IS NULL LIMIT 1;

  IF v_type_id IS NULL THEN RETURN; END IF;

  INSERT INTO device_type_custom_fields
    (device_type_id, company_id, field_name, field_label, field_type, is_required, field_options,
     conditional_on, conditional_value, auto_trigger, display_group, input_hint, field_order)
  VALUES
    (v_type_id, NULL, 'unidad_presente',      'Unidad presente en terreno',   'boolean', true,  NULL,
     NULL, NULL, NULL, 'presencia', NULL, 1),
    (v_type_id, NULL, 'estado_conservacion',  'Estado de la unidad',          'select',  true,
     '["Buena","Deteriorada","Dañada","Bloqueada","Extraviada"]',
     'unidad_presente', 'true', NULL, 'estado_fisico', NULL, 2),
    (v_type_id, NULL, 'repone_unidad',        '¿Se repone la unidad física?', 'boolean', false, NULL,
     'estado_conservacion', 'Dañada', NULL, 'estado_fisico',
     'El sistema sumará +1 caja al resumen de materiales', 3),
    (v_type_id, NULL, 'presenta_actividad',   '¿Hay actividad de plaga?',     'boolean', true,  NULL,
     'unidad_presente', 'true', NULL, 'cebo', NULL, 4),
    (v_type_id, NULL, 'porcentaje_consumo',   'Consumo del cebo',             'select',  true,
     '["0%","25%","50%","75%","100%"]',
     'unidad_presente', 'true', NULL, 'cebo',
     'Si el consumo es 100% se repondrá cebo obligatoriamente', 5),
    (v_type_id, NULL, 'repone_cebo',          '¿Se repone el cebo?',          'boolean', false, NULL,
     'unidad_presente', 'true',
     'force_true_if:porcentaje_consumo=100%',
     'cebo', NULL, 6),
    (v_type_id, NULL, 'gramos_cebo_1',        'Gramos de cebo usados (g)',    'number',  false, NULL,
     'repone_cebo', 'true', NULL, 'cebo',
     'Primer producto — se asigna en el resumen final', 7),
    (v_type_id, NULL, 'gramos_cebo_2',        'Segundo producto (g)',         'number',  false, NULL,
     'repone_cebo', 'true', NULL, 'cebo',
     'Solo si usaste dos productos distintos', 8),
    (v_type_id, NULL, 'unidad_operativa',     '¿La unidad queda operativa?',  'boolean', true,  NULL,
     'unidad_presente', 'true', NULL, 'estado_final', NULL, 9),
    (v_type_id, NULL, 'motivo_no_operativa',  'Motivo',                       'select',  false,
     '["Dañada irreparable","Extraviada","Bloqueada","Mojada","En reparación"]',
     'unidad_operativa', 'false', NULL, 'estado_final', NULL, 10),
    (v_type_id, NULL, 'observaciones',        'Observaciones',                'text',    false, NULL,
     NULL, NULL, NULL, 'estado_final',
     'Opcional — notas adicionales', 11);
END$$;

-- ─────────────────────────────────────────────────────────────
-- 6. Formulario: EQUIPO TUV
-- ─────────────────────────────────────────────────────────────
DO $$
DECLARE
  v_type_id UUID;
BEGIN
  SELECT id INTO v_type_id FROM device_types
  WHERE LOWER(name) LIKE '%tuv%' AND company_id IS NULL LIMIT 1;

  IF v_type_id IS NULL THEN RETURN; END IF;

  INSERT INTO device_type_custom_fields
    (device_type_id, company_id, field_name, field_label, field_type, is_required, field_options,
     conditional_on, conditional_value, auto_trigger, display_group, input_hint, field_order)
  VALUES
    -- presencia
    (v_type_id, NULL, 'equipo_presente',       'Equipo presente',              'boolean', true,  NULL,
     NULL, NULL, NULL, 'presencia', NULL, 1),

    -- estado
    (v_type_id, NULL, 'estado_equipo',         'Estado del equipo',            'select',  true,
     '["Correcto funcionamiento","Falla eléctrica","Dañado","Desconectado"]',
     'equipo_presente', 'true', NULL, 'estado_fisico', NULL, 2),

    -- foto lamina (campo especial para IA futura)
    (v_type_id, NULL, 'foto_lamina',           'Foto de la lámina',            'photo',   false, NULL,
     'equipo_presente', 'true', NULL, 'conteo',
     'La IA analizará la foto y pre-completará la saturación y conteo', 3),

    -- saturacion
    (v_type_id, NULL, 'porcentaje_saturacion', 'Saturación de la lámina (%)',  'number',  true,  NULL,
     'equipo_presente', 'true', NULL, 'conteo',
     'Número entre 0 y 100', 4),

    -- conteo por especie
    (v_type_id, NULL, 'moscas',                'Moscas',                       'number',  false, NULL,
     'equipo_presente', 'true', NULL, 'conteo', 'Default 0', 5),
    (v_type_id, NULL, 'moscas_metalicas',      'Moscas metálicas',             'number',  false, NULL,
     'equipo_presente', 'true', NULL, 'conteo', 'Default 0', 6),
    (v_type_id, NULL, 'moscas_cadavericas',    'Moscas cadavéricas',           'number',  false, NULL,
     'equipo_presente', 'true', NULL, 'conteo', 'Default 0', 7),
    (v_type_id, NULL, 'drosofilas',            'Drosófilas',                   'number',  false, NULL,
     'equipo_presente', 'true', NULL, 'conteo', 'Default 0', 8),
    (v_type_id, NULL, 'avispas',               'Avispas',                      'number',  false, NULL,
     'equipo_presente', 'true', NULL, 'conteo', 'Default 0', 9),
    (v_type_id, NULL, 'zancudos_mosquitos',    'Zancudos / Mosquitos',         'number',  false, NULL,
     'equipo_presente', 'true', NULL, 'conteo', 'Default 0', 10),
    (v_type_id, NULL, 'polillas',              'Polillas',                     'number',  false, NULL,
     'equipo_presente', 'true', NULL, 'conteo', 'Default 0', 11),
    (v_type_id, NULL, 'otros_insectos',        'Otros insectos',               'number',  false, NULL,
     'equipo_presente', 'true', NULL, 'conteo', 'Default 0', 12),

    -- mantenimiento
    (v_type_id, NULL, 'cambio_placa_adhesiva', '¿Cambio de lámina adhesiva?',  'boolean', false, NULL,
     'equipo_presente', 'true', NULL, 'mantenimiento',
     'El sistema sumará +1 lámina al resumen', 13),
    (v_type_id, NULL, 'cantidad_placas',       'Cantidad de láminas',          'number',  false, NULL,
     'cambio_placa_adhesiva', 'true', NULL, 'mantenimiento', 'Default 1', 14),
    (v_type_id, NULL, 'cambio_tubo',           '¿Cambio de tubo UV?',          'boolean', false, NULL,
     'equipo_presente', 'true', NULL, 'mantenimiento',
     'El sistema sumará +1 tubo UV al resumen', 15),

    -- estado final
    (v_type_id, NULL, 'queda_operativo',       '¿El equipo queda operativo?',  'boolean', true,  NULL,
     'equipo_presente', 'true', NULL, 'estado_final', NULL, 16),
    (v_type_id, NULL, 'motivo_no_operativo',   'Motivo',                       'select',  false,
     '["Mojado","Roto","Falla eléctrica","Sin lámina","Tubo quemado","Desconectado"]',
     'queda_operativo', 'false', NULL, 'estado_final', NULL, 17),
    (v_type_id, NULL, 'observaciones',         'Observaciones',                'text',    false, NULL,
     NULL, NULL, NULL, 'estado_final', 'Opcional', 18);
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
    AND company_id IS NULL LIMIT 1;

  IF v_type_id IS NULL THEN RETURN; END IF;

  INSERT INTO device_type_custom_fields
    (device_type_id, company_id, field_name, field_label, field_type, is_required, field_options,
     conditional_on, conditional_value, auto_trigger, display_group, input_hint, field_order)
  VALUES
    (v_type_id, NULL, 'trampa_presente',      'Trampa presente',              'boolean', true,  NULL,
     NULL, NULL, NULL, 'presencia', NULL, 1),
    (v_type_id, NULL, 'estado_trampa',        'Estado de la trampa',          'select',  true,
     '["Buena","Deteriorada","Dañada"]',
     'trampa_presente', 'true', NULL, 'estado_fisico', NULL, 2),
    (v_type_id, NULL, 'presenta_capturas',    '¿Hay capturas?',               'boolean', true,  NULL,
     'trampa_presente', 'true', NULL, 'cebo', NULL, 3),
    (v_type_id, NULL, 'cantidad_capturas',    'Cantidad de capturas (u)',      'number',  false, NULL,
     'presenta_capturas', 'true', NULL, 'cebo', NULL, 4),
    (v_type_id, NULL, 'tipo_insecto_captura', 'Tipo de insecto capturado',     'text',    false, NULL,
     'presenta_capturas', 'true', NULL, 'cebo',
     'Ej: cucarachas, hormigas, moscas', 5),
    (v_type_id, NULL, 'repone_trampa',        '¿Se repone la trampa?',        'boolean', false, NULL,
     'trampa_presente', 'true', NULL, 'mantenimiento',
     'El sistema sumará +1 trampa al resumen', 6),
    (v_type_id, NULL, 'trampa_operativa',     '¿La trampa queda operativa?',  'boolean', true,  NULL,
     'trampa_presente', 'true', NULL, 'estado_final', NULL, 7),
    (v_type_id, NULL, 'motivo_no_operativa',  'Motivo',                       'select',  false,
     '["Dañada","Extraviada","Bloqueada"]',
     'trampa_operativa', 'false', NULL, 'estado_final', NULL, 8),
    (v_type_id, NULL, 'observaciones',        'Observaciones',                'text',    false, NULL,
     NULL, NULL, NULL, 'estado_final', 'Opcional', 9);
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
    WHERE (LOWER(name) LIKE '%desinsect%' OR LOWER(name) LIKE '%higien%' OR LOWER(name) LIKE '%sanit%')
      AND company_id IS NULL
  LOOP
    INSERT INTO device_type_custom_fields
      (device_type_id, company_id, field_name, field_label, field_type, is_required, field_options,
       conditional_on, conditional_value, auto_trigger, display_group, input_hint, field_order)
    VALUES
      (v_type_id, NULL, 'area_tratada',        'Área tratada',                 'multiselect', true,
       '["Interior","Exterior","Perimetro","Baños","Cocina","Bodega","Patio","Otro"]',
       NULL, NULL, NULL, 'presencia', NULL, 1),
      (v_type_id, NULL, 'producto_1',          'Producto principal',           'text',        true,  NULL,
       NULL, NULL, NULL, 'mantenimiento',
       'Nombre del producto — se confirma en el resumen', 2),
      (v_type_id, NULL, 'cantidad_producto_1', 'Cantidad producto 1',          'number',      true,  NULL,
       NULL, NULL, NULL, 'mantenimiento', 'En cc, ml o gr', 3),
      (v_type_id, NULL, 'usa_segundo_producto','¿Usó un segundo producto?',    'boolean',     false, NULL,
       NULL, NULL, NULL, 'mantenimiento', NULL, 4),
      (v_type_id, NULL, 'producto_2',          'Segundo producto',             'text',        false, NULL,
       'usa_segundo_producto', 'true', NULL, 'mantenimiento', NULL, 5),
      (v_type_id, NULL, 'cantidad_producto_2', 'Cantidad producto 2',          'number',      false, NULL,
       'usa_segundo_producto', 'true', NULL, 'mantenimiento', NULL, 6),
      (v_type_id, NULL, 'tiempo_reingreso',    'Tiempo de reingreso',          'select',      true,
       '["30 min","1 hora","2 horas","4 horas","8 horas","24 horas"]',
       NULL, NULL, NULL, 'estado_final', NULL, 7),
      (v_type_id, NULL, 'observaciones',       'Observaciones',                'text',        false, NULL,
       NULL, NULL, NULL, 'estado_final', 'Opcional', 8);
  END LOOP;
END$$;
