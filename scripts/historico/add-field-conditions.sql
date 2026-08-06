-- Agrega condiciones (conditional_on / conditional_value) a los campos existentes
-- para que el formulario muestre/oculte campos según respuestas anteriores.

-- ============================================
-- 1. TUBO CEBADERO (desratizacion)
-- ============================================
UPDATE device_type_custom_fields SET
  conditional_on   = 'comportamiento',
  conditional_value = 'Consumo'
WHERE field_name = 'porcentaje_consumo'
  AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Tubo Cebadero' AND company_id IS NULL);

UPDATE device_type_custom_fields SET
  conditional_on   = 'repone_cebo',
  conditional_value = 'true'
WHERE field_name = 'cantidad_cebo'
  AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Tubo Cebadero' AND company_id IS NULL);

-- ============================================
-- 2. CAJA CEBADORA (desratizacion)
-- ============================================
UPDATE device_type_custom_fields SET
  conditional_on   = 'comportamiento',
  conditional_value = 'Consumo'
WHERE field_name = 'porcentaje_consumo'
  AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Caja Cebadora' AND company_id IS NULL);

UPDATE device_type_custom_fields SET
  conditional_on   = 'repone_cebo',
  conditional_value = 'true'
WHERE field_name = 'cantidad_cebo'
  AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Caja Cebadora' AND company_id IS NULL);

-- ============================================
-- 3. CAPTURA VIVA (desratizacion)
-- ============================================
UPDATE device_type_custom_fields SET
  conditional_on   = 'estado',
  conditional_value = 'Captura'
WHERE field_name = 'cantidad_roedores'
  AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Captura Viva' AND company_id IS NULL);

-- ============================================
-- 4. CAPTURA VIVA CON LÁMINA (desratizacion)
-- ============================================
UPDATE device_type_custom_fields SET
  conditional_on   = 'estado',
  conditional_value = 'Captura'
WHERE field_name = 'cantidad_roedores'
  AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Captura Viva con Lámina' AND company_id IS NULL);

UPDATE device_type_custom_fields SET
  conditional_on   = 'reemplazo_lamina',
  conditional_value = 'true'
WHERE field_name = 'cantidad_laminas_usadas'
  AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Captura Viva con Lámina' AND company_id IS NULL);

-- ============================================
-- 5. EQUIPO TUV (desinsectacion)
-- ============================================
UPDATE device_type_custom_fields SET
  conditional_on   = 'estado',
  conditional_value = 'Mal estado'
WHERE field_name = 'motivo_mal_estado'
  AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Equipo TUV' AND company_id IS NULL);

UPDATE device_type_custom_fields SET
  conditional_on   = 'estado',
  conditional_value = 'Saturada'
WHERE field_name IN ('porcentaje_saturacion', 'tipo_insectos')
  AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Equipo TUV' AND company_id IS NULL);

UPDATE device_type_custom_fields SET
  conditional_on   = 'uso_laminas',
  conditional_value = 'true'
WHERE field_name = 'cantidad_producto'
  AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Equipo TUV' AND company_id IS NULL);

-- Asignar display_group a campos existentes de TUV
UPDATE device_type_custom_fields SET display_group = 'inspeccion'
WHERE field_name IN ('equipo_presente', 'estado_equipo', 'foto_lamina')
  AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Equipo TUV' AND company_id IS NULL);

UPDATE device_type_custom_fields SET display_group = 'lamina'
WHERE field_name IN ('porcentaje_saturacion', 'moscas', 'moscas_metalicas', 'moscas_cadavericas', 'drosofilas', 'avispas', 'zancudos_mosquitos', 'polillas', 'otros_insectos')
  AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Equipo TUV' AND company_id IS NULL);

UPDATE device_type_custom_fields SET display_group = 'cebo'
WHERE field_name IN ('cambio_placa_adhesiva', 'producto_placa', 'cantidad_placas', 'cambio_tubo')
  AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Equipo TUV' AND company_id IS NULL);

UPDATE device_type_custom_fields SET display_group = 'cierre'
WHERE field_name IN ('queda_operativo', 'motivo_no_operativo', 'observaciones')
  AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Equipo TUV' AND company_id IS NULL);

-- ============================================
-- 6. EQUIPO DE DESINSECTACIÓN (desinsectacion)
-- ============================================
UPDATE device_type_custom_fields SET
  conditional_on   = 'tipo_tratamiento',
  conditional_value = 'Otro'
WHERE field_name = 'notas'
  AND device_type_id IN (SELECT id FROM device_types WHERE name = 'Equipo de Desinsectación' AND company_id IS NULL);

-- ============================================
-- Verificación
-- ============================================
SELECT 
  dt.name AS "Tipo",
  dtcf.field_name AS "Campo",
  dtcf.field_label AS "Etiqueta",
  dtcf.conditional_on AS "Depende de",
  dtcf.conditional_value AS "Valor"
FROM device_type_custom_fields dtcf
JOIN device_types dt ON dt.id = dtcf.device_type_id
WHERE dtcf.conditional_on IS NOT NULL
  AND dt.company_id IS NULL
ORDER BY dt.name, dtcf.display_order;
