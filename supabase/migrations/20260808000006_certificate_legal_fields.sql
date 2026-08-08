-- Redisenio de certificados: la competencia (EcoSanPlagas, ver PDFs de
-- referencia) incluye datos legales que hoy no capturamos en absoluto:
-- resoluciones sanitarias, un responsable tecnico (Ingenerio Agronomo)
-- distinto del representante legal, logo de la empresa, y un
-- diagnostico previo (especies a controlar / grado de infestacion) por
-- servicio. Se agregan como campos de configuracion fija de la empresa
-- (no cambian por servicio) mas el diagnostico que si varia por
-- servicio.

ALTER TABLE public.companies
  ADD COLUMN IF NOT EXISTS logo_url text,
  ADD COLUMN IF NOT EXISTS sanitary_resolution_number text,
  ADD COLUMN IF NOT EXISTS sanitary_resolution_authority text,
  ADD COLUMN IF NOT EXISTS sanitary_resolution_date date,
  ADD COLUMN IF NOT EXISTS technical_manager_name text,
  ADD COLUMN IF NOT EXISTS technical_manager_rut text,
  ADD COLUMN IF NOT EXISTS technical_manager_title text;

ALTER TABLE public.scheduled_services
  ADD COLUMN IF NOT EXISTS pest_species text,
  ADD COLUMN IF NOT EXISTS infestation_grade text;

COMMENT ON COLUMN public.companies.technical_manager_title IS 'Ej: "Ingeniero Agrónomo" -- titulo profesional mostrado junto a la firma del responsable tecnico en el certificado';
COMMENT ON COLUMN public.scheduled_services.pest_species IS 'Especies a controlar segun diagnostico previo, ej: "Ratón común, Rata de tejado"';
COMMENT ON COLUMN public.scheduled_services.infestation_grade IS 'Grado de infestacion segun diagnostico previo: Bajo / Medio / Alto';
