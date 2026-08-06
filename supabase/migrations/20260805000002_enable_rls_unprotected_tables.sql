-- Activa RLS en las 14 tablas que estaban expuestas a la anon key.
-- Agrupadas por tratamiento, no por orden alfabetico: no son un grupo homogeneo.
--
-- Nota: el service_role (lib/supabase/admin.ts) ignora RLS siempre, asi que
-- las operaciones administrativas de actions/users.ts siguen funcionando.

-- ---------------------------------------------------------------------------
-- GRUPO A - Huerfanas: cero referencias en el codigo (actions/, app/, lib/,
-- components/). Cada una tiene sucesora viva:
--   products, product_categories -> inventory_products
--   technician_inventory         -> technician_warehouse_stock
--   financial_expenses           -> expenses + expense_items
--   work_orders                  -> scheduled_services + service_executions
--   proposals                    -> sin sucesora, nunca se uso
--
-- RLS sin politicas = deny-all. Nadie entra. Como ningun codigo las toca,
-- no rompe nada. Se borran mas adelante, cuando el tiempo lo confirme.
-- ---------------------------------------------------------------------------
ALTER TABLE public.products             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_categories   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.technician_inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.financial_expenses   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.work_orders          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.proposals            ENABLE ROW LEVEL SECURITY;

-- client_services: 0 filas, sin company_id, la lee un solo widget
-- (app/dashboard/components/upcoming-services.tsx) que hoy muestra vacio
-- porque la tabla esta desierta. Reemplazada por scheduled_services.
-- Deny-all hasta migrar el widget.
ALTER TABLE public.client_services      ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------------
-- GRUPO B - Catalogos globales del sistema. Sin company_id por diseno.
-- Todos leen; solo global_admin escribe. Si una empresa pudiera inventar un
-- service_status, la maquina de estados del codigo no sabria interpretarlo.
-- ---------------------------------------------------------------------------
ALTER TABLE public.units_of_measure ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_statuses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS units_of_measure_read_all      ON public.units_of_measure;
DROP POLICY IF EXISTS units_of_measure_global_manage ON public.units_of_measure;
CREATE POLICY units_of_measure_read_all ON public.units_of_measure
  FOR SELECT TO authenticated USING (true);
CREATE POLICY units_of_measure_global_manage ON public.units_of_measure
  FOR ALL TO authenticated USING (is_global_admin()) WITH CHECK (is_global_admin());

DROP POLICY IF EXISTS service_statuses_read_all      ON public.service_statuses;
DROP POLICY IF EXISTS service_statuses_global_manage ON public.service_statuses;
CREATE POLICY service_statuses_read_all ON public.service_statuses
  FOR SELECT TO authenticated USING (true);
CREATE POLICY service_statuses_global_manage ON public.service_statuses
  FOR ALL TO authenticated USING (is_global_admin()) WITH CHECK (is_global_admin());

-- ---------------------------------------------------------------------------
-- GRUPO C - Catalogo por empresa. Los medios de pago varian de verdad entre
-- empresas (efectivo vs cheque a 30 dias), asi que cada una arma el suyo.
-- ---------------------------------------------------------------------------
ALTER TABLE public.payment_methods ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS payment_methods_company ON public.payment_methods;
DROP POLICY IF EXISTS payment_methods_global  ON public.payment_methods;
CREATE POLICY payment_methods_company ON public.payment_methods
  FOR ALL TO authenticated
  USING      (company_id = get_user_company_id())
  WITH CHECK (company_id = get_user_company_id());
CREATE POLICY payment_methods_global ON public.payment_methods
  FOR ALL TO authenticated USING (is_global_admin()) WITH CHECK (is_global_admin());

-- ---------------------------------------------------------------------------
-- GRUPO D - Catalogo hibrido. Las filas con company_id NULL son la base que
-- siembra el sistema y todos ven; cada empresa agrega las suyas encima.
-- Leer: base global + las propias. Escribir: solo las propias.
-- ---------------------------------------------------------------------------
ALTER TABLE public.service_frequencies ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS service_frequencies_read   ON public.service_frequencies;
DROP POLICY IF EXISTS service_frequencies_manage ON public.service_frequencies;
DROP POLICY IF EXISTS service_frequencies_global ON public.service_frequencies;
CREATE POLICY service_frequencies_read ON public.service_frequencies
  FOR SELECT TO authenticated
  USING (company_id IS NULL OR company_id = get_user_company_id());
CREATE POLICY service_frequencies_manage ON public.service_frequencies
  FOR ALL TO authenticated
  USING      (company_id IS NOT NULL AND company_id = get_user_company_id())
  WITH CHECK (company_id IS NOT NULL AND company_id = get_user_company_id());
CREATE POLICY service_frequencies_global ON public.service_frequencies
  FOR ALL TO authenticated USING (is_global_admin()) WITH CHECK (is_global_admin());

-- ---------------------------------------------------------------------------
-- GRUPO E - Tablas vivas con company_id propio.
--
-- technicians: tabla satelite de user_profiles unida por user_profile_id.
-- La escribe actions/users.ts con el cliente de sesion (no el admin), asi que
-- company_admin necesita poder insertar y actualizar.
-- El tecnico lee su propia fila y las de su empresa.
--
-- financial_incomes: la inserta actions/services.ts al completar un servicio.
-- Datos financieros: solo administradores.
-- ---------------------------------------------------------------------------
ALTER TABLE public.technicians        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.financial_incomes  ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS technicians_company_read  ON public.technicians;
DROP POLICY IF EXISTS technicians_admin_manage  ON public.technicians;
DROP POLICY IF EXISTS technicians_global        ON public.technicians;
CREATE POLICY technicians_company_read ON public.technicians
  FOR SELECT TO authenticated USING (company_id = get_user_company_id());
CREATE POLICY technicians_admin_manage ON public.technicians
  FOR ALL TO authenticated
  USING      (get_user_role() = 'company_admin' AND company_id = get_user_company_id())
  WITH CHECK (get_user_role() = 'company_admin' AND company_id = get_user_company_id());
CREATE POLICY technicians_global ON public.technicians
  FOR ALL TO authenticated USING (is_global_admin()) WITH CHECK (is_global_admin());

DROP POLICY IF EXISTS financial_incomes_admin  ON public.financial_incomes;
DROP POLICY IF EXISTS financial_incomes_global ON public.financial_incomes;
CREATE POLICY financial_incomes_admin ON public.financial_incomes
  FOR ALL TO authenticated
  USING      (get_user_role() = 'company_admin' AND company_id = get_user_company_id())
  WITH CHECK (get_user_role() = 'company_admin' AND company_id = get_user_company_id());
CREATE POLICY financial_incomes_global ON public.financial_incomes
  FOR ALL TO authenticated USING (is_global_admin()) WITH CHECK (is_global_admin());

-- ---------------------------------------------------------------------------
-- GRUPO F - Tabla puente sin company_id propio. Hereda el aislamiento del
-- servicio al que pertenece via scheduled_service_id.
-- El tecnico necesita leerla para ver sus asignaciones.
-- ---------------------------------------------------------------------------
ALTER TABLE public.service_assigned_technicians ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS sat_company_read   ON public.service_assigned_technicians;
DROP POLICY IF EXISTS sat_admin_manage   ON public.service_assigned_technicians;
DROP POLICY IF EXISTS sat_global         ON public.service_assigned_technicians;
CREATE POLICY sat_company_read ON public.service_assigned_technicians
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.scheduled_services s
    WHERE s.id = scheduled_service_id AND s.company_id = get_user_company_id()));
CREATE POLICY sat_admin_manage ON public.service_assigned_technicians
  FOR ALL TO authenticated
  USING (get_user_role() = 'company_admin' AND EXISTS (
    SELECT 1 FROM public.scheduled_services s
    WHERE s.id = scheduled_service_id AND s.company_id = get_user_company_id()))
  WITH CHECK (get_user_role() = 'company_admin' AND EXISTS (
    SELECT 1 FROM public.scheduled_services s
    WHERE s.id = scheduled_service_id AND s.company_id = get_user_company_id()));
CREATE POLICY sat_global ON public.service_assigned_technicians
  FOR ALL TO authenticated USING (is_global_admin()) WITH CHECK (is_global_admin());
