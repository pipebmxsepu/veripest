-- Impide que una empresa quede activa sin suscripcion valida.
--
-- Viene de scripts/prevent-orphaned-active-companies.sql, que nunca se ejecuto:
-- ni la funcion de diagnostico ni el trigger existian en la base. Para un SaaS
-- que cobra por suscripcion, esa es justamente la regla que evita que alguien
-- siga usando el sistema sin pagar.
--
-- NO se incluye el bloque DO de correccion automatica del script original.
-- Ese creaba suscripciones inventando precio (50.000) y plazo (12 meses) para
-- las empresas inconsistentes. Los terminos comerciales los define una persona,
-- no una migracion. Al momento de aplicar esto, la unica empresa existente ya
-- estaba consistente, asi que no habia nada que corregir.

CREATE OR REPLACE FUNCTION public.validate_company_billing_status()
RETURNS TABLE(company_id UUID, company_name TEXT, status TEXT, issue TEXT, recommended_action TEXT)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $fn$
BEGIN
    RETURN QUERY
    SELECT c.id, c.name::TEXT, c.status::TEXT,
        (CASE
            WHEN c.status = 'active' AND c.plan_id IS NULL THEN 'Empresa activa sin plan asignado'
            WHEN c.status = 'active' AND NOT EXISTS(
                SELECT 1 FROM public.company_subscriptions cs
                WHERE cs.company_id = c.id AND cs.status = 'active'
                  AND (cs.end_date IS NULL OR cs.end_date > CURRENT_DATE)
            ) THEN 'Empresa activa sin suscripción activa'
            WHEN c.status = 'trial' AND c.trial_ends_at IS NULL THEN 'Empresa en prueba sin fecha de vencimiento'
            WHEN c.status = 'trial' AND c.trial_ends_at < NOW() THEN 'Empresa en prueba vencida'
            ELSE 'OK'
        END)::TEXT,
        (CASE
            WHEN c.status = 'active' AND c.plan_id IS NULL THEN 'Asignar plan y crear suscripción'
            WHEN c.status = 'active' AND NOT EXISTS(
                SELECT 1 FROM public.company_subscriptions cs
                WHERE cs.company_id = c.id AND cs.status = 'active'
            ) THEN 'Crear suscripción activa'
            WHEN c.status = 'trial' AND c.trial_ends_at IS NULL THEN 'Establecer fecha de vencimiento de prueba'
            WHEN c.status = 'trial' AND c.trial_ends_at < NOW() THEN 'Cambiar a inactivo o activar suscripción'
            ELSE 'Ninguna acción requerida'
        END)::TEXT
    FROM public.companies c
    WHERE c.status IN ('active','trial');
END;
$fn$;

-- Solo global_admin diagnostica el estado comercial de las empresas.
REVOKE EXECUTE ON FUNCTION public.validate_company_billing_status() FROM PUBLIC;
GRANT  EXECUTE ON FUNCTION public.validate_company_billing_status() TO service_role;

CREATE OR REPLACE FUNCTION public.prevent_inconsistent_company_status()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public, pg_temp AS $fn$
BEGIN
    IF NEW.status = 'active' AND (OLD.status IS DISTINCT FROM 'active') THEN
        IF NEW.plan_id IS NULL THEN
            RAISE EXCEPTION 'No se puede activar una empresa sin plan asignado. Asigna un plan primero.';
        END IF;

        IF NOT EXISTS(SELECT 1 FROM public.plans WHERE id = NEW.plan_id AND is_active = true) THEN
            RAISE EXCEPTION 'No se puede activar una empresa con un plan inactivo.';
        END IF;

        IF NOT EXISTS(
            SELECT 1 FROM public.company_subscriptions
            WHERE company_id = NEW.id AND status = 'active'
              AND (end_date IS NULL OR end_date > CURRENT_DATE)
        ) THEN
            RAISE EXCEPTION 'No se puede activar una empresa sin suscripción activa. Crea una suscripción primero.';
        END IF;
    END IF;
    RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS check_company_status_consistency ON public.companies;
CREATE TRIGGER check_company_status_consistency
    BEFORE UPDATE ON public.companies
    FOR EACH ROW EXECUTE FUNCTION public.prevent_inconsistent_company_status();
