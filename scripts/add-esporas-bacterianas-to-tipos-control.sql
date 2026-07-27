-- Agrega "Esporas bacterianas" al campo tipos_control en Higienizado y Sanitizado

UPDATE device_type_custom_fields
SET field_options = ARRAY[
  field_options[1],  -- Virus
  field_options[2],  -- Bacterias
  'Esporas bacterianas',
  field_options[3],  -- Moho
  field_options[4]   -- Hongos
]
WHERE field_name = 'tipos_control'
  AND array_length(field_options, 1) = 4
  AND field_options[1] = 'Virus'
  AND NOT ('Esporas bacterianas' = ANY(field_options));

-- Verificación
SELECT
  dt.name AS "Dispositivo",
  dtcf.field_name AS "Campo",
  dtcf.field_options AS "Opciones"
FROM device_type_custom_fields dtcf
JOIN device_types dt ON dt.id = dtcf.device_type_id
WHERE dtcf.field_name = 'tipos_control'
  AND dt.company_id IS NULL
ORDER BY dt.name;
