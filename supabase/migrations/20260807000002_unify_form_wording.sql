-- Unifica la redaccion de preguntas equivalentes que estaban escritas
-- distinto segun el tipo de dispositivo. No cambia estructura ni
-- comportamiento, solo el texto que lee el tecnico.
--
-- Ademas corrige un error de material heredado por copiar/pegar: "Reemplaza
-- Unidad (plástico)" aparecia en Captura Viva con Lámina y Trampa de Golpe,
-- que no son de plastico. El calificativo de material solo se deja donde es
-- correcto: Tubo/Caja Cebadora y Tubo/Caja con Lámina.
--
-- "Estado de la Unidad" / "Estado de la Trampa" / "Estado del Equipo" (la
-- primera pregunta de cada tipo) se deja tal cual: trampa/equipo/unidad son
-- la forma natural en que un tecnico nombra cada familia de dispositivo, no
-- es una inconsistencia sino la palabra correcta para cada uno.

-- 1. "¿Quedo operativa?" -> una sola forma en los 6 tipos que la tienen.
UPDATE device_type_custom_fields
   SET field_label = 'Unidad Quedó Operativa'
 WHERE field_name = 'unidad_operativa'
   AND field_label <> 'Unidad Quedó Operativa';

-- 2. "Motivo por el que no quedo operativa" -> una sola forma.
UPDATE device_type_custom_fields
   SET field_label = 'Motivo No Operativa'
 WHERE field_name = 'motivo_no_operativa'
   AND field_label <> 'Motivo No Operativa';

-- 3. "¿La repones?" -> "Reponer Unidad", con "(plástico)" solo donde es
--    material real. Se usa el infinitivo "Reponer" en las cuatro variantes
--    (antes mezclaba Reponer/Reemplaza), igual que ya usa "Reponer Cebo".
UPDATE device_type_custom_fields f
   SET field_label = 'Reponer Unidad (plástico)'
  FROM device_types dt
 WHERE dt.id = f.device_type_id
   AND f.field_name = 'repone_unidad'
   AND dt.name IN ('Caja Cebadora', 'Tubo Cebadero', 'Tubo con Lámina', 'Caja con Lámina');

UPDATE device_type_custom_fields f
   SET field_label = 'Reponer Unidad'
  FROM device_types dt
 WHERE dt.id = f.device_type_id
   AND f.field_name = 'repone_unidad'
   AND dt.name IN ('Captura Viva', 'Captura Viva con Lámina', 'Trampa de Golpe');

-- 4. "Estado del Dispositivo" / "Estado de la Unidad (plástico)" -> una sola
--    forma para los 4 tipos que preguntan por el estado del contenedor
--    plastico tras confirmar presencia (ya dice "Unidad (plástico) Presente"
--    en la pregunta anterior; esta mantiene el mismo sustantivo).
UPDATE device_type_custom_fields f
   SET field_label = 'Estado de la Unidad (plástico)'
  FROM device_types dt
 WHERE dt.id = f.device_type_id
   AND f.field_name = 'estado_dispositivo'
   AND dt.name IN ('Caja Cebadora', 'Tubo Cebadero');

-- 5. "Especie Capturada" (Trampa de Golpe) -> "Especie", como en el resto.
UPDATE device_type_custom_fields
   SET field_label = 'Especie'
 WHERE field_name = 'especie_capturada'
   AND field_label <> 'Especie';
