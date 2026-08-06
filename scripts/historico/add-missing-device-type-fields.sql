-- ============================================
-- 1. CREAR DEVICE TYPE: Trampa de Golpe
-- ============================================
INSERT INTO device_types (id, name, service_category, requires_bait)
VALUES ('a1b2c3d4-e5f6-7890-abcd-ef1234567890', 'Trampa de Golpe', 'desratizacion', false)
ON CONFLICT (id) DO NOTHING;

-- Campos de Trampa de Golpe
INSERT INTO device_type_custom_fields (device_type_id, field_name, field_label, field_type, field_options, is_required, conditional_on, conditional_value, display_group, display_order)
VALUES
('a1b2c3d4-e5f6-7890-abcd-ef1234567890', 'estado', 'Estado de la Trampa', 'select', ARRAY['Intacta', 'Disparada', 'Dañada', 'Bloqueada', 'Extraviada'], true, null, null, 'inspeccion', 1),
('a1b2c3d4-e5f6-7890-abcd-ef1234567890', 'roedor_capturado', 'Roedor Capturado', 'boolean', null, false, 'estado', 'Captura', 'captura', 2),
('a1b2c3d4-e5f6-7890-abcd-ef1234567890', 'especie_capturada', 'Especie Capturada', 'select', ARRAY['Rata café (Rattus norvegicus)', 'Rata negra (Rattus rattus)', 'Ratón doméstico (Mus musculus)', 'Laucha', 'Otro roedor'], false, 'roedor_capturado', 'true', 'captura', 3),
('a1b2c3d4-e5f6-7890-abcd-ef1234567890', 'especie_otra', 'Especificar especie', 'text', null, false, 'especie_capturada', 'Otro roedor', 'captura', 4),
('a1b2c3d4-e5f6-7890-abcd-ef1234567890', 'trampa_reseteada', 'Trampa Reseteada', 'boolean', null, false, 'estado', 'not:Extraviada', 'mantenimiento', 5),
('a1b2c3d4-e5f6-7890-abcd-ef1234567890', 'unidad_operativa', 'Unidad Queda Operativa', 'boolean', null, false, 'estado', 'not_in:Extraviada,Bloqueada', 'cierre', 6),
('a1b2c3d4-e5f6-7890-abcd-ef1234567890', 'motivo_no_operativa', 'Motivo No Operativa', 'select', ARRAY['Dañada irreparable', 'Sin acceso', 'Extraviada', 'Otro'], false, 'unidad_operativa', 'false', 'cierre', 7),
('a1b2c3d4-e5f6-7890-abcd-ef1234567890', 'motivo_no_operativa_otro', 'Especificar motivo', 'text', null, false, 'motivo_no_operativa', 'Otro', 'cierre', 8),
('a1b2c3d4-e5f6-7890-abcd-ef1234567890', 'repone_unidad', 'Reemplaza Unidad (plástico)', 'boolean', null, false, 'estado', 'in:Extraviada,Bloqueada', 'cierre', 9),
('a1b2c3d4-e5f6-7890-abcd-ef1234567890', 'observaciones', 'Observaciones', 'text', null, false, null, null, 'cierre', 20);

-- ============================================
-- 2. AGREGAR CAMPOS FALTANTES A CAPTURA VIVA
-- ============================================
INSERT INTO device_type_custom_fields (device_type_id, field_name, field_label, field_type, field_options, is_required, conditional_on, conditional_value, display_group, display_order)
VALUES
('40a4b1ca-1d77-493c-bb14-95cf88fdee1e', 'trampa_reseteada', 'Trampa Reseteada', 'boolean', null, false, 'estado', 'not:Extraviada', 'mantenimiento', 5),
('40a4b1ca-1d77-493c-bb14-95cf88fdee1e', 'cebo_en_trampa', 'Repone Cebo de Atracción', 'boolean', null, false, 'estado', 'not_in:Extraviada,Bloqueada', 'mantenimiento', 6),
('40a4b1ca-1d77-493c-bb14-95cf88fdee1e', 'tipo_cebo_atraccion', 'Tipo de Cebo de Atracción', 'select', ARRAY['Alimento sólido', 'Pasta', 'Gel', 'Otro'], false, 'cebo_en_trampa', 'true', 'mantenimiento', 7),
('40a4b1ca-1d77-493c-bb14-95cf88fdee1e', 'tipo_cebo_otro', 'Especificar cebo', 'text', null, false, 'tipo_cebo_atraccion', 'Otro', 'mantenimiento', 8),
('40a4b1ca-1d77-493c-bb14-95cf88fdee1e', 'motivo_no_operativa', 'Motivo No Operativa', 'select', ARRAY['Dañada', 'Bloqueada', 'Mojada', 'En reparación', 'Otro'], false, 'unidad_operativa', 'false', 'cierre', 6),
('40a4b1ca-1d77-493c-bb14-95cf88fdee1e', 'motivo_no_operativa_otro', 'Especificar motivo', 'text', null, false, 'motivo_no_operativa', 'Otro', 'cierre', 7),
('40a4b1ca-1d77-493c-bb14-95cf88fdee1e', 'repone_unidad', 'Reponer Unidad', 'boolean', null, false, 'estado', 'in:Extraviada,Bloqueada', 'cierre', 8);

-- ============================================
-- 3. AGREGAR CAMPOS FALTANTES A CAPTURA VIVA CON LÁMINA
-- ============================================
INSERT INTO device_type_custom_fields (device_type_id, field_name, field_label, field_type, field_options, is_required, conditional_on, conditional_value, display_group, display_order)
VALUES
('e3dad129-90c1-4dab-a0bc-28f2dca5c375', 'trampa_reseteada', 'Trampa Reseteada', 'boolean', null, false, 'estado', 'not:Extraviada', 'mantenimiento', 5),
('e3dad129-90c1-4dab-a0bc-28f2dca5c375', 'cebo_en_trampa', 'Repone Cebo de Atracción', 'boolean', null, false, 'estado', 'not_in:Extraviada,Bloqueada', 'mantenimiento', 6),
('e3dad129-90c1-4dab-a0bc-28f2dca5c375', 'tipo_cebo_atraccion', 'Tipo de Cebo de Atracción', 'select', ARRAY['Alimento sólido', 'Pasta', 'Gel', 'Otro'], false, 'cebo_en_trampa', 'true', 'mantenimiento', 7),
('e3dad129-90c1-4dab-a0bc-28f2dca5c375', 'tipo_cebo_otro', 'Especificar cebo', 'text', null, false, 'tipo_cebo_atraccion', 'Otro', 'mantenimiento', 8),
('e3dad129-90c1-4dab-a0bc-28f2dca5c375', 'motivo_no_operativa', 'Motivo No Operativa', 'select', ARRAY['Dañada', 'Bloqueada', 'Mojada', 'En reparación', 'Otro'], false, 'unidad_operativa', 'false', 'cierre', 10),
('e3dad129-90c1-4dab-a0bc-28f2dca5c375', 'motivo_no_operativa_otro', 'Especificar motivo', 'text', null, false, 'motivo_no_operativa', 'Otro', 'cierre', 11),
('e3dad129-90c1-4dab-a0bc-28f2dca5c375', 'repone_unidad', 'Reemplaza Unidad (plástico)', 'boolean', null, false, 'estado', 'in:Extraviada,Bloqueada', 'cierre', 12);

-- ============================================
-- 4. AGREGAR CAMPOS FALTANTES A TUBO CEBADERO
-- ============================================
INSERT INTO device_type_custom_fields (device_type_id, field_name, field_label, field_type, field_options, is_required, conditional_on, conditional_value, display_group, display_order)
VALUES
('4bd1c206-7fa6-42ec-afbd-bb989d048dc0', 'motivo_reposicion_cebo', 'Motivo de Reposición', 'select', ARRAY['Actividad detectada', 'Cebo húmedo', 'Cebo en mal estado', 'Cebo vencido', 'Reposición preventiva', 'Otro'], false, 'repone_cebo', 'true', 'cebo', 5),
('4bd1c206-7fa6-42ec-afbd-bb989d048dc0', 'motivo_reposicion_otro', 'Especificar motivo', 'text', null, false, 'motivo_reposicion_cebo', 'Otro', 'cebo', 6),
('4bd1c206-7fa6-42ec-afbd-bb989d048dc0', 'unidad_operativa', 'Unidad Queda Operativa', 'boolean', null, false, 'comportamiento', 'not_in:Extraviada,Bloqueada', 'cierre', 8),
('4bd1c206-7fa6-42ec-afbd-bb989d048dc0', 'motivo_no_operativa', 'Motivo No Operativa', 'select', ARRAY['Dañada', 'Bloqueada', 'Mojada', 'En reparación', 'Otro'], false, 'unidad_operativa', 'false', 'cierre', 9),
('4bd1c206-7fa6-42ec-afbd-bb989d048dc0', 'motivo_no_operativa_otro', 'Especificar motivo', 'text', null, false, 'motivo_no_operativa', 'Otro', 'cierre', 10);
