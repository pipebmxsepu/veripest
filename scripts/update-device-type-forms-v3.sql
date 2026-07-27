-- =====================================================
-- FORMULARIOS DE INSPECCIÓN V3
-- Lógica de campos condicionales y flujo real del técnico
-- =====================================================
-- REGLAS DE CONDICIONALIDAD (se aplican en el frontend):
--
-- TUBO / CAJA CEBADORA:
--   porcentaje_consumo  → visible siempre (pero relevante si unidad_presente = true)
--   repone_cebo         → visible siempre
--   [si repone_cebo = true]  → se activan: producto_cebo_1, cantidad_cebo_gr_1
--                              + opción de agregar segundo producto (producto_cebo_2, cantidad_cebo_gr_2)
--   [si estado_conservacion = 'Dañada']  → se activa: repone_unidad (bool)
--   [si unidad_operativa = false] → se activa: motivo_no_operativa (select)
--
-- EQUIPO TUV:
--   conteos de insectos → siempre visibles (default 0)
--   cambio_placa_adhesiva → visible siempre
--   cambio_tubo → visible siempre
--   [si queda_operativo = false] → se activa: motivo_no_operativo (select)
--   foto_lamina → campo especial tipo 'photo' que dispara análisis IA
--
-- MÚLTIPLES PRODUCTOS (Tubo/Caja):
--   Se maneja con campos _1 y _2 para producto y cantidad.
--   El frontend muestra el par _2 solo si el técnico agrega un segundo producto.
--   El total automático se calcula en el step de "Productos Usados".
-- =====================================================

-- 1. LIMPIAR CAMPOS EXISTENTES DE TIPOS GLOBALES
DELETE FROM device_type_custom_fields 
WHERE device_type_id IN (
  SELECT id FROM device_types WHERE company_id IS NULL
);

-- =====================================================
-- 2. TUBO CEBADERO
-- =====================================================
WITH t AS (SELECT id FROM device_types WHERE name = 'Tubo Cebadero' AND company_id IS NULL)
INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, field_options, is_required, display_order)
SELECT t.id, f.field_name, f.field_label, f.field_type, f.field_options::text[], f.is_required, f.display_order
FROM t, (VALUES
  -- Inspección física
  ('unidad_presente',       'Unidad Presente',                'boolean', NULL,                                                                         true,  1),
  ('presenta_actividad',    'Presenta Actividad',             'boolean', NULL,                                                                         true,  2),
  ('porcentaje_consumo',    '% Consumo de Cebo',              'select',  ARRAY['0%','25%','50%','75%','100%'],                                         true,  3),
  ('estado_conservacion',   'Estado de Conservación',         'select',  ARRAY['Buena','Deteriorada','Dañada','Extraviada','Bloqueada'],                true,  4),
  -- Condicional: si estado = 'Dañada' → activar repone_unidad
  ('repone_unidad',         'Reponer Unidad (caja/tubo)',      'boolean', NULL,                                                                         false, 5),
  -- Reposición de cebo
  ('repone_cebo',           'Repone Cebo',                    'boolean', NULL,                                                                         true,  6),
  -- Condicional: si repone_cebo = true → activar los siguientes 4 campos
  -- Producto 1
  ('producto_cebo_1',       'Producto de Cebo',               'text',    NULL,                                                                         false, 7),
  ('cantidad_cebo_gr_1',    'Cantidad (gr)',                   'number',  NULL,                                                                         false, 8),
  -- Producto 2 (opcional, el técnico lo activa si usa 2 productos)
  ('producto_cebo_2',       'Segundo Producto (opcional)',     'text',    NULL,                                                                         false, 9),
  ('cantidad_cebo_gr_2',    'Cantidad 2do Producto (gr)',      'number',  NULL,                                                                         false, 10),
  -- Estado final
  ('unidad_operativa',      'Unidad Queda Operativa',          'boolean', NULL,                                                                         true,  11),
  -- Condicional: si unidad_operativa = false → activar motivo
  ('motivo_no_operativa',   'Motivo No Operativa',             'select',  ARRAY['Dañada irreparable','Extraviada','Bloqueada sin acceso','Mojada','En reparación'], false, 12),
  ('observaciones',         'Observaciones',                   'text',    NULL,                                                                         false, 13)
) AS f(field_name, field_label, field_type, field_options, is_required, display_order);

-- =====================================================
-- 3. CAJA CEBADORA (mismo flujo que Tubo Cebadero)
-- =====================================================
WITH t AS (SELECT id FROM device_types WHERE name = 'Caja Cebadora' AND company_id IS NULL)
INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, field_options, is_required, display_order)
SELECT t.id, f.field_name, f.field_label, f.field_type, f.field_options::text[], f.is_required, f.display_order
FROM t, (VALUES
  ('unidad_presente',       'Unidad Presente',                'boolean', NULL,                                                                         true,  1),
  ('presenta_actividad',    'Presenta Actividad',             'boolean', NULL,                                                                         true,  2),
  ('porcentaje_consumo',    '% Consumo de Cebo',              'select',  ARRAY['0%','25%','50%','75%','100%'],                                         true,  3),
  ('estado_conservacion',   'Estado de Conservación',         'select',  ARRAY['Buena','Deteriorada','Dañada','Extraviada','Bloqueada'],                true,  4),
  ('repone_unidad',         'Reponer Unidad (caja/tubo)',      'boolean', NULL,                                                                         false, 5),
  ('repone_cebo',           'Repone Cebo',                    'boolean', NULL,                                                                         true,  6),
  ('producto_cebo_1',       'Producto de Cebo',               'text',    NULL,                                                                         false, 7),
  ('cantidad_cebo_gr_1',    'Cantidad (gr)',                   'number',  NULL,                                                                         false, 8),
  ('producto_cebo_2',       'Segundo Producto (opcional)',     'text',    NULL,                                                                         false, 9),
  ('cantidad_cebo_gr_2',    'Cantidad 2do Producto (gr)',      'number',  NULL,                                                                         false, 10),
  ('unidad_operativa',      'Unidad Queda Operativa',          'boolean', NULL,                                                                         true,  11),
  ('motivo_no_operativa',   'Motivo No Operativa',             'select',  ARRAY['Dañada irreparable','Extraviada','Bloqueada sin acceso','Mojada','En reparación'], false, 12),
  ('observaciones',         'Observaciones',                   'text',    NULL,                                                                         false, 13)
) AS f(field_name, field_label, field_type, field_options, is_required, display_order);

-- =====================================================
-- 4. CAPTURA VIVA
-- =====================================================
WITH t AS (SELECT id FROM device_types WHERE name = 'Captura Viva' AND company_id IS NULL)
INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, field_options, is_required, display_order)
SELECT t.id, f.field_name, f.field_label, f.field_type, f.field_options::text[], f.is_required, f.display_order
FROM t, (VALUES
  ('unidad_presente',    'Unidad Presente',              'boolean', NULL,                                                           true,  1),
  ('estado',             'Estado de la Trampa',          'select',  ARRAY['Sin captura','Con captura','Dañada','Extraviada','Bloqueada'], true, 2),
  ('cantidad_roedores',  'Roedores Capturados (u)',      'number',  NULL,                                                           false, 3),
  ('unidad_operativa',   'Unidad Queda Operativa',       'boolean', NULL,                                                           true,  4),
  ('motivo_no_operativa','Motivo No Operativa',          'select',  ARRAY['Dañada','Extraviada','Bloqueada','Mojada'],              false, 5),
  ('observaciones',      'Observaciones',                'text',    NULL,                                                           false, 6)
) AS f(field_name, field_label, field_type, field_options, is_required, display_order);

-- =====================================================
-- 5. CAPTURA VIVA CON LÁMINA ADHESIVA
-- =====================================================
WITH t AS (SELECT id FROM device_types WHERE name = 'Captura Viva con Lámina' AND company_id IS NULL)
INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, field_options, is_required, display_order)
SELECT t.id, f.field_name, f.field_label, f.field_type, f.field_options::text[], f.is_required, f.display_order
FROM t, (VALUES
  ('unidad_presente',    'Unidad Presente',              'boolean', NULL,                                                           true,  1),
  ('estado',             'Estado de la Trampa',          'select',  ARRAY['Sin captura','Con captura','Dañada','Extraviada','Bloqueada'], true, 2),
  ('cantidad_roedores',  'Roedores Capturados (u)',      'number',  NULL,                                                           false, 3),
  -- Condicional: si estado != 'Sin captura' → reemplazo de lámina sugerido
  ('reemplazo_lamina',   'Se Reemplazó Lámina Adhesiva', 'boolean', NULL,                                                           false, 4),
  -- Condicional: si reemplazo_lamina = true → productos
  ('producto_cebo_1',    'Producto Utilizado',           'text',    NULL,                                                           false, 5),
  ('cantidad_cebo_gr_1', 'Cantidad (u)',                 'number',  NULL,                                                           false, 6),
  ('unidad_operativa',   'Unidad Queda Operativa',       'boolean', NULL,                                                           true,  7),
  ('motivo_no_operativa','Motivo No Operativa',          'select',  ARRAY['Dañada','Extraviada','Bloqueada','Mojada'],              false, 8),
  ('observaciones',      'Observaciones',                'text',    NULL,                                                           false, 9)
) AS f(field_name, field_label, field_type, field_options, is_required, display_order);

-- =====================================================
-- 6. EQUIPO TUV
-- Lógica: conteo individual de insectos por especie (number, default 0)
-- Campo especial foto_lamina → análisis IA (% saturación + conteo)
-- Si queda_operativo = false → se activa motivo_no_operativo
-- =====================================================
WITH t AS (SELECT id FROM device_types WHERE name = 'Equipo TUV' AND company_id IS NULL)
INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, field_options, is_required, display_order)
SELECT t.id, f.field_name, f.field_label, f.field_type, f.field_options::text[], f.is_required, f.display_order
FROM t, (VALUES
  -- Inspección general
  ('equipo_presente',       'Equipo Presente',                'boolean', NULL,                                                                              true,  1),
  ('estado_equipo',         'Estado del Equipo',              'select',  ARRAY['Correcto Funcionamiento','Falla Eléctrica','Dañado','Desconectado'],         true,  2),
  -- Foto → análisis IA prellenará saturación y conteos (campo especial)
  ('foto_lamina',           'Foto de Lámina Adhesiva',        'photo',   NULL,                                                                              false, 3),
  ('porcentaje_saturacion', '% Saturación de Lámina',         'number',  NULL,                                                                              false, 4),
  -- Conteo por especie (números, default 0, permiten totalizar en certificado)
  ('moscas',                'Moscas',                         'number',  NULL,                                                                              false, 5),
  ('moscas_metalicas',      'Moscas Metálicas',               'number',  NULL,                                                                              false, 6),
  ('moscas_cadavericas',    'Moscas Cadavéricas',             'number',  NULL,                                                                              false, 7),
  ('drosofilas',            'Drosofilas',                     'number',  NULL,                                                                              false, 8),
  ('avispas',               'Avispas',                        'number',  NULL,                                                                              false, 9),
  ('zancudos_mosquitos',    'Zancudos / Mosquitos',           'number',  NULL,                                                                              false, 10),
  ('polillas',              'Polillas',                       'number',  NULL,                                                                              false, 11),
  ('otros_insectos',        'Otros Insectos',                 'number',  NULL,                                                                              false, 12),
  -- Mantenimiento
  ('cambio_placa_adhesiva', 'Cambio Placa Adhesiva',          'boolean', NULL,                                                                              false, 13),
  -- Condicional: si cambio_placa = true → producto_placa + cantidad
  ('producto_placa',        'Producto / Placa Adhesiva',      'text',    NULL,                                                                              false, 14),
  ('cantidad_placas',       'Cantidad de Placas (u)',         'number',  NULL,                                                                              false, 15),
  ('cambio_tubo',           'Cambio de Tubo UV',              'boolean', NULL,                                                                              false, 16),
  -- Estado final
  ('queda_operativo',       'Equipo Queda Operativo',         'boolean', NULL,                                                                              true,  17),
  -- Condicional: si queda_operativo = false → motivo
  ('motivo_no_operativo',   'Motivo No Operativo',            'select',  ARRAY['Mojado','Roto / Dañado físicamente','Falla eléctrica','Sin placa adhesiva','Tubo UV quemado','Desconectado sin acceso'], false, 18),
  ('observaciones',         'Observaciones',                  'text',    NULL,                                                                              false, 19)
) AS f(field_name, field_label, field_type, field_options, is_required, display_order);

-- =====================================================
-- 7. EQUIPO DE DESINSECTACIÓN
-- =====================================================
WITH t AS (SELECT id FROM device_types WHERE name = 'Equipo de Desinsectación' AND company_id IS NULL)
INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, field_options, is_required, display_order)
SELECT t.id, f.field_name, f.field_label, f.field_type, f.field_options::text[], f.is_required, f.display_order
FROM t, (VALUES
  ('area_tratada',      'Área Tratada',                   'multiselect', ARRAY['Interior','Exterior','Perimetral','Cocina','Bodegas','Baños','Oficinas'],   true,  1),
  ('metodologia',       'Metodología Aplicada',           'select',      ARRAY['Aspersión','Vaporizado','Rociador','Nebulización','Termonebulizador'],       true,  2),
  ('avistamiento',      'Se Observó Actividad de Insectos','boolean',    NULL,                                                                              false, 3),
  ('tipo_insecto',      'Tipo de Insecto Objetivo',       'multiselect', ARRAY['Voladores','Rastreros','Arácnidos','Cucarachas','Hormigas','Pulgas'],        false, 4),
  -- Productos: mismo patrón de doble producto que cebadero
  ('producto_1',        'Producto Utilizado',             'text',        NULL,                                                                              true,  5),
  ('cantidad_1',        'Cantidad',                       'number',      NULL,                                                                              true,  6),
  ('producto_2',        'Segundo Producto (opcional)',    'text',        NULL,                                                                              false, 7),
  ('cantidad_2',        'Cantidad 2do Producto',          'number',      NULL,                                                                              false, 8),
  ('tiempo_reingreso',  'Tiempo de Reingreso',            'select',      ARRAY['15 min','30 min','1 hora','2 horas','4 horas','24 horas'],                  true,  9),
  ('observaciones',     'Observaciones',                  'text',        NULL,                                                                              false, 10)
) AS f(field_name, field_label, field_type, field_options, is_required, display_order);

-- =====================================================
-- 8. EQUIPO DE HIGIENIZADO
-- =====================================================
WITH t AS (SELECT id FROM device_types WHERE name = 'Equipo de Higienizado' AND company_id IS NULL)
INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, field_options, is_required, display_order)
SELECT t.id, f.field_name, f.field_label, f.field_type, f.field_options::text[], f.is_required, f.display_order
FROM t, (VALUES
  ('area_tratada',      'Área Tratada',                   'multiselect', ARRAY['Baños','Cocina','Interior','Exterior','Bodegas','Oficinas'],                true,  1),
  ('metodologia',       'Metodología Aplicada',           'select',      ARRAY['Aspersión','Vaporizado','Rociador','Nebulización','Termonebulizador'],       true,  2),
  ('tipos_control',     'Agentes Controlados',            'multiselect', ARRAY['Virus','Bacterias','Esporas bacterianas','Moho','Hongos'],                                        true,  3),
  ('senalizacion',      'Se Señalizó el Área',            'boolean',     NULL,                                                                              true,  4),
  ('producto_1',        'Producto Utilizado',             'text',        NULL,                                                                              true,  5),
  ('cantidad_1',        'Cantidad',                       'number',      NULL,                                                                              true,  6),
  ('producto_2',        'Segundo Producto (opcional)',    'text',        NULL,                                                                              false, 7),
  ('cantidad_2',        'Cantidad 2do Producto',          'number',      NULL,                                                                              false, 8),
  ('tiempo_reingreso',  'Tiempo de Reingreso',            'select',      ARRAY['15 min','30 min','1 hora','2 horas','4 horas','24 horas'],                  true,  9),
  ('observaciones',     'Observaciones',                  'text',        NULL,                                                                              false, 10)
) AS f(field_name, field_label, field_type, field_options, is_required, display_order);

-- =====================================================
-- 9. EQUIPO DE SANITIZADO
-- =====================================================
WITH t AS (SELECT id FROM device_types WHERE name = 'Equipo de Sanitizado' AND company_id IS NULL)
INSERT INTO device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, field_options, is_required, display_order)
SELECT t.id, f.field_name, f.field_label, f.field_type, f.field_options::text[], f.is_required, f.display_order
FROM t, (VALUES
  ('area_tratada',      'Área Tratada',                   'multiselect', ARRAY['Baños','Cocina','Interior','Exterior','Bodegas','Oficinas'],                true,  1),
  ('metodologia',       'Metodología Aplicada',           'select',      ARRAY['Aspersión','Vaporizado','Rociador','Nebulización','Termonebulizador'],       true,  2),
  ('tipos_control',     'Agentes Controlados',            'multiselect', ARRAY['Virus','Bacterias','Esporas bacterianas','Moho','Hongos'],                                        true,  3),
  ('senalizacion',      'Se Señalizó el Área',            'boolean',     NULL,                                                                              true,  4),
  ('producto_1',        'Producto Utilizado',             'text',        NULL,                                                                              true,  5),
  ('cantidad_1',        'Cantidad',                       'number',      NULL,                                                                              true,  6),
  ('producto_2',        'Segundo Producto (opcional)',    'text',        NULL,                                                                              false, 7),
  ('cantidad_2',        'Cantidad 2do Producto',          'number',      NULL,                                                                              false, 8),
  ('tiempo_reingreso',  'Tiempo de Reingreso',            'select',      ARRAY['15 min','30 min','1 hora','2 horas','4 horas','24 horas'],                  true,  9),
  ('observaciones',     'Observaciones',                  'text',        NULL,                                                                              false, 10)
) AS f(field_name, field_label, field_type, field_options, is_required, display_order);

-- =====================================================
-- VERIFICACIÓN FINAL
-- =====================================================
SELECT 
  dt.name AS "Tipo de Dispositivo",
  dt.service_category AS "Categoría",
  COUNT(dtcf.id) AS "N° Campos",
  STRING_AGG(dtcf.field_label, ' → ' ORDER BY dtcf.display_order) AS "Flujo de Campos"
FROM device_types dt
LEFT JOIN device_type_custom_fields dtcf ON dt.id = dtcf.device_type_id
WHERE dt.company_id IS NULL
GROUP BY dt.id, dt.name, dt.service_category
ORDER BY dt.service_category, dt.name;
