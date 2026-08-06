-- Numeracion de dispositivos: cierra el hueco de las unidades sin zona y deja
-- el ambito de unicidad configurable por cliente.
--
-- Como se numera en terreno: el numero identifica la unidad fisica dentro de su
-- zona y corre a traves de los tipos. En Sede Principal, la zona Exterior tiene
-- Tubo #1, #2, #3, Captura Viva #4, C.V. Lamina #5 y Caja #6; la zona Cocina
-- reinicia con Equipo TUV #1. Un tubo en exterior y un TUV en cocina pueden
-- compartir el #1.
--
-- El indice que ya existia refleja bien esa intencion, pero tenia la condicion
-- WHERE zone_id IS NOT NULL: las unidades sin zona quedaban sin ninguna
-- proteccion. Bodega Central Las Condes tiene 9 asi.

DROP INDEX IF EXISTS client_location_devices_location_id_zone_id_device_number_activ;

-- COALESCE con un UUID centinela para que las unidades sin zona compartan un
-- unico grupo por sede, en vez de quedar fuera del indice: en Postgres, NULL
-- nunca es igual a NULL, asi que sin esto no se detecta ningun duplicado.
CREATE UNIQUE INDEX IF NOT EXISTS client_location_devices_zona_numero_key
  ON public.client_location_devices (
    location_id,
    COALESCE(zone_id, '00000000-0000-0000-0000-000000000000'::uuid),
    device_number
  )
  WHERE is_active = true;

-- Ambito de la numeracion, por cliente.
--
-- Los clientes certificados BRC no pueden repetir numeros de unidad: la sede A
-- va del 1 al 10, la B sigue en 11 y la C en 21. Otros clientes prefieren que
-- cada sede, o cada zona, reinicie desde 1. No hay una convencion unica, asi
-- que la declara cada cliente.
ALTER TABLE public.clients
  ADD COLUMN IF NOT EXISTS device_numbering_scope VARCHAR(20) NOT NULL DEFAULT 'per_zone'
  CHECK (device_numbering_scope IN ('per_zone', 'per_location', 'per_client'));

COMMENT ON COLUMN public.clients.device_numbering_scope IS
  'Donde no se puede repetir un numero de unidad: per_zone (por defecto, cada zona reinicia), per_location (unico en la sede), per_client (unico en todas las sedes del cliente; lo exige BRC).';
