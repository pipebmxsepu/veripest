-- Corregir auto_trigger e input_hint en registros existentes
-- (los seed originales no tenían estos valores)

UPDATE device_type_custom_fields
SET auto_trigger = 'force_true_if:porcentaje_consumo_in_80%,100%'
WHERE field_name = 'repone_cebo'
  AND auto_trigger IS NULL
  AND device_type_id IN (
    SELECT id FROM device_types
    WHERE name IN ('Tubo Cebadero', 'Caja Cebadora')
      AND service_category = 'desratizacion'
      AND company_id IS NULL
  );

UPDATE device_type_custom_fields
SET input_hint = 'Con 80% o 100% se fuerza reposición'
WHERE field_name = 'porcentaje_consumo'
  AND (input_hint IS NULL OR input_hint = 'Con 100% se fuerza reposición')
  AND device_type_id IN (
    SELECT id FROM device_types
    WHERE name IN ('Tubo Cebadero', 'Caja Cebadora')
      AND service_category = 'desratizacion'
      AND company_id IS NULL
  );

-- Verificación
SELECT
  dt.name AS "Dispositivo",
  dtcf.field_name AS "Campo",
  dtcf.auto_trigger AS "Auto Trigger",
  dtcf.input_hint AS "Hint"
FROM device_type_custom_fields dtcf
JOIN device_types dt ON dt.id = dtcf.device_type_id
WHERE dtcf.field_name IN ('repone_cebo', 'porcentaje_consumo')
  AND dt.company_id IS NULL
ORDER BY dt.name, dtcf.field_name;
