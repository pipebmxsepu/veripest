-- Eliminar campo "Producto Utilizado" de TODOS los tipos de dispositivo
-- El producto se selecciona en el paso de resumen, no en la inspección del dispositivo

DELETE FROM device_type_custom_fields
WHERE field_name = 'producto_usado';

-- Verificar que no queden referencias
SELECT
  dt.name AS "Tipo",
  dtcf.field_name AS "Campo",
  dtcf.field_label AS "Etiqueta"
FROM device_type_custom_fields dtcf
JOIN device_types dt ON dt.id = dtcf.device_type_id
WHERE dtcf.field_name = 'producto_usado'
  AND dt.company_id IS NULL;
