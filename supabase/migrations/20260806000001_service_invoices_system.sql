-- Sistema de facturacion y cobranza de servicios.
--
-- Reemplaza a scripts/create-service-invoices-system.sql, que nunca se ejecuto.
-- Se conserva toda su logica (pagos, mora, recordatorios) con tres correcciones:
--
--   1. Una factura ya no pertenece a UN servicio. El script original tenia
--      service_execution_id NOT NULL en la cabecera, lo que hacia imposible
--      emitir una sola factura para varias sedes de un mismo cliente. Ahora
--      la relacion vive en service_invoice_items, una linea por servicio.
--
--   2. Las politicas RLS usaban current_setting('app.current_company_id'),
--      que PostgREST nunca define. Se reescriben con get_user_company_id()
--      e is_global_admin(), el patron que usa el resto de la base.
--
--   3. Se agrega uf_value/uf_date para congelar el tipo de cambio del dia.
--      Sin esto los montos historicos en UF cambiarian cada dia.

-- ---------------------------------------------------------------------------
-- CABECERA
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.service_invoices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE RESTRICT,
    client_id  UUID NOT NULL REFERENCES public.clients(id)   ON DELETE RESTRICT,

    -- El folio lo emite el SII fuera del sistema; aca solo se registra.
    invoice_number VARCHAR(100) NOT NULL,
    invoice_date   DATE NOT NULL,
    due_date       DATE NOT NULL,

    -- Montos tal como aparecen en la factura real. El sistema no los calcula:
    -- muchas empresas "hacen precios" y el total no es la suma de las lineas.
    subtotal     DECIMAL(12,2) NOT NULL DEFAULT 0,
    tax_amount   DECIMAL(12,2) NOT NULL DEFAULT 0,
    total_amount DECIMAL(12,2) NOT NULL,

    currency VARCHAR(10) DEFAULT 'CLP' CHECK (currency IN ('CLP','UF','USD')),
    -- Valor de la UF del dia de emision. Congelado a proposito: si se
    -- recalculara, los reportes historicos cambiarian solos cada dia.
    uf_value DECIMAL(12,4),
    uf_date  DATE,

    status VARCHAR(50) DEFAULT 'pending'
        CHECK (status IN ('pending','paid','overdue','cancelled')),
    days_overdue INTEGER DEFAULT 0,

    notes          TEXT,
    internal_notes TEXT,
    pdf_url        TEXT,
    pdf_filename   VARCHAR(255),

    created_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),

    UNIQUE (company_id, invoice_number)
);

-- ---------------------------------------------------------------------------
-- LINEAS DE DETALLE
--
-- Aca vive la relacion con los servicios. Los tres modos de cobro del rubro
-- se expresan con la misma estructura:
--   por visita     -> 1 factura, 1 linea
--   por sede       -> 1 factura por sede, N lineas de esa sede
--   consolidado    -> 1 factura, N lineas (una por sede, con su monto)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.service_invoice_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE RESTRICT,
    invoice_id UUID NOT NULL REFERENCES public.service_invoices(id) ON DELETE CASCADE,

    service_execution_id UUID REFERENCES public.service_executions(id) ON DELETE RESTRICT,
    scheduled_service_id UUID REFERENCES public.scheduled_services(id) ON DELETE RESTRICT,
    location_id          UUID REFERENCES public.client_locations(id)   ON DELETE SET NULL,

    description TEXT,
    amount DECIMAL(12,2) NOT NULL DEFAULT 0,

    created_at TIMESTAMPTZ DEFAULT NOW(),

    -- Un servicio no puede facturarse dos veces en la misma factura.
    UNIQUE (invoice_id, service_execution_id)
);

-- ---------------------------------------------------------------------------
-- PAGOS (sin cambios respecto del script original)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.service_invoice_payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE RESTRICT,
    invoice_id UUID NOT NULL REFERENCES public.service_invoices(id) ON DELETE CASCADE,

    payment_date DATE NOT NULL,
    amount DECIMAL(12,2) NOT NULL,
    payment_method VARCHAR(50)
        CHECK (payment_method IN ('cash','transfer','check','credit_card','debit_card','other')),
    payment_reference VARCHAR(255),
    notes TEXT,

    recorded_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- RECORDATORIOS (sin cambios respecto del script original)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.service_invoice_reminders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE RESTRICT,
    invoice_id UUID NOT NULL REFERENCES public.service_invoices(id) ON DELETE CASCADE,

    reminder_type VARCHAR(50)
        CHECK (reminder_type IN ('preventive','due_date','overdue_7','overdue_15','overdue_30','manual')),
    channel VARCHAR(50) CHECK (channel IN ('email','whatsapp','sms','phone')),
    sent_to VARCHAR(255),
    sent_at TIMESTAMPTZ DEFAULT NOW(),
    status  VARCHAR(50) DEFAULT 'sent' CHECK (status IN ('sent','delivered','failed','opened')),
    message_content TEXT,

    sent_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- INDICES
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_service_invoices_company        ON public.service_invoices(company_id);
CREATE INDEX IF NOT EXISTS idx_service_invoices_client         ON public.service_invoices(client_id);
CREATE INDEX IF NOT EXISTS idx_service_invoices_status         ON public.service_invoices(status);
CREATE INDEX IF NOT EXISTS idx_service_invoices_due_date       ON public.service_invoices(due_date);
CREATE INDEX IF NOT EXISTS idx_service_invoices_invoice_number ON public.service_invoices(invoice_number);

CREATE INDEX IF NOT EXISTS idx_invoice_items_invoice   ON public.service_invoice_items(invoice_id);
CREATE INDEX IF NOT EXISTS idx_invoice_items_execution ON public.service_invoice_items(service_execution_id);
CREATE INDEX IF NOT EXISTS idx_invoice_items_location  ON public.service_invoice_items(location_id);
CREATE INDEX IF NOT EXISTS idx_invoice_items_company   ON public.service_invoice_items(company_id);

CREATE INDEX IF NOT EXISTS idx_invoice_payments_invoice  ON public.service_invoice_payments(invoice_id);
CREATE INDEX IF NOT EXISTS idx_invoice_payments_company  ON public.service_invoice_payments(company_id);
CREATE INDEX IF NOT EXISTS idx_invoice_reminders_invoice ON public.service_invoice_reminders(invoice_id);
CREATE INDEX IF NOT EXISTS idx_invoice_reminders_company ON public.service_invoice_reminders(company_id);

-- ---------------------------------------------------------------------------
-- TRIGGERS
-- Todas las funciones llevan SET search_path: son SECURITY INVOKER, pero se
-- mantiene el criterio aplicado al resto de la base.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.update_invoice_status_on_payment()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE
    total_paid    DECIMAL(12,2);
    invoice_total DECIMAL(12,2);
BEGIN
    SELECT COALESCE(SUM(amount), 0) INTO total_paid
    FROM public.service_invoice_payments WHERE invoice_id = NEW.invoice_id;

    SELECT total_amount INTO invoice_total
    FROM public.service_invoices WHERE id = NEW.invoice_id;

    IF total_paid >= invoice_total THEN
        UPDATE public.service_invoices
        SET status = 'paid', days_overdue = 0, updated_at = NOW()
        WHERE id = NEW.invoice_id;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_update_invoice_status_on_payment ON public.service_invoice_payments;
CREATE TRIGGER trigger_update_invoice_status_on_payment
    AFTER INSERT ON public.service_invoice_payments
    FOR EACH ROW EXECUTE FUNCTION public.update_invoice_status_on_payment();

CREATE OR REPLACE FUNCTION public.calculate_days_overdue()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
    IF NEW.status IN ('pending','overdue') THEN
        NEW.days_overdue := GREATEST(0, CURRENT_DATE - NEW.due_date);
        IF NEW.days_overdue > 0 AND NEW.status = 'pending' THEN
            NEW.status := 'overdue';
        END IF;
    ELSE
        NEW.days_overdue := 0;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_calculate_days_overdue ON public.service_invoices;
CREATE TRIGGER trigger_calculate_days_overdue
    BEFORE INSERT OR UPDATE ON public.service_invoices
    FOR EACH ROW EXECUTE FUNCTION public.calculate_days_overdue();

CREATE OR REPLACE FUNCTION public.update_service_invoices_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_service_invoices_updated_at ON public.service_invoices;
CREATE TRIGGER trigger_service_invoices_updated_at
    BEFORE UPDATE ON public.service_invoices
    FOR EACH ROW EXECUTE FUNCTION public.update_service_invoices_updated_at();

DROP TRIGGER IF EXISTS trigger_invoice_payments_updated_at ON public.service_invoice_payments;
CREATE TRIGGER trigger_invoice_payments_updated_at
    BEFORE UPDATE ON public.service_invoice_payments
    FOR EACH ROW EXECUTE FUNCTION public.update_service_invoices_updated_at();

-- ---------------------------------------------------------------------------
-- RLS
-- Datos financieros: solo company_admin de la empresa, y global_admin.
-- Los tecnicos no ven facturacion (mismo criterio que financial_incomes).
-- ---------------------------------------------------------------------------
ALTER TABLE public.service_invoices          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_invoice_items     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_invoice_payments  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_invoice_reminders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS service_invoices_admin  ON public.service_invoices;
DROP POLICY IF EXISTS service_invoices_global ON public.service_invoices;
CREATE POLICY service_invoices_admin ON public.service_invoices
  FOR ALL TO authenticated
  USING      (get_user_role() = 'company_admin' AND company_id = get_user_company_id())
  WITH CHECK (get_user_role() = 'company_admin' AND company_id = get_user_company_id());
CREATE POLICY service_invoices_global ON public.service_invoices
  FOR ALL TO authenticated USING (is_global_admin()) WITH CHECK (is_global_admin());

DROP POLICY IF EXISTS service_invoice_items_admin  ON public.service_invoice_items;
DROP POLICY IF EXISTS service_invoice_items_global ON public.service_invoice_items;
CREATE POLICY service_invoice_items_admin ON public.service_invoice_items
  FOR ALL TO authenticated
  USING      (get_user_role() = 'company_admin' AND company_id = get_user_company_id())
  WITH CHECK (get_user_role() = 'company_admin' AND company_id = get_user_company_id());
CREATE POLICY service_invoice_items_global ON public.service_invoice_items
  FOR ALL TO authenticated USING (is_global_admin()) WITH CHECK (is_global_admin());

DROP POLICY IF EXISTS service_invoice_payments_admin  ON public.service_invoice_payments;
DROP POLICY IF EXISTS service_invoice_payments_global ON public.service_invoice_payments;
CREATE POLICY service_invoice_payments_admin ON public.service_invoice_payments
  FOR ALL TO authenticated
  USING      (get_user_role() = 'company_admin' AND company_id = get_user_company_id())
  WITH CHECK (get_user_role() = 'company_admin' AND company_id = get_user_company_id());
CREATE POLICY service_invoice_payments_global ON public.service_invoice_payments
  FOR ALL TO authenticated USING (is_global_admin()) WITH CHECK (is_global_admin());

DROP POLICY IF EXISTS service_invoice_reminders_admin  ON public.service_invoice_reminders;
DROP POLICY IF EXISTS service_invoice_reminders_global ON public.service_invoice_reminders;
CREATE POLICY service_invoice_reminders_admin ON public.service_invoice_reminders
  FOR ALL TO authenticated
  USING      (get_user_role() = 'company_admin' AND company_id = get_user_company_id())
  WITH CHECK (get_user_role() = 'company_admin' AND company_id = get_user_company_id());
CREATE POLICY service_invoice_reminders_global ON public.service_invoice_reminders
  FOR ALL TO authenticated USING (is_global_admin()) WITH CHECK (is_global_admin());
