-- Crea "Tubo con Lámina" y "Caja con Lámina": variantes de Captura Viva con
-- Lámina donde la lámina va dentro de un contenedor plastico que puede
-- perderse o dañarse por separado de lo que pase con la lámina.
--
-- Flujo acordado con el autor:
--   unidad_presente
--     Si  -> estado_dispositivo (Buena/Dañada)
--         -> estado captura (Sin captura/Captura)
--              Captura -> cantidad_roedores + especie
--         -> estado_lamina (se auto-marca "Saturada" si hubo captura)
--         -> reemplazo_lamina (se auto-sugiere true salvo lamina "Buena")
--              true -> cantidad_laminas_usadas
--         -> unidad_operativa + observaciones
--     No  -> motivo_ausencia (Extraviada/Bloqueada)
--         -> repone_unidad
--              true  -> reemplazo_lamina -> cantidad_laminas_usadas -> unidad_operativa + observaciones
--              false -> motivo_no_reposicion (+ observaciones). No se pregunta
--                       unidad_operativa: sin unidad y sin reponerla, no hay
--                       nada que evaluar, y la unidad queda no-operativa por
--                       definicion (no por omision).
--
-- reemplazo_lamina y unidad_operativa usan una condicion compuesta con || para
-- cubrir las dos ramas (presente, o ausente-pero-repuesta) con un solo campo
-- en vez de duplicarlo.
--
-- company_id = NULL: igual que los 9 tipos existentes, son catalogo global,
-- disponible para todas las empresas.

WITH nuevos_tipos AS (
  INSERT INTO public.device_types
    (company_id, name, description, service_category, requires_bait, requires_product_application, requires_inspection_only, icon_name, is_active)
  VALUES
    (NULL, 'Tubo con Lámina', 'Tubo plástico con lámina adhesiva en su interior para captura de roedores', 'desratizacion', false, true, false, 'sticky-note', true),
    (NULL, 'Caja con Lámina',  'Caja plástica con lámina adhesiva en su interior para captura de roedores', 'desratizacion', false, true, false, 'sticky-note', true)
  RETURNING id, name
)
INSERT INTO public.device_type_custom_fields
  (device_type_id, field_name, field_label, field_type, field_options, is_required, display_order, conditional_on, conditional_value, display_group, auto_trigger)
SELECT nt.id, f.field_name, f.field_label, f.field_type, f.field_options, f.is_required, f.display_order, f.conditional_on, f.conditional_value, f.display_group, f.auto_trigger
FROM nuevos_tipos nt
CROSS JOIN (VALUES
  ('unidad_presente',          'Unidad (plástico) Presente',      'boolean', NULL::text[],                                                                  true,  1,  NULL,               NULL,     'presencia',    NULL),
  ('estado_dispositivo',       'Estado de la Unidad (plástico)',  'select',  ARRAY['Buena','Dañada'],                                                       false, 2,  'unidad_presente',  'true',   'inspeccion',   NULL),
  ('motivo_ausencia',          'Motivo de Ausencia',              'select',  ARRAY['Extraviada','Bloqueada'],                                               false, 3,  'unidad_presente',  'false',  'inspeccion',   NULL),
  ('estado',                   'Estado de Captura',               'select',  ARRAY['Sin captura','Captura'],                                                true,  4,  'unidad_presente',  'true',   'captura',      NULL),
  ('cantidad_roedores',        'Cantidad de Roedores',            'number',  NULL,                                                                          false, 5,  'estado',           'Captura','captura',      NULL),
  ('especie_capturada',        'Especie',                         'select',  ARRAY['Rata café','Rata negra','Ratón','Laucha','Otro'],                       false, 6,  'estado',           'Captura','captura',      NULL),
  ('especie_otra',             'Especificar especie',             'text',    NULL,                                                                          false, 7,  'especie_capturada','Otro',   'captura',      NULL),
  ('estado_lamina',            'Estado de la Lámina',             'select',  ARRAY['Buena','Con polvo','Con suciedad','Con insectos','Mojada','Saturada'],  true,  8,  'unidad_presente',  'true',   'lamina',       'force_value_if:estado=Captura:Saturada'),
  ('reemplazo_lamina',         'Reemplazó Lámina Adhesiva',       'boolean', NULL,                                                                          false, 9,  'unidad_presente||repone_unidad', 'true||true', 'lamina', 'auto_true_unless:estado_lamina=Buena'),
  ('cantidad_laminas_usadas',  'Cantidad de Láminas Usadas',      'number',  NULL,                                                                          false, 10, 'reemplazo_lamina', 'true',   'lamina',       NULL),
  ('repone_unidad',            'Reemplaza Unidad (plástico)',     'boolean', NULL,                                                                          false, 11, 'unidad_presente',  'false',  'cierre',       NULL),
  ('motivo_no_reposicion',     'Motivo por el que no se repone',  'select',  ARRAY['Sin stock disponible','Requiere autorización','Programado para próxima visita','Otro'], false, 12, 'repone_unidad', 'false', 'cierre', NULL),
  ('motivo_no_reposicion_otro','Especificar motivo',              'text',    NULL,                                                                          false, 13, 'motivo_no_reposicion', 'Otro', 'cierre', NULL),
  ('unidad_operativa',         'Unidad Quedó Operativa',          'boolean', NULL,                                                                          true,  14, 'unidad_presente||repone_unidad', 'true||true', 'cierre', NULL),
  ('observaciones',            'Observaciones',                   'text',    NULL,                                                                          false, 15, NULL,               NULL,     'cierre',       NULL)
) AS f(field_name, field_label, field_type, field_options, is_required, display_order, conditional_on, conditional_value, display_group, auto_trigger);
