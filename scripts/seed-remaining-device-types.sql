-- ============================================================
-- Formularios para tipos de dispositivo sin campos
-- Captura Viva, Captura Viva con Lamina,
-- Equipo de Desinsectacion, Higienizado, Sanitizado
-- ============================================================

-- ─── CAPTURA VIVA ────────────────────────────────────────────
INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, field_options,
   is_required, display_order, display_group,
   conditional_on, conditional_value, auto_trigger, input_hint)
SELECT
  dt.id,
  f.field_name, f.field_label, f.field_type,
  f.field_options::TEXT[], f.is_required, f.display_order,
  f.display_group, f.conditional_on, f.conditional_value,
  f.auto_trigger, f.input_hint
FROM device_types dt
CROSS JOIN (VALUES
  ('dispositivo_presente',  'Esta presente el dispositivo',  'boolean', NULL,                                                                              true,  1, 'INSPECCION', NULL,                   NULL,    NULL, NULL),
  ('estado_dispositivo',    'Estado del dispositivo',        'select',  ARRAY['Sin Actividad','Con Actividad','Dañado','Extraviado'],                       true,  2, 'INSPECCION', 'dispositivo_presente', 'true', NULL, NULL),
  ('presenta_captura',      'Presenta captura',              'boolean', NULL,                                                                              true,  3, 'INSPECCION', 'dispositivo_presente', 'true', NULL, NULL),
  ('numero_capturas',       'N° de capturas',                'number',  NULL,                                                                              true,  4, 'INSPECCION', 'presenta_captura',     'true', NULL, 'ej: 2'),
  ('especie_capturada',     'Especie capturada(s)',          'select',  ARRAY['Raton','Rata Noruega','Rata Negra','Musarana','Sin Captura(s)','Otra'],      true,  5, 'INSPECCION', 'presenta_captura',     'true', NULL, NULL),
  ('realiza_reposicion',    'Realiza reposicion',            'boolean', NULL,                                                                              true,  6, 'MANTENIMIENTO', 'dispositivo_presente', 'true', NULL, NULL),
  ('dispositivo_operativo', 'Dispositivo queda operativo',   'boolean', NULL,                                                                              true,  7, 'CIERRE',    'dispositivo_presente', 'true', NULL, NULL),
  ('motivo_no_operativo',   'Motivo no operativo',           'select',  ARRAY['Dañado irreparable','Extraviado','Bloqueado','En reparacion'],              true,  8, 'CIERRE',    'dispositivo_operativo','false', NULL, NULL),
  ('observaciones',         'Notas',                         'text',    NULL,                                                                              false, 9, 'CIERRE',    NULL,                   NULL,    NULL, NULL)
) AS f(field_name, field_label, field_type, field_options, is_required, display_order, display_group, conditional_on, conditional_value, auto_trigger, input_hint)
WHERE dt.company_id IS NULL AND LOWER(dt.name) = 'captura viva';

-- ─── CAPTURA VIVA CON LAMINA ─────────────────────────────────
-- Igual que Captura Viva pero agrega campos de lamina adhesiva
INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, field_options,
   is_required, display_order, display_group,
   conditional_on, conditional_value, auto_trigger, input_hint)
SELECT
  dt.id,
  f.field_name, f.field_label, f.field_type,
  f.field_options::TEXT[], f.is_required, f.display_order,
  f.display_group, f.conditional_on, f.conditional_value,
  f.auto_trigger, f.input_hint
FROM device_types dt
CROSS JOIN (VALUES
  ('dispositivo_presente',  'Esta presente el dispositivo',  'boolean', NULL,                                                                              true,  1,  'INSPECCION',    NULL,                   NULL,    NULL, NULL),
  ('estado_dispositivo',    'Estado del dispositivo',        'select',  ARRAY['Sin Actividad','Con Actividad','Dañado','Extraviado'],                       true,  2,  'INSPECCION',    'dispositivo_presente', 'true', NULL, NULL),
  ('presenta_captura',      'Presenta captura',              'boolean', NULL,                                                                              true,  3,  'INSPECCION',    'dispositivo_presente', 'true', NULL, NULL),
  ('numero_capturas',       'N° de capturas',                'number',  NULL,                                                                              true,  4,  'INSPECCION',    'presenta_captura',     'true', NULL, 'ej: 2'),
  ('especie_capturada',     'Especie capturada(s)',          'select',  ARRAY['Raton','Rata Noruega','Rata Negra','Musarana','Insectos','Arácnidos','Sin Captura(s)','Otra'], true, 5, 'INSPECCION', 'presenta_captura', 'true', NULL, NULL),
  ('estado_lamina',         'Estado de la lamina adhesiva',  'select',  ARRAY['Nueva','Usada parcial','Saturada','No tiene'],                              true,  6,  'LAMINA',        'dispositivo_presente', 'true', NULL, NULL),
  ('realiza_reposicion',    'Realiza reposicion de lamina',  'boolean', NULL,                                                                              true,  7,  'MANTENIMIENTO', 'dispositivo_presente', 'true', 'force_true_if:estado_lamina=Saturada', NULL),
  ('dispositivo_operativo', 'Dispositivo queda operativo',   'boolean', NULL,                                                                              true,  8,  'CIERRE',        'dispositivo_presente', 'true', NULL, NULL),
  ('motivo_no_operativo',   'Motivo no operativo',           'select',  ARRAY['Dañado irreparable','Extraviado','Bloqueado','En reparacion'],              true,  9,  'CIERRE',        'dispositivo_operativo','false', NULL, NULL),
  ('observaciones',         'Notas',                         'text',    NULL,                                                                              false, 10, 'CIERRE',        NULL,                   NULL,    NULL, NULL)
) AS f(field_name, field_label, field_type, field_options, is_required, display_order, display_group, conditional_on, conditional_value, auto_trigger, input_hint)
WHERE dt.company_id IS NULL AND LOWER(dt.name) LIKE '%lamina%';

-- ─── EQUIPO DE DESINSECTACION ────────────────────────────────
-- No es un dispositivo instalado, es un servicio aplicado en el momento.
-- El tecnico registra donde aplico, como aplico y que objetivo controlo.
INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, field_options,
   is_required, display_order, display_group,
   conditional_on, conditional_value, auto_trigger, input_hint)
SELECT
  dt.id,
  f.field_name, f.field_label, f.field_type,
  f.field_options::TEXT[], f.is_required, f.display_order,
  f.display_group, f.conditional_on, f.conditional_value,
  f.auto_trigger, f.input_hint
FROM device_types dt
CROSS JOIN (VALUES
  ('aplica_desinsectacion',   'Aplica desinsectacion',          'boolean',     NULL,                                                                                                                                                   true,  1,  'APLICACION', NULL,                      NULL,    NULL, NULL),
  ('area_interior',           'Desinsectacion interior',        'boolean',     NULL,                                                                                                                                                   true,  2,  'APLICACION', 'aplica_desinsectacion',   'true', NULL, NULL),
  ('area_exterior',           'Desinsectacion exterior',        'boolean',     NULL,                                                                                                                                                   true,  3,  'APLICACION', 'aplica_desinsectacion',   'true', NULL, NULL),
  ('metodologia_principal',   'Metodologia principal',          'select',      ARRAY['Aspersion','Nebulizacion','Termonebulizacion','Nube de humo','Aplicacion de gel','Espolvoreo','Inyeccion','Pintura insecticida','Vapor','Espuma','Gases'], true, 4, 'APLICACION', 'aplica_desinsectacion', 'true', NULL, NULL),
  ('metodologia_complementaria','Metodologia complementaria',   'select',      ARRAY['No Aplica','Aspersion','Nebulizacion','Termonebulizacion','Nube de humo','Aplicacion de gel','Espolvoreo','Inyeccion','Pintura insecticida','Vapor','Espuma','Gases'], false, 5, 'APLICACION', 'aplica_desinsectacion', 'true', NULL, NULL),
  ('tipo_tratamiento',        'Tipo de tratamiento',            'select',      ARRAY['Preventivo','Correctivo','Erradicacion'],                                                                                                         true,  6,  'APLICACION', 'aplica_desinsectacion',   'true', NULL, NULL),
  ('tiempo_reingreso',        'Tiempo de reingreso (minutos)',  'select',      ARRAY['0','30','60','120','240','480'],                                                                                                                  true,  7,  'APLICACION', 'aplica_desinsectacion',   'true', NULL, 'Tiempo antes de que el personal pueda regresar'),
  ('insectos_voladores',      'Insectos voladores',             'boolean',     NULL,                                                                                                                                                   false, 8,  'OBJETIVO',   'aplica_desinsectacion',   'true', NULL, NULL),
  ('insectos_rastreros',      'Insectos rastreros',             'boolean',     NULL,                                                                                                                                                   false, 9,  'OBJETIVO',   'aplica_desinsectacion',   'true', NULL, NULL),
  ('aracnidos',               'Aracnidos',                      'boolean',     NULL,                                                                                                                                                   false, 10, 'OBJETIVO',   'aplica_desinsectacion',   'true', NULL, NULL),
  ('avistamiento_transito',   'Avistamiento y/o Transito',      'boolean',     NULL,                                                                                                                                                   false, 11, 'CONDICION',  'aplica_desinsectacion',   'true', NULL, NULL),
  ('reproduccion',            'Reproduccion',                   'boolean',     NULL,                                                                                                                                                   false, 12, 'CONDICION',  'aplica_desinsectacion',   'true', NULL, NULL),
  ('observaciones',           'Notas',                          'text',        NULL,                                                                                                                                                   false, 13, 'CIERRE',     NULL,                      NULL,    NULL, NULL)
) AS f(field_name, field_label, field_type, field_options, is_required, display_order, display_group, conditional_on, conditional_value, auto_trigger, input_hint)
WHERE dt.company_id IS NULL AND LOWER(dt.name) LIKE '%desinsectaci%';

-- ─── EQUIPO DE HIGIENIZADO ───────────────────────────────────
-- Aplicacion con Aspersion Focalizada principalmente.
-- Registra areas, metodologia y resultado.
INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, field_options,
   is_required, display_order, display_group,
   conditional_on, conditional_value, auto_trigger, input_hint)
SELECT
  dt.id,
  f.field_name, f.field_label, f.field_type,
  f.field_options::TEXT[], f.is_required, f.display_order,
  f.display_group, f.conditional_on, f.conditional_value,
  f.auto_trigger, f.input_hint
FROM device_types dt
CROSS JOIN (VALUES
  ('aplica_higienizado',      'Aplica higienizado',             'boolean',  NULL,                                                                                                       true,  1, 'APLICACION', NULL,                    NULL,    NULL, NULL),
  ('area_interior',           'Area interior',                  'boolean',  NULL,                                                                                                       true,  2, 'APLICACION', 'aplica_higienizado',    'true', NULL, NULL),
  ('area_exterior',           'Area exterior',                  'boolean',  NULL,                                                                                                       true,  3, 'APLICACION', 'aplica_higienizado',    'true', NULL, NULL),
  ('metodologia',             'Metodologia',                    'select',   ARRAY['Aspersion Focalizada','Aspersion General','Nebulizacion','Vapor','Espuma','Otro'],                   true,  4, 'APLICACION', 'aplica_higienizado',    'true', NULL, NULL),
  ('areas_tratadas',          'Areas tratadas',                 'multiselect', ARRAY['Cocina','Bodega','Banos','Comedor','Sala de proceso','Camara fria','Ductos','Exterior','Otra'],   false, 5, 'APLICACION', 'aplica_higienizado',    'true', NULL, NULL),
  ('tipo_tratamiento',        'Tipo de tratamiento',            'select',   ARRAY['Preventivo','Correctivo'],                                                                           true,  6, 'APLICACION', 'aplica_higienizado',    'true', NULL, NULL),
  ('observaciones',           'Notas',                          'text',     NULL,                                                                                                       false, 7, 'CIERRE',     NULL,                    NULL,    NULL, NULL)
) AS f(field_name, field_label, field_type, field_options, is_required, display_order, display_group, conditional_on, conditional_value, auto_trigger, input_hint)
WHERE dt.company_id IS NULL AND LOWER(dt.name) LIKE '%higienizad%';

-- ─── EQUIPO DE SANITIZADO ────────────────────────────────────
-- Similar a higienizado pero puede incluir motopulverizacion
-- a grandes volumenes y registra tiempo de reingreso.
INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, field_options,
   is_required, display_order, display_group,
   conditional_on, conditional_value, auto_trigger, input_hint)
SELECT
  dt.id,
  f.field_name, f.field_label, f.field_type,
  f.field_options::TEXT[], f.is_required, f.display_order,
  f.display_group, f.conditional_on, f.conditional_value,
  f.auto_trigger, f.input_hint
FROM device_types dt
CROSS JOIN (VALUES
  ('aplica_sanitizado',       'Aplica sanitizado',              'boolean',  NULL,                                                                                                       true,  1,  'APLICACION', NULL,                    NULL,    NULL, NULL),
  ('area_interior',           'Area interior',                  'boolean',  NULL,                                                                                                       true,  2,  'APLICACION', 'aplica_sanitizado',     'true', NULL, NULL),
  ('area_exterior',           'Area exterior',                  'boolean',  NULL,                                                                                                       true,  3,  'APLICACION', 'aplica_sanitizado',     'true', NULL, NULL),
  ('metodologia',             'Metodologia',                    'select',   ARRAY['Aspersion Focalizada','Aspersion General','Motopulverizacion','Nebulizacion','Vapor','Espuma','Otro'], true, 4, 'APLICACION', 'aplica_sanitizado',    'true', NULL, NULL),
  ('areas_tratadas',          'Areas tratadas',                 'multiselect', ARRAY['Cocina','Bodega','Banos','Comedor','Sala de proceso','Camara fria','Ductos','Exterior','Otra'],   false, 5, 'APLICACION', 'aplica_sanitizado',    'true', NULL, NULL),
  ('tipo_tratamiento',        'Tipo de tratamiento',            'select',   ARRAY['Preventivo','Correctivo'],                                                                           true,  6,  'APLICACION', 'aplica_sanitizado',    'true', NULL, NULL),
  ('tiempo_reingreso',        'Tiempo de reingreso (minutos)',  'select',   ARRAY['0','30','60','120','240','480'],                                                                     true,  7,  'APLICACION', 'aplica_sanitizado',    'true', NULL, 'Tiempo antes de que el personal pueda regresar'),
  ('observaciones',           'Notas',                          'text',     NULL,                                                                                                       false, 8,  'CIERRE',     NULL,                    NULL,    NULL, NULL)
) AS f(field_name, field_label, field_type, field_options, is_required, display_order, display_group, conditional_on, conditional_value, auto_trigger, input_hint)
WHERE dt.company_id IS NULL AND LOWER(dt.name) LIKE '%sanitizad%';

-- ─── VERIFICACION FINAL ──────────────────────────────────────
SELECT dt.name AS tipo_dispositivo, COUNT(f.id) AS campos_configurados
FROM device_types dt
LEFT JOIN device_type_custom_fields f ON f.device_type_id = dt.id
WHERE dt.company_id IS NULL
GROUP BY dt.name
ORDER BY dt.name;
