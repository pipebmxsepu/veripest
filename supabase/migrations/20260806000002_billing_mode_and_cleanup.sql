-- Modo de cobro explicito por cliente, y limpieza de un monto duplicado.
--
-- El problema: el precio podia vivir en cuatro lugares (clients.monthly_contract_value,
-- clients.billing_amount, client_locations.billing_amount, scheduled_services.service_price)
-- sin ninguna regla que dijera cual manda. Supermercado El Roble tenia 85.000
-- en tres de ellos a la vez, asi que cualquier reporte que sumara mal cobraba
-- el triple.
--
-- La solucion no es borrar columnas todavia (las usa el codigo de clientes),
-- sino declarar la intencion: cada cliente dice como se le cobra, y con eso
-- el sistema sabe donde buscar el precio.

ALTER TABLE public.clients
  ADD COLUMN IF NOT EXISTS billing_mode VARCHAR(20) NOT NULL DEFAULT 'per_visit'
  CHECK (billing_mode IN ('per_visit','per_location','consolidated'));

COMMENT ON COLUMN public.clients.billing_mode IS
  'Donde vive el precio de este cliente: per_visit -> scheduled_services.service_price; per_location -> client_locations.billing_amount; consolidated -> clients.billing_amount (un solo monto por todas las sedes).';

-- Supermercado El Roble cobra 85.000 en total por sus 3 sedes, no por sede.
-- El monto de la sede "Bodega Central Las Condes" fue copiado del cliente y no
-- corresponde a un acuerdo real. Valor anterior de esa sede: 85000.00 CLP
-- (anotado por si hay que revertir).
UPDATE public.clients
   SET billing_mode = 'consolidated'
 WHERE billing_amount IS NOT NULL AND billing_amount > 0;

UPDATE public.client_locations l
   SET billing_amount = NULL,
       billing_amount_clp = NULL
  FROM public.clients c
 WHERE l.client_id = c.id
   AND c.billing_mode = 'consolidated'
   AND l.billing_amount IS NOT NULL;
