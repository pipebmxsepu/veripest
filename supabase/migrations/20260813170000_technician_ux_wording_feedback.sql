-- Feedback directo de un tecnico probando el sistema:
-- - "Consumo normal" en Condicion del Cebo es ambiguo -- se separa en
--   "Consumo total" / "Consumo parcial".
-- - Nombres de especie con la terminologia real de control de plagas
--   (misma especie, etiqueta mas clara) en vez de las que habia.
-- - "Trampa Reseteada" -> "Trampa Operativa" (mas claro que significa
--   que la trampa quedo lista para seguir operando).
-- - "Captura Viva con Lámina" -> "Captura con Lámina Adhesiva" (evitar la
--   palabra "pegajosa"/ambiguedad de "viva" en el nombre del dispositivo).

update device_type_custom_fields
set field_options = array_replace(array_replace(array_replace(field_options, 'Rata café', 'Rata de Alcantarilla'), 'Rata negra', 'Rata de Tejado'), 'Ratón', 'Ratón Común')
where field_name = 'especie_capturada';

update device_type_custom_fields
set field_options = array_append(array_replace(field_options, 'Consumo normal', 'Consumo total'), 'Consumo parcial')
where field_name = 'condicion_cebo' and 'Consumo normal' = any(field_options);

-- Deja "Consumo total"/"Consumo parcial" juntos al inicio de la lista.
update device_type_custom_fields
set field_options = array['Consumo total','Consumo parcial'] || array_remove(array_remove(field_options, 'Consumo total'), 'Consumo parcial')
where field_name = 'condicion_cebo' and 'Consumo total' = any(field_options);

update device_type_custom_fields
set field_label = 'Trampa Operativa'
where field_name = 'trampa_reseteada' and field_label = 'Trampa Reseteada';

update device_types
set name = 'Captura con Lámina Adhesiva'
where name = 'Captura Viva con Lámina';
