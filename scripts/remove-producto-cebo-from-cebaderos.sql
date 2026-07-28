-- Eliminar campo "Producto de Cebo (si repone)" de Tubo Cebadero y Caja Cebadora
-- El producto se selecciona en el resumen del servicio, no en la inspección

DELETE FROM device_type_custom_fields
WHERE field_name = 'producto_cebo'
  AND device_type_id IN (
    SELECT id FROM device_types
    WHERE name IN ('Tubo Cebadero', 'Caja Cebadora')
      AND company_id IS NULL
  );

-- Verificación
SELECT
  dtcf.field_name AS "Campo",
  dtcf.field_label AS "Etiqueta",
  dtcf.field_type AS "Tipo"
FROM device_type_custom_fields dtcf
JOIN device_types dt ON dt.id = dtcf.device_type_id
WHERE dt.name IN ('Tubo Cebadero', 'Caja Cebadora')
  AND dt.company_id IS NULL
ORDER BY dt.name, dtcf.display_order;
