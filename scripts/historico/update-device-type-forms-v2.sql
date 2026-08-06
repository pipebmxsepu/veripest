-- =====================================================
-- ACTUALIZACIÓN DE FORMULARIOS DE INSPECCIÓN V2
-- Mejoras basadas en análisis de flujo real del técnico
-- =====================================================
-- IMPORTANTE: Este script REEMPLAZA los campos existentes
-- de los tipos de dispositivos globales (company_id IS NULL)
-- Ejecutar en Supabase SQL Editor

-- =====================================================
-- 1. LIMPIAR CAMPOS EXISTENTES DE TIPOS GLOBALES
-- =====================================================

DELETE FROM device_type_custom_fields 
WHERE device_type_id IN (
  SELECT id FROM device_types WHERE company_id IS NULL
);

-- =====================================================
-- 2. TUBO CEBADERO
-- Cambios: separa actividad de estado, agrega unidad_operativa,
-- renombra cantidad_cebo a cantidad_cebo_gr, agrega 0% en consumo
-- =====================================================

WITH t AS (
  SELECT id FROM device_types 
  WHERE name = 'Tubo Cebadero' AND company_id IS NULL
)
INSERT INTO device_type_custom_fields 
  (device_type_id, field_name, field_label, field_type, field_options, is_required, display_order)
SELECT t.id, f.field_name, f.field_label, f.field_type, f.field_options, f.is_required, f.display_order
FROM t, (VALUES
  ('unidad_presente',   'Unidad Presente',              'boolean', NULL,                                                                        true,  1),
  ('presenta_actividad','Presenta Actividad',            'boolean', NULL,                                                                        true,  2),
  ('porcentaje_consumo','% Consumo de Cebo',             'select',  ARRAY['0%','25%','50%','75%','100%'],                                        false, 3),
  ('estado_conservacion','Estado de Conservación',       'select',  ARRAY['Buena','Deteriorada','Dañada','Extraviada','Bloqueada'],              true,  4),
  ('repone_cebo',       'Repone Cebo',                   'boolean', NULL,                                                                        false, 5),
  ('producto_cebo',     'Producto de Cebo',              'text',    NULL,                                                                        false, 6),
  ('cantidad_cebo_gr',  'Cantidad de Cebo (gr)',         'number',  NULL,                                                                        false, 7),
  ('unidad_operativa',  'Unidad Queda Operativa',        'boolean', NULL,                                                                        true,  8),
  ('observaciones',     'Observaciones',                 'text',    NULL,                                                                        false, 9)
) AS f(field_name, field_label, field_type, field_options, is_required, display_order);

-- =====================================================
-- 3. CAJA CEBADORA (mismo flujo que Tubo Cebadero)
-- =====================================================

WITH t AS (
  SELECT id FROM device_types 
  WHERE name = 'Caja Cebadora' AND company_id IS NULL
)
INSERT INTO device_type_custom_fields 
  (device_type_id, field_name, field_label, field_type, field_options, is_required, display_order)
SELECT t.id, f.field_name, f.field_label, f.field_type, f.field_options, f.is_required, f.display_order
FROM t, (VALUES
  ('unidad_presente',   'Unidad Presente',              'boolean', NULL,                                                                        true,  1),
  ('presenta_actividad','Presenta Actividad',            'boolean', NULL,                                                                        true,  2),
  ('porcentaje_consumo','% Consumo de Cebo',             'select',  ARRAY['0%','25%','50%','75%','100%'],                                        false, 3),
  ('estado_conservacion','Estado de Conservación',       'select',  ARRAY['Buena','Deteriorada','Dañada','Extraviada','Bloqueada'],              true,  4),
  ('repone_cebo',       'Repone Cebo',                   'boolean', NULL,                                                                        false, 5),
  ('producto_cebo',     'Producto de Cebo',              'text',    NULL,                                                                        false, 6),
  ('cantidad_cebo_gr',  'Cantidad de Cebo (gr)',         'number',  NULL,                                                                        false, 7),
  ('unidad_operativa',  'Unidad Queda Operativa',        'boolean', NULL,                                                                        true,  8),
  ('observaciones',     'Observaciones',                 'text',    NULL,                                                                        false, 9)
) AS f(field_name, field_label, field_type, field_options, is_required, display_order);

-- =====================================================
-- 4. CAPTURA VIVA (sin cambios mayores, ya estaba bien)
-- =====================================================

WITH t AS (
  SELECT id FROM device_types 
  WHERE name = 'Captura Viva' AND company_id IS NULL
)
INSERT INTO device_type_custom_fields 
  (device_type_id, field_name, field_label, field_type, field_options, is_required, display_order)
SELECT t.id, f.field_name, f.field_label, f.field_type, f.field_options, f.is_required, f.display_order
FROM t, (VALUES
  ('unidad_presente',   'Unidad Presente',              'boolean', NULL,                                                      true,  1),
  ('estado',            'Estado de la Trampa',           'select',  ARRAY['Sin captura','Con captura','Extraviada','Bloqueada','Dañada'], true, 2),
  ('cantidad_roedores', 'Cantidad de Roedores Capturados','number', NULL,                                                     false, 3),
  ('unidad_operativa',  'Unidad Queda Operativa',        'boolean', NULL,                                                     true,  4),
  ('observaciones',     'Observaciones',                 'text',    NULL,                                                     false, 5)
) AS f(field_name, field_label, field_type, field_options, is_required, display_order);

-- =====================================================
-- 5. CAPTURA VIVA CON LÁMINA ADHESIVA
-- =====================================================

WITH t AS (
  SELECT id FROM device_types 
  WHERE name = 'Captura Viva con Lámina' AND company_id IS NULL
)
INSERT INTO device_type_custom_fields 
  (device_type_id, field_name, field_label, field_type, field_options, is_required, display_order)
SELECT t.id, f.field_name, f.field_label, f.field_type, f.field_options, f.is_required, f.display_order
FROM t, (VALUES
  ('unidad_presente',   'Unidad Presente',              'boolean', NULL,                                                      true,  1),
  ('estado',            'Estado de la Trampa',           'select',  ARRAY['Sin captura','Con captura','Extraviada','Bloqueada','Dañada'], true, 2),
  ('cantidad_roedores', 'Cantidad de Roedores Capturados','number', NULL,                                                     false, 3),
  ('reemplazo_lamina',  'Se Reemplazó Lámina Adhesiva',  'boolean', NULL,                                                     false, 4),
  ('producto_usado',    'Producto Utilizado',            'text',    NULL,                                                     false, 5),
  ('cantidad_producto', 'Cantidad de Producto (u)',      'number',  NULL,                                                     false, 6),
  ('unidad_operativa',  'Unidad Queda Operativa',        'boolean', NULL,                                                     true,  7),
  ('observaciones',     'Observaciones',                 'text',    NULL,                                                     false, 8)
) AS f(field_name, field_label, field_type, field_options, is_required, display_order);

-- =====================================================
-- 6. EQUIPO TUV
-- Cambios principales vs v1:
-- - Separa presencia de estado del equipo
-- - Conteo INDIVIDUAL por especie (número) en lugar de multiselect
--   Esto permite totales en el certificado completo
-- - Renombra uso_laminas → cambio_placa_adhesiva
-- - Agrega cambio_tubo y queda_operativo
-- - Elimina motivo_mal_estado (lo absorbe observaciones)
-- =====================================================

WITH t AS (
  SELECT id FROM device_types 
  WHERE name = 'Equipo TUV' AND company_id IS NULL
)
INSERT INTO device_type_custom_fields 
  (device_type_id, field_name, field_label, field_type, field_options, is_required, display_order)
SELECT t.id, f.field_name, f.field_label, f.field_type, f.field_options, f.is_required, f.display_order
FROM t, (VALUES
  -- Inspección general
  ('equipo_presente',       'Equipo Presente',             'boolean', NULL,                                                                    true,  1),
  ('estado_equipo',         'Estado del Equipo',           'select',  ARRAY['Correcto Funcionamiento','Falla Eléctrica','Dañado','Desconectado'], true, 2),
  ('porcentaje_saturacion', '% Saturación de Lámina',      'number',  NULL,                                                                    false, 3),
  -- Conteo de insectos por especie (números, permiten totalizar en certificado)
  ('moscas',                'Moscas',                      'number',  NULL,                                                                    false, 4),
  ('moscas_metalicas',      'Moscas Metálicas',            'number',  NULL,                                                                    false, 5),
  ('moscas_cadavericas',    'Moscas Cadavéricas',          'number',  NULL,                                                                    false, 6),
  ('drosofilas',            'Drosofilas',                  'number',  NULL,                                                                    false, 7),
  ('avispas',               'Avispas',                     'number',  NULL,                                                                    false, 8),
  ('zancudos_mosquitos',    'Zancudos / Mosquitos',        'number',  NULL,                                                                    false, 9),
  ('polillas',              'Polillas',                    'number',  NULL,                                                                    false, 10),
  ('otros_insectos',        'Otros Insectos',              'number',  NULL,                                                                    false, 11),
  -- Mantenimiento
  ('cambio_placa_adhesiva', 'Cambio Placa Adhesiva',       'boolean', NULL,                                                                    false, 12),
  ('cambio_tubo',           'Cambio de Tubo UV',           'boolean', NULL,                                                                    false, 13),
  ('queda_operativo',       'Equipo Queda Operativo',      'boolean', NULL,                                                                    true,  14),
  ('observaciones',         'Observaciones',               'text',    NULL,                                                                    false, 15)
) AS f(field_name, field_label, field_type, field_options, is_required, display_order);

-- =====================================================
-- 7. EQUIPO DE DESINSECTACIÓN (sin cambios mayores)
-- =====================================================

WITH t AS (
  SELECT id FROM device_types 
  WHERE name = 'Equipo de Desinsectación' AND company_id IS NULL
)
INSERT INTO device_type_custom_fields 
  (device_type_id, field_name, field_label, field_type, field_options, is_required, display_order)
SELECT t.id, f.field_name, f.field_label, f.field_type, f.field_options, f.is_required, f.display_order
FROM t, (VALUES
  ('area_tratada',        'Área Tratada',                  'multiselect', ARRAY['Interior','Exterior','Perimetral','Cocina','Bodegas','Baños','Oficinas'], true,  1),
  ('metodologia',         'Metodología Aplicada',          'select',      ARRAY['Aspersión','Vaporizado','Rociador','Nebulización','Termonebulizador'],    true,  2),
  ('tipo_insecto',        'Tipo de Insecto Objetivo',      'multiselect', ARRAY['Voladores','Rastreros','Arácnidos','Cucarachas','Hormigas','Pulgas'],      false, 3),
  ('avistamiento',        'Se Observó Actividad',          'boolean',     NULL,                                                                            false, 4),
  ('producto_usado',      'Producto Utilizado',            'text',        NULL,                                                                            true,  5),
  ('cantidad_producto',   'Cantidad de Producto',          'number',      NULL,                                                                            true,  6),
  ('tiempo_reingreso',    'Tiempo de Reingreso',           'select',      ARRAY['15 minutos','30 minutos','1 hora','2 horas','4 horas','24 horas'],        true,  7),
  ('observaciones',       'Observaciones',                 'text',        NULL,                                                                            false, 8)
) AS f(field_name, field_label, field_type, field_options, is_required, display_order);

-- =====================================================
-- 8. EQUIPO DE HIGIENIZADO
-- =====================================================

WITH t AS (
  SELECT id FROM device_types 
  WHERE name = 'Equipo de Higienizado' AND company_id IS NULL
)
INSERT INTO device_type_custom_fields 
  (device_type_id, field_name, field_label, field_type, field_options, is_required, display_order)
SELECT t.id, f.field_name, f.field_label, f.field_type, f.field_options, f.is_required, f.display_order
FROM t, (VALUES
  ('area_tratada',      'Área Tratada',                    'multiselect', ARRAY['Baños','Cocina','Interior','Exterior','Bodegas','Oficinas'],              true,  1),
  ('metodologia',       'Metodología Aplicada',            'select',      ARRAY['Aspersión','Vaporizado','Rociador','Nebulización','Termonebulizador'],    true,  2),
  ('tipos_control',     'Agentes Controlados',             'multiselect', ARRAY['Virus','Bacterias','Esporas bacterianas','Moho','Hongos'],                                      true,  3),
  ('senalizacion',      'Se Señalizó el Área',             'boolean',     NULL,                                                                            true,  4),
  ('producto_usado',    'Producto Utilizado',              'text',        NULL,                                                                            true,  5),
  ('cantidad_producto', 'Cantidad de Producto',            'number',      NULL,                                                                            true,  6),
  ('tiempo_reingreso',  'Tiempo de Reingreso',             'select',      ARRAY['15 minutos','30 minutos','1 hora','2 horas','4 horas','24 horas'],        true,  7),
  ('observaciones',     'Observaciones',                   'text',        NULL,                                                                            false, 8)
) AS f(field_name, field_label, field_type, field_options, is_required, display_order);

-- =====================================================
-- 9. EQUIPO DE SANITIZADO (mismo flujo que Higienizado)
-- =====================================================

WITH t AS (
  SELECT id FROM device_types 
  WHERE name = 'Equipo de Sanitizado' AND company_id IS NULL
)
INSERT INTO device_type_custom_fields 
  (device_type_id, field_name, field_label, field_type, field_options, is_required, display_order)
SELECT t.id, f.field_name, f.field_label, f.field_type, f.field_options, f.is_required, f.display_order
FROM t, (VALUES
  ('area_tratada',      'Área Tratada',                    'multiselect', ARRAY['Baños','Cocina','Interior','Exterior','Bodegas','Oficinas'],              true,  1),
  ('metodologia',       'Metodología Aplicada',            'select',      ARRAY['Aspersión','Vaporizado','Rociador','Nebulización','Termonebulizador'],    true,  2),
  ('tipos_control',     'Agentes Controlados',             'multiselect', ARRAY['Virus','Bacterias','Esporas bacterianas','Moho','Hongos'],                                      true,  3),
  ('senalizacion',      'Se Señalizó el Área',             'boolean',     NULL,                                                                            true,  4),
  ('producto_usado',    'Producto Utilizado',              'text',        NULL,                                                                            true,  5),
  ('cantidad_producto', 'Cantidad de Producto',            'number',      NULL,                                                                            true,  6),
  ('tiempo_reingreso',  'Tiempo de Reingreso',             'select',      ARRAY['15 minutos','30 minutos','1 hora','2 horas','4 horas','24 horas'],        true,  7),
  ('observaciones',     'Observaciones',                   'text',        NULL,                                                                            false, 8)
) AS f(field_name, field_label, field_type, field_options, is_required, display_order);

-- =====================================================
-- VERIFICACIÓN FINAL
-- =====================================================
SELECT 
  dt.name AS "Tipo de Dispositivo",
  dt.service_category AS "Categoría",
  COUNT(dtcf.id) AS "N° Campos",
  STRING_AGG(dtcf.field_label, ' | ' ORDER BY dtcf.display_order) AS "Campos"
FROM device_types dt
LEFT JOIN device_type_custom_fields dtcf ON dt.id = dtcf.device_type_id
WHERE dt.company_id IS NULL
GROUP BY dt.id, dt.name, dt.service_category
ORDER BY dt.service_category, dt.name;
