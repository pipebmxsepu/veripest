-- Rollback de 20260805000002_enable_rls_unprotected_tables.sql
--
-- Deja las 14 tablas exactamente como estaban: RLS apagado, sin politicas.
-- Correr solo si algo se rompe. Vuelve a abrir el agujero de seguridad,
-- asi que es una medida temporal mientras se corrige la politica culpable.

ALTER TABLE public.products                     DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_categories           DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.technician_inventory         DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.financial_expenses           DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.work_orders                  DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.proposals                    DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_services              DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.units_of_measure             DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_statuses             DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_methods              DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_frequencies          DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.technicians                  DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.financial_incomes            DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_assigned_technicians DISABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS units_of_measure_read_all      ON public.units_of_measure;
DROP POLICY IF EXISTS units_of_measure_global_manage ON public.units_of_measure;
DROP POLICY IF EXISTS service_statuses_read_all      ON public.service_statuses;
DROP POLICY IF EXISTS service_statuses_global_manage ON public.service_statuses;
DROP POLICY IF EXISTS payment_methods_company        ON public.payment_methods;
DROP POLICY IF EXISTS payment_methods_global         ON public.payment_methods;
DROP POLICY IF EXISTS service_frequencies_read       ON public.service_frequencies;
DROP POLICY IF EXISTS service_frequencies_manage     ON public.service_frequencies;
DROP POLICY IF EXISTS service_frequencies_global     ON public.service_frequencies;
DROP POLICY IF EXISTS technicians_company_read       ON public.technicians;
DROP POLICY IF EXISTS technicians_admin_manage       ON public.technicians;
DROP POLICY IF EXISTS technicians_global             ON public.technicians;
DROP POLICY IF EXISTS financial_incomes_admin        ON public.financial_incomes;
DROP POLICY IF EXISTS financial_incomes_global       ON public.financial_incomes;
DROP POLICY IF EXISTS sat_company_read               ON public.service_assigned_technicians;
DROP POLICY IF EXISTS sat_admin_manage               ON public.service_assigned_technicians;
DROP POLICY IF EXISTS sat_global                     ON public.service_assigned_technicians;
