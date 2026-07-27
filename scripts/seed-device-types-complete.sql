-- Script para crear todos los tipos de dispositivos con sus campos personalizados
-- Basado en la especificación completa del sistema de inspección

-- Eliminar tipos de dispositivos globales existentes para evitar conflictos
DELETE FROM device_type_custom_fields 
WHERE device_type_id IN (SELECT id FROM device_types WHERE company_id IS NULL);

DELETE FROM device_types WHERE company_id IS NULL;

-- ============================================
-- 1. DESRATIZACIÓN
-- ============================================

-- 1.1 Tubo Cebadero
INSERT INTO device_types (company_id, name, service_category, description, icon_name, requires_bait, is_active)
VALUES (
  NULL, -- NULL = tipo global disponible para todas las empresas
  'Tubo Cebadero',
  'desratizacion',
  'Tubo cebadero para control de roedores con cebo rodenticida',
  'package',
  true,
  true
);

-- Campos personalizados para Tubo Cebadero
WITH tubo_type AS (
  SELECT id FROM device_types WHERE name = 'Tubo Cebadero' AND service_category = 'desratizacion' AND company_id IS NULL
)
INSERT INTO device_type_custom_fields (device_type_id, field_name, field_label, field_type, field_options, is_required, display_order)
SELECT 
  tubo_type.id,
  field_name,
  field_label,
  field_type,
  field_options,
  is_required,
  display_order
FROM tubo_type, (VALUES
  ('comportamiento', 'Comportamiento', 'select', ARRAY['Consumo', 'Humedad', 'Temperatura', 'Extraviada', 'Destruida', 'Bloqueada'], true, 1),
  ('porcentaje_consumo', 'Porcentaje de Consumo', 'select', ARRAY['30%', '50%', '80%', '100%'], false, 2),
  ('repone_unidad', 'Repone Unidad', 'boolean', NULL, false, 3),
  ('repone_cebo', 'Repone Cebo', 'boolean', NULL, false, 4),
  ('producto_cebo', 'Producto de Cebo (si repone)', 'text', NULL, false, 5),
  ('cantidad_cebo', 'Cantidad de Cebo', 'number', NULL, false, 6),
  ('observaciones', 'Observaciones', 'text', NULL, false, 7)
) AS fields(field_name, field_label, field_type, field_options, is_required, display_order);

-- 1.2 Caja Cebadora
INSERT INTO device_types (company_id, name, service_category, description, icon_name, requires_bait, is_active)
VALUES (
  NULL,
  'Caja Cebadora',
  'desratizacion',
  'Caja cebadora para control de roedores con cebo rodenticida',
  'box',
  true,
  true
);

-- Campos personalizados para Caja Cebadora (mismo flujo que Tubo)
WITH caja_type AS (
  SELECT id FROM device_types WHERE name = 'Caja Cebadora' AND service_category = 'desratizacion' AND company_id IS NULL
)
INSERT INTO device_type_custom_fields (device_type_id, field_name, field_label, field_type, field_options, is_required, display_order)
SELECT 
  caja_type.id,
  field_name,
  field_label,
  field_type,
  field_options,
  is_required,
  display_order
FROM caja_type, (VALUES
  ('comportamiento', 'Comportamiento', 'select', ARRAY['Consumo', 'Humedad', 'Temperatura', 'Extraviada', 'Destruida', 'Bloqueada'], true, 1),
  ('porcentaje_consumo', 'Porcentaje de Consumo', 'select', ARRAY['30%', '50%', '80%', '100%'], false, 2),
  ('repone_unidad', 'Repone Unidad', 'boolean', NULL, false, 3),
  ('repone_cebo', 'Repone Cebo', 'boolean', NULL, false, 4),
  ('producto_cebo', 'Producto de Cebo (si repone)', 'text', NULL, false, 5),
  ('cantidad_cebo', 'Cantidad de Cebo', 'number', NULL, false, 6),
  ('observaciones', 'Observaciones', 'text', NULL, false, 7)
) AS fields(field_name, field_label, field_type, field_options, is_required, display_order);

-- 1.3 Captura Viva
INSERT INTO device_types (company_id, name, service_category, description, icon_name, requires_inspection_only, is_active)
VALUES (
  NULL,
  'Captura Viva',
  'desratizacion',
  'Trampa de captura viva para roedores',
  'mouse-pointer-click',
  true,
  true
);

-- Campos personalizados para Captura Viva
WITH captura_type AS (
  SELECT id FROM device_types WHERE name = 'Captura Viva' AND service_category = 'desratizacion' AND company_id IS NULL
)
INSERT INTO device_type_custom_fields (device_type_id, field_name, field_label, field_type, field_options, is_required, display_order)
SELECT 
  captura_type.id,
  field_name,
  field_label,
  field_type,
  field_options,
  is_required,
  display_order
FROM captura_type, (VALUES
  ('estado', 'Estado de la Unidad', 'select', ARRAY['Sin captura', 'Captura', 'Extraviada', 'Bloqueada'], true, 1),
  ('cantidad_roedores', 'Cantidad de Roedores', 'number', NULL, false, 2),
  ('unidad_operativa', 'Unidad Quedó Operativa', 'boolean', NULL, true, 3),
  ('observaciones', 'Observaciones', 'text', NULL, false, 4)
) AS fields(field_name, field_label, field_type, field_options, is_required, display_order);

-- 1.4 Captura Viva con Lámina Pegajosa
INSERT INTO device_types (company_id, name, service_category, description, icon_name, requires_product_application, is_active)
VALUES (
  NULL,
  'Captura Viva con Lámina',
  'desratizacion',
  'Trampa de captura viva con lámina adhesiva para roedores',
  'sticky-note',
  true,
  true
);

-- Campos personalizados para Captura Viva con Lámina
WITH captura_lamina_type AS (
  SELECT id FROM device_types WHERE name = 'Captura Viva con Lámina' AND service_category = 'desratizacion' AND company_id IS NULL
)
INSERT INTO device_type_custom_fields (device_type_id, field_name, field_label, field_type, field_options, is_required, display_order)
SELECT 
  captura_lamina_type.id,
  field_name,
  field_label,
  field_type,
  field_options,
  is_required,
  display_order
FROM captura_lamina_type, (VALUES
  ('estado', 'Estado de la Unidad', 'select', ARRAY['Sin captura', 'Captura', 'Extraviada', 'Bloqueada'], true, 1),
  ('estado_lamina', 'Estado de la Lámina', 'select', ARRAY['Buena', 'Con polvo', 'Con suciedad', 'Con insectos', 'Mojada', 'Saturada'], true, 2),
  ('reemplazo_lamina', 'Reemplazó Lámina Adhesiva', 'boolean', NULL, false, 3),
  ('producto_usado', 'Producto Utilizado', 'text', NULL, false, 4),
  ('cantidad_producto', 'Cantidad de Productos', 'number', NULL, false, 5),
  ('cantidad_roedores', 'Cantidad de Roedores', 'number', NULL, false, 6),
  ('unidad_operativa', 'Unidad Quedó Operativa', 'boolean', NULL, true, 7),
  ('observaciones', 'Observaciones', 'text', NULL, false, 8)
) AS fields(field_name, field_label, field_type, field_options, is_required, display_order);

-- ============================================
-- 2. DESINSECTACIÓN
-- ============================================

-- 2.1 Equipo TUV
INSERT INTO device_types (company_id, name, service_category, description, icon_name, requires_inspection_only, is_active)
VALUES (
  NULL,
  'Equipo TUV',
  'desinsectacion',
  'Equipo de luz ultravioleta para control de insectos voladores',
  'lightbulb',
  true,
  true
);

-- Campos personalizados para Equipo TUV
WITH tuv_type AS (
  SELECT id FROM device_types WHERE name = 'Equipo TUV' AND service_category = 'desinsectacion' AND company_id IS NULL
)
INSERT INTO device_type_custom_fields (device_type_id, field_name, field_label, field_type, field_options, is_required, display_order)
SELECT 
  tuv_type.id,
  field_name,
  field_label,
  field_type,
  field_options,
  is_required,
  display_order
FROM tuv_type, (VALUES
  ('estado', 'Estado del Equipo', 'select', ARRAY['Saturada', 'Bien', 'Extraviada', 'Bloqueada', 'Mal estado'], true, 1),
  ('porcentaje_saturacion', 'Porcentaje de Saturación', 'select', ARRAY['30%', '50%', '80%', '100%'], false, 2),
  ('tipo_insectos', 'Tipo de Insectos que Saturaron', 'multiselect', ARRAY['Moscas', 'Drosófilas', 'Avispas', 'Polillas', 'Zancudos', 'Mosca metálica', 'Moscas cadavéricas'], false, 3),
  ('uso_laminas', 'Usó Láminas Pegajosas', 'boolean', NULL, false, 4),
  ('producto_usado', 'Producto Utilizado', 'text', NULL, false, 5),
  ('cantidad_producto', 'Cantidad de Productos', 'number', NULL, false, 6),
  ('motivo_mal_estado', 'Motivo de Mal Estado', 'select', ARRAY['Tubo UV quemado', 'Cable cortado', 'Con fallas', 'Enchufe en mal estado', 'Desconectado', 'Intervenido'], false, 7),
  ('observaciones', 'Observaciones', 'text', NULL, false, 8)
) AS fields(field_name, field_label, field_type, field_options, is_required, display_order);

-- 2.2 Equipo de Desinsectación
INSERT INTO device_types (company_id, name, service_category, description, icon_name, requires_product_application, is_active)
VALUES (
  NULL,
  'Equipo de Desinsectación',
  'desinsectacion',
  'Equipo para aplicación de tratamientos de desinsectación',
  'spray-can',
  true,
  true
);

-- Campos personalizados para Equipo de Desinsectación
WITH desinsectacion_type AS (
  SELECT id FROM device_types WHERE name = 'Equipo de Desinsectación' AND service_category = 'desinsectacion' AND company_id IS NULL
)
INSERT INTO device_type_custom_fields (device_type_id, field_name, field_label, field_type, field_options, is_required, display_order)
SELECT 
  desinsectacion_type.id,
  field_name,
  field_label,
  field_type,
  field_options,
  is_required,
  display_order
FROM desinsectacion_type, (VALUES
  ('tratamiento_interior', 'Tratamiento Interior', 'boolean', NULL, false, 1),
  ('tratamiento_exterior', 'Tratamiento Exterior', 'boolean', NULL, false, 2),
  ('metodologia', 'Metodología', 'select', ARRAY['Aspersión', 'Vaporizado', 'Rociador', 'Nebulización', 'Termonebulizador'], true, 3),
  ('tiempo_reingreso', 'Tiempo de Reingreso Recomendado', 'select', ARRAY['5 minutos', '15 minutos', '20 minutos', '30 minutos', '50 minutos', '1 hora', '1:30 horas', '2 horas', '4 horas', '24 horas'], true, 4),
  ('tipo_tratamiento', 'Tipo de Tratamiento', 'select', ARRAY['Preventivo', 'Correctivo', 'Otro'], true, 5),
  ('tipo_insecto', 'Tipo de Insecto Observado', 'multiselect', ARRAY['Voladores', 'Rastreros', 'Arácnidos'], false, 6),
  ('avistamiento_transito', 'Avistamiento o Tránsito', 'boolean', NULL, false, 7),
  ('producto_usado', 'Producto Utilizado', 'text', NULL, true, 8),
  ('cantidad_producto', 'Cantidad de Producto', 'number', NULL, true, 9),
  ('notas', 'Notas', 'text', NULL, false, 10)
) AS fields(field_name, field_label, field_type, field_options, is_required, display_order);

-- ============================================
-- 3. HIGIENIZADO
-- ============================================

INSERT INTO device_types (company_id, name, service_category, description, icon_name, requires_product_application, is_active)
VALUES (
  NULL,
  'Equipo de Higienizado',
  'higienizado',
  'Equipo para servicios de higienización',
  'droplet',
  true,
  true
);

-- Campos personalizados para Equipo de Higienizado
WITH higienizado_type AS (
  SELECT id FROM device_types WHERE name = 'Equipo de Higienizado' AND service_category = 'higienizado' AND company_id IS NULL
)
INSERT INTO device_type_custom_fields (device_type_id, field_name, field_label, field_type, field_options, is_required, display_order)
SELECT 
  higienizado_type.id,
  field_name,
  field_label,
  field_type,
  field_options,
  is_required,
  display_order
FROM higienizado_type, (VALUES
  ('metodologia', 'Metodología', 'select', ARRAY['Aspersión', 'Vaporizado', 'Rociador', 'Nebulización', 'Termonebulizador'], true, 1),
  ('tiempo_reingreso', 'Tiempo de Reingreso Recomendado', 'select', ARRAY['5 minutos', '15 minutos', '20 minutos', '30 minutos', '50 minutos', '1 hora', '1:30 horas', '2 horas', '4 horas', '24 horas'], true, 2),
  ('senalizacion', 'Señalización del Servicio', 'boolean', NULL, true, 3),
  ('tipos_control', 'Tipos de Control Realizados', 'multiselect', ARRAY['Virus', 'Bacterias', 'Esporas bacterianas', 'Moho', 'Hongos'], true, 4),
  ('producto_usado', 'Producto Utilizado', 'text', NULL, true, 5),
  ('cantidad_producto', 'Cantidad de Producto', 'number', NULL, true, 6),
  ('notas', 'Notas', 'text', NULL, false, 7)
) AS fields(field_name, field_label, field_type, field_options, is_required, display_order);

-- ============================================
-- 4. SANITIZADO
-- ============================================

INSERT INTO device_types (company_id, name, service_category, description, icon_name, requires_product_application, is_active)
VALUES (
  NULL,
  'Equipo de Sanitizado',
  'sanitizacion',
  'Equipo para servicios de sanitización',
  'shield-check',
  true,
  true
);

-- Campos personalizados para Equipo de Sanitizado (mismo flujo que Higienizado)
WITH sanitizado_type AS (
  SELECT id FROM device_types WHERE name = 'Equipo de Sanitizado' AND service_category = 'sanitizacion' AND company_id IS NULL
)
INSERT INTO device_type_custom_fields (device_type_id, field_name, field_label, field_type, field_options, is_required, display_order)
SELECT 
  sanitizado_type.id,
  field_name,
  field_label,
  field_type,
  field_options,
  is_required,
  display_order
FROM sanitizado_type, (VALUES
  ('metodologia', 'Metodología', 'select', ARRAY['Aspersión', 'Vaporizado', 'Rociador', 'Nebulización', 'Termonebulizador'], true, 1),
  ('tiempo_reingreso', 'Tiempo de Reingreso Recomendado', 'select', ARRAY['5 minutos', '15 minutos', '20 minutos', '30 minutos', '50 minutos', '1 hora', '1:30 horas', '2 horas', '4 horas', '24 horas'], true, 2),
  ('senalizacion', 'Señalización del Servicio', 'boolean', NULL, true, 3),
  ('tipos_control', 'Tipos de Control Realizados', 'multiselect', ARRAY['Virus', 'Bacterias', 'Esporas bacterianas', 'Moho', 'Hongos'], true, 4),
  ('producto_usado', 'Producto Utilizado', 'text', NULL, true, 5),
  ('cantidad_producto', 'Cantidad de Producto', 'number', NULL, true, 6),
  ('notas', 'Notas', 'text', NULL, false, 7)
) AS fields(field_name, field_label, field_type, field_options, is_required, display_order);

-- ============================================
-- VERIFICACIÓN DE RESULTADOS
-- ============================================

SELECT 
  dt.name AS "Tipo de Dispositivo",
  dt.service_category AS "Categoría",
  COUNT(dtcf.id) AS "Cantidad de Campos"
FROM device_types dt
LEFT JOIN device_type_custom_fields dtcf ON dt.id = dtcf.device_type_id
WHERE dt.company_id IS NULL
GROUP BY dt.id, dt.name, dt.service_category
ORDER BY dt.service_category, dt.name;
