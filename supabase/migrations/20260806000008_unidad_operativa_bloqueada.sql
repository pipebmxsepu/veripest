-- Corrige unidad_operativa: no se pregunta por separado cuando la unidad esta
-- Extraviada o Bloqueada.
--
-- La razon (explicada por el autor): si la trampa esta bloqueada y el tecnico
-- indica que la repone, obviamente queda operativa; si no la repone, obviamente
-- no. Preguntar "¿quedo operativa?" aparte es redundante en ambos casos. Por
-- eso Trampa de Golpe ya tenia unidad_operativa con not_in:Extraviada,Bloqueada,
-- y ese es el patron correcto.
--
-- Captura Viva y Captura Viva con Lamina habian quedado con not:Extraviada
-- (ocultaba solo en Extraviada, mostraba igual en Bloqueada) en la migracion
-- 20260806000006. Ese valor vino de un comentario en el codigo del tecnico que
-- decia lo contrario ("SHOW when Bloqueada — need to check operativity"), y
-- resulto estar equivocado. Se corrige para que las tres familias de
-- dispositivos con captura (Captura Viva, Captura Viva con Lamina, Trampa de
-- Golpe) se comporten igual.

UPDATE device_type_custom_fields f
   SET conditional_value = 'not_in:Extraviada,Bloqueada'
  FROM device_types dt
 WHERE dt.id = f.device_type_id
   AND f.field_name = 'unidad_operativa'
   AND f.conditional_on = 'estado'
   AND f.conditional_value = 'not:Extraviada'
   AND dt.name IN ('Captura Viva', 'Captura Viva con Lámina');
