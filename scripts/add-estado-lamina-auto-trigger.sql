-- Auto-trigger: cuando estado = Captura, estado_lamina se auto-selecciona como "Saturada"
UPDATE device_type_custom_fields
SET auto_trigger = 'force_value_if:estado=Captura:Saturada'
WHERE field_name = 'estado_lamina'
  AND device_type_id IN (
    SELECT id FROM device_types WHERE name = 'Captura Viva con Lámina'
  );

-- Verificar
SELECT field_name, field_label, auto_trigger, conditional_on, conditional_value
FROM device_type_custom_fields
WHERE device_type_id IN (
  SELECT id FROM device_types WHERE name = 'Captura Viva con Lámina'
)
ORDER BY display_order;
