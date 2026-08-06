-- Lleva a la base las reglas de visibilidad que estaban escritas a mano en el
-- formulario del tecnico.
--
-- Contexto: isFieldVisible() tenia ~10 excepciones por nombre de campo, con
-- comentarios del tipo "safety net" y "overrides DB conditional_on which may
-- incorrectly require...". Eran parches sobre condiciones de la base que en su
-- momento estaban mal.
--
-- Al comparar cada regla contra la base, la mayoria ya no hace falta: las
-- condiciones fueron corregidas despues y los parches quedaron. Pero cuatro
-- reglas si tapaban huecos reales, y como vivian solo en el formulario del
-- tecnico, el de revision del portal administrativo no las tenia. Un supervisor
-- veia campos que el tecnico nunca vio.
--
-- Con las condiciones en la base, ambos portales quedan iguales por
-- construccion, y las reglas se pueden ajustar desde el panel de tipos de
-- dispositivo sin tocar codigo.

-- 1. estado_lamina no aplica si la unidad esta extraviada o bloqueada: no hay
--    lamina que evaluar. La base no tenia condicion.
UPDATE device_type_custom_fields f
   SET conditional_on = 'estado', conditional_value = 'not_in:Extraviada,Bloqueada'
  FROM device_types dt
 WHERE dt.id = f.device_type_id
   AND f.field_name = 'estado_lamina'
   AND f.conditional_on IS NULL;

-- 2. reemplazo_lamina dependia de estado_lamina, que en Extraviada/Bloqueada ya
--    no se muestra: la cadena se cortaba y el campo desaparecia. Debe depender
--    del estado de la unidad, que siempre se responde.
UPDATE device_type_custom_fields f
   SET conditional_on = 'estado', conditional_value = 'any'
  FROM device_types dt
 WHERE dt.id = f.device_type_id
   AND f.field_name = 'reemplazo_lamina'
   AND f.conditional_on = 'estado_lamina';

-- 3. unidad_operativa no aplica a una unidad extraviada: no hay unidad que
--    evaluar. Si aplica a una bloqueada, que existe pero esta obstruida.
--    Solo la familia Captura Viva, que usa el campo "estado".
UPDATE device_type_custom_fields f
   SET conditional_on = 'estado', conditional_value = 'not:Extraviada'
  FROM device_types dt
 WHERE dt.id = f.device_type_id
   AND f.field_name = 'unidad_operativa'
   AND f.conditional_on IS NULL
   AND dt.name IN ('Captura Viva', 'Captura Viva con Lámina');

-- 4. repone_unidad en estaciones de cebo: se ofrece cuando la unidad no esta
--    presente, o cuando esta deteriorada o dañada. La base no tenia condicion,
--    asi que sin el parche se mostraba siempre.
UPDATE device_type_custom_fields f
   SET conditional_on = 'unidad_presente||estado_dispositivo',
       conditional_value = 'false||in:Deteriorada,Dañada'
  FROM device_types dt
 WHERE dt.id = f.device_type_id
   AND f.field_name = 'repone_unidad'
   AND f.conditional_on IS NULL
   AND dt.name IN ('Caja Cebadora', 'Tubo Cebadero');
