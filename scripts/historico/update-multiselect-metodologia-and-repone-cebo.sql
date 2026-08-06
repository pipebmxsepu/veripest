-- ============================================
-- Migración: Desinsectación multiselect + Desratización repone_cebo en 80%
-- ============================================

-- 1. Cambiar metodologia de select a multiselect en campos custom (desinsectación química)
UPDATE device_type_custom_fields
SET field_type = 'multiselect'
WHERE field_name = 'metodologia'
  AND field_type = 'select';

-- 2. Eliminar opción "Captura" del comportamiento en dispositivos de cebadero
UPDATE device_type_custom_fields
SET field_options = array_remove(field_options, 'Captura')
WHERE field_name = 'comportamiento'
  AND 'Captura' = ANY(field_options);

-- 3. Actualizar auto_trigger de repone_cebo para que incluya 80%
UPDATE device_type_custom_fields
SET auto_trigger = 'force_true_if:porcentaje_consumo_in_80%,100%'
WHERE field_name = 'repone_cebo'
  AND auto_trigger = 'force_true_if:porcentaje_consumo=100%';

-- 4. Actualizar input_hint de porcentaje_consumo
UPDATE device_type_custom_fields
SET input_hint = 'Con 80% o 100% se fuerza reposición'
WHERE field_name = 'porcentaje_consumo'
  AND input_hint = 'Con 100% se fuerza reposición';

-- Verificación
SELECT
  dt.name AS "Dispositivo",
  dtcf.field_name AS "Campo",
  dtcf.field_type AS "Tipo",
  dtcf.field_options AS "Opciones",
  dtcf.auto_trigger AS "Auto Trigger",
  dtcf.input_hint AS "Hint"
FROM device_type_custom_fields dtcf
JOIN device_types dt ON dt.id = dtcf.device_type_id
WHERE dtcf.field_name IN ('metodologia', 'comportamiento', 'repone_cebo', 'porcentaje_consumo')
  AND dt.company_id IS NULL
ORDER BY dt.name, dtcf.field_name;
