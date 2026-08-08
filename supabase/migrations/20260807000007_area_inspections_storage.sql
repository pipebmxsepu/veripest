-- Los 3 formularios de tratamiento de area (Desinsectación química,
-- Higienizado, Sanitizado) usan un "device_id" virtual como
-- "area_<execution>_<categoria>" para guardar via saveDeviceInspectionV4 /
-- /api/services/record-inspection -- pero device_inspections.device_id es
-- uuid con foreign key a client_location_devices(id) ON DELETE RESTRICT.
-- Insertar ese string SIEMPRE fallaba (invalid input syntax for type uuid),
-- el error se capturaba silenciosamente, el flujo caia al camino de
-- "guardado offline" (mensaje enganoso, el tecnico esta online) y encolaba
-- una sincronizacion que fallaba exactamente igual. Resultado: las
-- respuestas de estos 3 formularios nunca llegaban a la base de datos. Si
-- el tecnico cerraba la app antes de que alguien mirara el IndexedDB local,
-- se perdian para siempre.
--
-- Cero filas de device_inspections tienen device_id NULL hoy (verificado),
-- asi que este cambio es seguro: no reescribe ni descarta ningun dato
-- existente.

ALTER TABLE device_inspections ALTER COLUMN device_id DROP NOT NULL;

ALTER TABLE device_inspections
  ADD COLUMN area_service_type_id uuid REFERENCES service_types(id);

ALTER TABLE device_inspections
  ADD CONSTRAINT device_inspections_device_or_area_chk
  CHECK ((device_id IS NOT NULL) <> (area_service_type_id IS NOT NULL));
