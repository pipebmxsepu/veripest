-- Tabla para relacionar sedes con servicios específicos
CREATE TABLE IF NOT EXISTS public.client_location_services (
  id UUID NOT NULL DEFAULT gen_random_uuid(),
  location_id UUID NOT NULL,
  service_category VARCHAR(50) NOT NULL CHECK (service_category IN (
    'desratizacion', 'desinsectacion', 'higienizado', 'sanitizado'
  )),
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  CONSTRAINT client_location_services_pkey PRIMARY KEY (id),
  CONSTRAINT client_location_services_location_id_fkey 
    FOREIGN KEY (location_id) REFERENCES client_locations(id) ON DELETE CASCADE,
  CONSTRAINT client_location_services_unique 
    UNIQUE (location_id, service_category)
) TABLESPACE pg_default;

-- Índice para búsquedas rápidas por sede
CREATE INDEX IF NOT EXISTS idx_client_location_services_location 
  ON public.client_location_services USING btree (location_id) 
  TABLESPACE pg_default;

-- Trigger para actualizar updated_at
CREATE TRIGGER update_client_location_services_updated_at 
  BEFORE UPDATE ON client_location_services 
  FOR EACH ROW 
  EXECUTE FUNCTION update_updated_at_column();

-- Comentarios para documentación
COMMENT ON TABLE public.client_location_services IS 'Servicios específicos que se realizan en cada sede del cliente';
COMMENT ON COLUMN public.client_location_services.service_category IS 'Categoría del servicio: desratizacion, desinsectacion, higienizado, sanitizado';
