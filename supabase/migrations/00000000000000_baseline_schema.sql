-- ESQUEMA BASE DE VERIPEST
--
-- Generado por introspeccion del proyecto Supabase bamvucugcbncdibimbqv el
-- 2026-08-06, cuando ya estaban aplicadas las migraciones de RLS y facturacion.
--
-- Por que existe este archivo: hasta ahora el esquema se construyo pegando SQL
-- a mano en el editor de Supabase. La auditoria de scripts/historico/ mostro que
-- 6 tablas existian en la base sin que ningun script las creara, entre ellas
-- companies, la raiz del modelo multi-tenant. El repositorio no podia
-- reconstruir la base de datos. Este archivo cierra ese hueco.
--
-- Es el punto de partida: las migraciones con fecha posterior se aplican encima.
-- No se ejecuta sobre la base actual (ya esta en este estado); sirve para
-- levantar un entorno nuevo desde cero.
--
-- No incluye datos, solo estructura. Tampoco incluye los esquemas auth y storage,
-- que Supabase provisiona por su cuenta.

-- =========== TABLAS ===========

CREATE TABLE IF NOT EXISTS public.attendance_corrections (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    record_id uuid NOT NULL,
    corrected_by uuid NOT NULL,
    original_value timestamp with time zone NOT NULL,
    corrected_value timestamp with time zone NOT NULL,
    reason text NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT attendance_corrections_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.chilean_holidays (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    holiday_date date NOT NULL,
    holiday_name text NOT NULL,
    is_recurring boolean DEFAULT false,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT chilean_holidays_pkey PRIMARY KEY (id),
    CONSTRAINT chilean_holidays_holiday_date_key UNIQUE (holiday_date)
);

CREATE TABLE IF NOT EXISTS public.client_documents (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    client_id uuid NOT NULL,
    document_name character varying(255) NOT NULL,
    document_type character varying(100),
    document_url text NOT NULL,
    uploaded_by uuid,
    uploaded_at timestamp with time zone DEFAULT now(),
    CONSTRAINT client_documents_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.client_location_areas (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    location_id uuid NOT NULL,
    area_name character varying(255) NOT NULL,
    area_description text,
    display_order integer DEFAULT 0,
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    CONSTRAINT client_location_areas_pkey PRIMARY KEY (id),
    CONSTRAINT client_location_areas_location_id_area_name_key UNIQUE (location_id, area_name)
);

CREATE TABLE IF NOT EXISTS public.client_location_contacts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    location_id uuid NOT NULL,
    contact_name character varying(255) NOT NULL,
    contact_position character varying(100),
    contact_phone character varying(50),
    contact_email character varying(255),
    is_primary boolean DEFAULT false,
    can_sign_services boolean DEFAULT false,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT client_location_contacts_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.client_location_devices (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    location_id uuid NOT NULL,
    device_type_id uuid NOT NULL,
    device_number character varying(50) NOT NULL,
    device_name character varying(255),
    location_detail text,
    floor_level character varying(50),
    zone character varying(100),
    x_coordinate numeric(10,2),
    y_coordinate numeric(10,2),
    installation_photo_url text,
    location_photo_url text,
    is_active boolean DEFAULT true,
    installation_date date,
    last_inspection_date date,
    notes text,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    service_type_id uuid,
    zone_id uuid,
    correlated_device_id uuid,
    qr_code character varying(100),
    latitude numeric(10,8),
    longitude numeric(11,8),
    gps_accuracy_meters numeric(8,2),
    CONSTRAINT check_location_info CHECK (((zone_id IS NOT NULL) OR (location_detail IS NOT NULL))),
    CONSTRAINT client_location_devices_pkey PRIMARY KEY (id),
    CONSTRAINT client_location_devices_qr_code_key UNIQUE (qr_code)
);

CREATE TABLE IF NOT EXISTS public.client_location_services (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    location_id uuid NOT NULL,
    service_category character varying(50) NOT NULL,
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    zone_id uuid,
    last_service_date date,
    notes text,
    requires_device boolean DEFAULT true,
    CONSTRAINT client_location_services_service_category_check CHECK (((service_category)::text = ANY ((ARRAY['desratizacion'::character varying, 'desinsectacion'::character varying, 'higienizado'::character varying, 'sanitizacion'::character varying, 'control_aves'::character varying, 'exclusion_plagas'::character varying])::text[]))),
    CONSTRAINT client_location_services_pkey PRIMARY KEY (id),
    CONSTRAINT client_location_services_unique UNIQUE (location_id, service_category)
);

CREATE TABLE IF NOT EXISTS public.client_locations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    client_id uuid NOT NULL,
    location_name character varying(255) NOT NULL,
    location_code character varying(50),
    address text NOT NULL,
    city character varying(100),
    region character varying(100),
    contact_person character varying(255),
    contact_phone character varying(50),
    contact_email character varying(255),
    location_type character varying(100),
    square_meters numeric(10,2),
    floors_count integer,
    latitude numeric(10,8),
    longitude numeric(11,8),
    access_instructions text,
    access_schedule text,
    requires_appointment boolean DEFAULT false,
    special_instructions text,
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    billing_currency character varying(10),
    billing_amount numeric(15,2),
    payment_method character varying(50),
    uf_to_clp_rate numeric(15,2),
    billing_amount_clp numeric(15,2),
    reminder_enabled boolean DEFAULT false,
    reminder_days_before integer DEFAULT 7,
    flat_rate_per_visit numeric(12,2) DEFAULT 0,
    billing_frequency character varying(20) DEFAULT 'per_visit'::character varying,
    payment_terms_days integer DEFAULT 30,
    CONSTRAINT client_locations_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.client_service_agreements (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    client_id uuid NOT NULL,
    agreement_name character varying(255) NOT NULL,
    start_date date NOT NULL,
    end_date date,
    services_included text[],
    frequency_description text,
    monthly_value numeric(12,2) NOT NULL,
    contract_pdf_url text,
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    CONSTRAINT client_service_agreements_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.client_services (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    client_id uuid NOT NULL,
    service_type_id uuid NOT NULL,
    unit_count integer DEFAULT 0,
    unit_locations jsonb,
    special_instructions text,
    price_override numeric(10,2),
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT client_services_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.client_types (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid,
    type_name character varying(100) NOT NULL,
    type_code character varying(50) NOT NULL,
    description text,
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    CONSTRAINT client_types_pkey PRIMARY KEY (id),
    CONSTRAINT client_types_company_id_type_code_key UNIQUE (company_id, type_code)
);

CREATE TABLE IF NOT EXISTS public.clients (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    client_name character varying(255) NOT NULL,
    client_type uuid,
    client_rut character varying(20),
    legal_representative character varying(255),
    contact_person character varying(255),
    contact_email character varying(255),
    contact_phone character varying(50),
    contact_position character varying(100),
    address text,
    city character varying(100),
    region character varying(100),
    monthly_contract_value numeric(12,2) DEFAULT 0,
    payment_terms_days integer DEFAULT 30,
    payment_method character varying(50),
    billing_email character varying(255),
    requires_photos boolean DEFAULT false,
    requires_detailed_reports boolean DEFAULT false,
    is_public_entity boolean DEFAULT false,
    is_active boolean DEFAULT true,
    notes text,
    special_instructions text,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    fantasy_name character varying(255),
    service_frequency character varying(50),
    tax_address text,
    property_address text,
    corporate_email character varying(255),
    requester_name character varying(255),
    requester_email character varying(255),
    reminder_enabled boolean DEFAULT false,
    reminder_days_before integer DEFAULT 5,
    billing_currency text,
    billing_amount numeric(10,2),
    client_type_id uuid,
    billing_mode character varying(20) DEFAULT 'per_visit'::character varying NOT NULL,
    CONSTRAINT clients_billing_currency_check CHECK (((billing_currency IS NULL) OR (billing_currency = ANY (ARRAY['UF'::text, 'CLP'::text])))),
    CONSTRAINT clients_billing_mode_check CHECK (((billing_mode)::text = ANY ((ARRAY['per_visit'::character varying, 'per_location'::character varying, 'consolidated'::character varying])::text[]))),
    CONSTRAINT clients_payment_method_check CHECK (((payment_method IS NULL) OR ((payment_method)::text = ANY ((ARRAY['transfer'::character varying, 'check'::character varying, 'cash'::character varying, 'invoice'::character varying])::text[])))),
    CONSTRAINT clients_service_frequency_check CHECK (((service_frequency IS NULL) OR ((service_frequency)::text = ANY ((ARRAY['monthly'::character varying, 'bimonthly'::character varying, 'quarterly'::character varying, 'four_monthly'::character varying, 'semiannual'::character varying, 'annual'::character varying, 'on_demand'::character varying, 'not_defined'::character varying])::text[])))),
    CONSTRAINT clients_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.companies (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    rut text,
    contact_email text,
    address text,
    status text DEFAULT 'active'::text NOT NULL,
    plan_id uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    razon_social text,
    contact_name text DEFAULT ''::text NOT NULL,
    contact_phone text DEFAULT ''::text NOT NULL,
    region text DEFAULT ''::text NOT NULL,
    city text DEFAULT ''::text NOT NULL,
    legal_representative text DEFAULT ''::text NOT NULL,
    legal_representative_rut text DEFAULT ''::text NOT NULL,
    company_size text,
    industry_focus text,
    service_areas text[],
    billing_email text,
    website text,
    notes text,
    trial_ends_at timestamp with time zone,
    updated_at timestamp with time zone DEFAULT now(),
    CONSTRAINT companies_company_size_check CHECK ((company_size = ANY (ARRAY['micro'::text, 'pequeña'::text, 'mediana'::text, 'grande'::text]))),
    CONSTRAINT companies_industry_focus_check CHECK ((industry_focus = ANY (ARRAY['residencial'::text, 'comercial'::text, 'industrial'::text, 'mixto'::text]))),
    CONSTRAINT companies_status_check CHECK ((status = ANY (ARRAY['active'::text, 'suspended'::text, 'inactive'::text, 'trial'::text]))),
    CONSTRAINT companies_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.company_subscriptions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid,
    plan_id uuid,
    monthly_price numeric(10,2) NOT NULL,
    yearly_price numeric(10,2),
    setup_fee numeric(10,2) DEFAULT 0,
    discount_percentage numeric(5,2) DEFAULT 0,
    discount_reason text,
    start_date date DEFAULT CURRENT_DATE NOT NULL,
    end_date date,
    next_billing_date date NOT NULL,
    status text DEFAULT 'active'::text,
    notes text,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    CONSTRAINT company_subscriptions_status_check CHECK ((status = ANY (ARRAY['active'::text, 'paused'::text, 'cancelled'::text]))),
    CONSTRAINT company_subscriptions_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.custom_reports (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name character varying(255) NOT NULL,
    description text,
    report_type character varying(50) NOT NULL,
    query_config jsonb NOT NULL,
    chart_config jsonb,
    filters jsonb,
    is_public boolean DEFAULT false,
    created_by uuid,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT custom_reports_report_type_check CHECK (((report_type)::text = ANY ((ARRAY['financial'::character varying, 'operational'::character varying, 'user_activity'::character varying, 'support'::character varying, 'custom'::character varying])::text[]))),
    CONSTRAINT custom_reports_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.device_inspection_gps (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    device_inspection_id uuid NOT NULL,
    technician_latitude numeric(10,8) NOT NULL,
    technician_longitude numeric(11,8) NOT NULL,
    gps_accuracy_meters numeric(8,2),
    distance_from_location_meters numeric(10,2),
    distance_from_device_meters numeric(10,2),
    is_within_acceptable_range boolean DEFAULT true,
    captured_at timestamp with time zone DEFAULT now(),
    device_user_agent text,
    gps_anomaly boolean DEFAULT false,
    anomaly_reason text,
    CONSTRAINT device_inspection_gps_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.device_inspections (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    service_execution_id uuid NOT NULL,
    device_id uuid NOT NULL,
    inspection_date timestamp with time zone DEFAULT now(),
    status character varying(50) NOT NULL,
    custom_data jsonb,
    actions_taken text[],
    photo_before text,
    photo_after text,
    observations text,
    created_at timestamp with time zone DEFAULT now(),
    scan_latitude numeric(10,8),
    scan_longitude numeric(11,8),
    scan_accuracy numeric(10,2),
    scan_timestamp timestamp with time zone,
    qr_scanned boolean DEFAULT false,
    qr_code_scanned character varying(100),
    distance_from_location numeric(10,2),
    device_photos text[],
    photos_count integer DEFAULT 0,
    minimum_photos_required integer DEFAULT 1,
    units_consumed integer DEFAULT 0,
    bait_grams_used integer DEFAULT 0,
    CONSTRAINT device_inspections_status_check CHECK (((status)::text = ANY ((ARRAY['ok'::character varying, 'needs_attention'::character varying, 'needs_replacement'::character varying, 'removed'::character varying, 'relocated'::character varying])::text[]))),
    CONSTRAINT device_inspections_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.device_type_custom_fields (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    device_type_id uuid NOT NULL,
    field_name character varying(100) NOT NULL,
    field_label character varying(255) NOT NULL,
    field_type character varying(50) NOT NULL,
    field_options text[],
    is_required boolean DEFAULT false,
    default_value text,
    display_order integer DEFAULT 0,
    created_at timestamp with time zone DEFAULT now(),
    conditional_on character varying,
    conditional_value character varying,
    auto_trigger character varying,
    display_group character varying,
    input_hint character varying,
    CONSTRAINT device_type_custom_fields_field_type_check CHECK (((field_type)::text = ANY ((ARRAY['text'::character varying, 'number'::character varying, 'boolean'::character varying, 'select'::character varying, 'multiselect'::character varying, 'date'::character varying, 'photo'::character varying])::text[]))),
    CONSTRAINT device_type_custom_fields_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.device_type_products (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    device_type_id uuid NOT NULL,
    product_id uuid NOT NULL,
    typical_quantity_per_service numeric(10,3) DEFAULT 1 NOT NULL,
    unit character varying(20) DEFAULT 'unit'::character varying NOT NULL,
    is_primary boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT device_type_products_pkey PRIMARY KEY (id),
    CONSTRAINT device_type_products_device_type_id_product_id_key UNIQUE (device_type_id, product_id)
);

CREATE TABLE IF NOT EXISTS public.device_types (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid,
    service_category character varying(50) NOT NULL,
    name character varying(255) NOT NULL,
    description text,
    icon_name character varying(100),
    requires_bait boolean DEFAULT false,
    requires_product_application boolean DEFAULT false,
    requires_inspection_only boolean DEFAULT false,
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    CONSTRAINT device_types_service_category_check CHECK (((service_category)::text = ANY ((ARRAY['desratizacion'::character varying, 'desinsectacion'::character varying, 'control_aves'::character varying, 'higienizado'::character varying, 'sanitizacion'::character varying, 'exclusion_plagas'::character varying])::text[]))),
    CONSTRAINT device_types_pkey PRIMARY KEY (id),
    CONSTRAINT device_types_company_id_service_category_name_key UNIQUE (company_id, service_category, name)
);

CREATE TABLE IF NOT EXISTS public.expense_categories (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    category_name character varying(100) NOT NULL,
    category_code character varying(50) NOT NULL,
    description text,
    updates_inventory boolean DEFAULT false,
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    expense_type character varying(20) DEFAULT 'indirect'::character varying,
    CONSTRAINT expense_categories_expense_type_check CHECK (((expense_type)::text = ANY ((ARRAY['direct'::character varying, 'indirect'::character varying])::text[]))),
    CONSTRAINT expense_categories_pkey PRIMARY KEY (id),
    CONSTRAINT expense_categories_company_id_category_code_key UNIQUE (company_id, category_code)
);

CREATE TABLE IF NOT EXISTS public.expense_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    expense_id uuid NOT NULL,
    product_id uuid,
    item_description character varying(255) NOT NULL,
    quantity numeric(10,2) NOT NULL,
    unit_price numeric(10,2) NOT NULL,
    subtotal numeric(12,2) NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    purchase_unit character varying,
    content_per_unit numeric,
    quantity_purchased numeric,
    total_to_inventory numeric,
    storage_unit character varying,
    company_id uuid,
    CONSTRAINT expense_items_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.expenses (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    category_id uuid NOT NULL,
    supplier_id uuid,
    expense_number character varying(50),
    invoice_number character varying(100),
    invoice_date date,
    due_date date,
    payment_date date,
    total_amount numeric(12,2) DEFAULT 0 NOT NULL,
    payment_method character varying(50),
    payment_status character varying(20) DEFAULT 'pending'::character varying,
    notes text,
    invoice_document_url text,
    payment_receipt_url text,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    CONSTRAINT valid_payment_status CHECK (((payment_status)::text = ANY ((ARRAY['pending'::character varying, 'paid'::character varying, 'overdue'::character varying, 'cancelled'::character varying])::text[]))),
    CONSTRAINT expenses_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.financial_expenses (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    category_id uuid NOT NULL,
    amount numeric(10,2) NOT NULL,
    description text NOT NULL,
    expense_date date DEFAULT CURRENT_DATE,
    supplier_name text,
    supplier_rut text,
    receipt_url text,
    updates_inventory boolean DEFAULT false,
    inventory_items jsonb,
    created_at timestamp with time zone DEFAULT now(),
    created_by uuid,
    CONSTRAINT financial_expenses_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.financial_incomes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    work_order_id uuid,
    client_id uuid NOT NULL,
    amount numeric(10,2) NOT NULL,
    payment_method text,
    payment_status text DEFAULT 'pending'::text,
    payment_date date,
    due_date date,
    invoice_number text,
    invoice_url text,
    description text,
    created_at timestamp with time zone DEFAULT now(),
    created_by uuid,
    document_type text DEFAULT 'factura'::text,
    payment_reference text,
    receipt_url text,
    CONSTRAINT financial_incomes_payment_status_check CHECK ((payment_status = ANY (ARRAY['pending'::text, 'paid'::text, 'overdue'::text]))),
    CONSTRAINT financial_incomes_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.gps_anomalies (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    service_execution_id uuid NOT NULL,
    technician_id uuid NOT NULL,
    anomaly_type character varying(50) NOT NULL,
    severity character varying(20) NOT NULL,
    anomaly_description text NOT NULL,
    anomaly_data jsonb,
    is_resolved boolean DEFAULT false,
    resolved_at timestamp with time zone,
    resolved_by uuid,
    resolution_notes text,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT gps_anomalies_anomaly_type_check CHECK (((anomaly_type)::text = ANY ((ARRAY['too_far_from_location'::character varying, 'too_far_from_device'::character varying, 'impossible_movement'::character varying, 'no_gps_data'::character varying, 'poor_gps_accuracy'::character varying, 'device_not_inspected_onsite'::character varying])::text[]))),
    CONSTRAINT gps_anomalies_severity_check CHECK (((severity)::text = ANY ((ARRAY['low'::character varying, 'medium'::character varying, 'high'::character varying, 'critical'::character varying])::text[]))),
    CONSTRAINT gps_anomalies_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.inspection_verification_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    device_inspection_id uuid,
    technician_id uuid,
    qr_code_scanned character varying(100),
    expected_qr_code character varying(100),
    qr_match boolean,
    latitude numeric(10,8),
    longitude numeric(11,8),
    accuracy numeric(10,2),
    expected_latitude numeric(10,8),
    expected_longitude numeric(11,8),
    distance_meters numeric(10,2),
    within_radius boolean,
    verification_status character varying(20),
    device_info text,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT inspection_verification_logs_verification_status_check CHECK (((verification_status)::text = ANY ((ARRAY['valid'::character varying, 'invalid_qr'::character varying, 'out_of_range'::character varying, 'no_gps'::character varying, 'suspicious'::character varying])::text[]))),
    CONSTRAINT inspection_verification_logs_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.integration_settings (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    provider character varying(50) NOT NULL,
    config jsonb NOT NULL,
    is_active boolean DEFAULT true,
    is_test_mode boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    CONSTRAINT integration_settings_pkey PRIMARY KEY (id),
    CONSTRAINT integration_settings_provider_key UNIQUE (provider)
);

CREATE TABLE IF NOT EXISTS public.inventory_alerts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    product_id uuid NOT NULL,
    alert_type character varying(50) NOT NULL,
    alert_message text NOT NULL,
    severity character varying(20) NOT NULL,
    is_resolved boolean DEFAULT false,
    resolved_at timestamp with time zone,
    resolved_by uuid,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT inventory_alerts_alert_type_check CHECK (((alert_type)::text = ANY ((ARRAY['low_stock'::character varying, 'out_of_stock'::character varying, 'expiring_soon'::character varying, 'expired'::character varying])::text[]))),
    CONSTRAINT inventory_alerts_severity_check CHECK (((severity)::text = ANY ((ARRAY['info'::character varying, 'warning'::character varying, 'critical'::character varying])::text[]))),
    CONSTRAINT inventory_alerts_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.inventory_movements (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    product_id uuid NOT NULL,
    movement_type character varying(50) NOT NULL,
    quantity numeric(12,3) NOT NULL,
    unit_cost numeric(12,4) DEFAULT 0,
    reference_type character varying(50),
    reference_id uuid,
    stock_after numeric(12,3) NOT NULL,
    performed_by uuid,
    notes text,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT inventory_movements_movement_type_check CHECK (((movement_type)::text = ANY ((ARRAY['purchase'::character varying, 'transfer_out'::character varying, 'transfer_in'::character varying, 'adjustment'::character varying, 'waste'::character varying, 'return_to_supplier'::character varying])::text[]))),
    CONSTRAINT inventory_movements_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.inventory_products (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    name character varying(255) NOT NULL,
    internal_code character varying(100),
    brand character varying(255),
    isp_registry character varying(100),
    sag_registry character varying(100),
    active_ingredient text,
    concentration character varying(100),
    toxicity_level integer,
    storage_unit character varying(20) NOT NULL,
    application_unit character varying(20) NOT NULL,
    conversion_factor numeric(10,4) DEFAULT 1,
    main_warehouse_stock numeric(12,3) DEFAULT 0,
    minimum_stock numeric(12,3) DEFAULT 0,
    average_cost_per_unit numeric(12,4) DEFAULT 0,
    low_stock_alert boolean DEFAULT false,
    requires_reorder boolean DEFAULT false,
    is_active boolean DEFAULT true,
    description text,
    safety_instructions text,
    storage_conditions text,
    expiration_months integer,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    service_category character varying(100),
    CONSTRAINT inventory_products_application_unit_check CHECK (((application_unit)::text = ANY ((ARRAY['gr'::character varying, 'ml'::character varying, 'unit'::character varying])::text[]))),
    CONSTRAINT inventory_products_storage_unit_check CHECK (((storage_unit)::text = ANY ((ARRAY['kg'::character varying, 'lt'::character varying, 'ml'::character varying, 'gr'::character varying, 'unit'::character varying])::text[]))),
    CONSTRAINT inventory_products_toxicity_level_check CHECK (((toxicity_level >= 1) AND (toxicity_level <= 4))),
    CONSTRAINT inventory_products_pkey PRIMARY KEY (id),
    CONSTRAINT inventory_products_company_id_name_key UNIQUE (company_id, name)
);

CREATE TABLE IF NOT EXISTS public.invoices (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid,
    subscription_id uuid,
    invoice_number text,
    amount numeric(10,2) NOT NULL,
    tax_amount numeric(10,2) DEFAULT 0,
    total_amount numeric(10,2) NOT NULL,
    period_start date NOT NULL,
    period_end date NOT NULL,
    issue_date date DEFAULT CURRENT_DATE NOT NULL,
    due_date date NOT NULL,
    paid_date date,
    sii_pdf_url text,
    sii_pdf_filename text,
    status text DEFAULT 'pending'::text,
    notes text,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    CONSTRAINT invoices_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'paid'::text, 'overdue'::text, 'cancelled'::text]))),
    CONSTRAINT invoices_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.location_zones (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid,
    location_id uuid,
    name character varying(255) NOT NULL,
    description text,
    is_global boolean DEFAULT false,
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    CONSTRAINT location_zones_pkey PRIMARY KEY (id),
    CONSTRAINT location_zones_location_id_name_key UNIQUE (location_id, name)
);

CREATE TABLE IF NOT EXISTS public.notification_templates (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name character varying(100) NOT NULL,
    type character varying(50) NOT NULL,
    category character varying(50) NOT NULL,
    subject character varying(200),
    content text NOT NULL,
    variables text,
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    CONSTRAINT notification_templates_pkey PRIMARY KEY (id),
    CONSTRAINT notification_templates_name_type_key UNIQUE (name, type),
    CONSTRAINT notification_templates_name_unique UNIQUE (name)
);

CREATE TABLE IF NOT EXISTS public.payment_methods (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name character varying(100) NOT NULL,
    code character varying(50) NOT NULL,
    description text,
    is_active boolean DEFAULT true,
    sort_order integer DEFAULT 0,
    company_id uuid,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT payment_methods_pkey PRIMARY KEY (id),
    CONSTRAINT payment_methods_code_key UNIQUE (code)
);

CREATE TABLE IF NOT EXISTS public.permission_requests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    technician_id uuid NOT NULL,
    company_id uuid NOT NULL,
    permission_type text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    permission_date date,
    start_time time without time zone,
    end_time time without time zone,
    start_date date,
    end_date date,
    total_days integer DEFAULT 0,
    reason text NOT NULL,
    admin_notes text,
    approved_by uuid,
    reviewed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    CONSTRAINT permission_requests_permission_type_check CHECK ((permission_type = ANY (ARRAY['half_day'::text, 'full_day'::text, 'vacation'::text]))),
    CONSTRAINT permission_requests_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text]))),
    CONSTRAINT permission_requests_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.plans (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    description text,
    suggested_price numeric(10,2),
    billing_cycle text DEFAULT 'monthly'::text,
    features jsonb DEFAULT '[]'::jsonb,
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    limits jsonb,
    CONSTRAINT plans_billing_cycle_check CHECK ((billing_cycle = ANY (ARRAY['monthly'::text, 'yearly'::text]))),
    CONSTRAINT plans_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.product_categories (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    name text NOT NULL,
    description text,
    is_chemical boolean DEFAULT false,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT product_categories_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.product_purchases (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    expense_id uuid NOT NULL,
    product_id uuid NOT NULL,
    quantity_purchased numeric(12,3) NOT NULL,
    unit_price numeric(12,4) NOT NULL,
    total_cost numeric(12,2) DEFAULT (quantity_purchased * unit_price),
    batch_number character varying(100),
    expiration_date date,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT product_purchases_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.products (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    category_id uuid,
    name text NOT NULL,
    brand text,
    description text,
    sku text,
    unit_of_measure text DEFAULT 'unidad'::text,
    cost_price numeric(10,2) DEFAULT 0,
    sale_price numeric(10,2) DEFAULT 0,
    main_warehouse_stock numeric(10,3) DEFAULT 0,
    min_stock_alert numeric(10,3) DEFAULT 0,
    active_ingredient text,
    concentration text,
    safety_sheet_url text,
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    CONSTRAINT products_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.proposals (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    prospect_name text NOT NULL,
    prospect_rut text,
    prospect_email text,
    prospect_phone text,
    prospect_address text,
    services_proposed jsonb NOT NULL,
    total_monthly_fee numeric(10,2) NOT NULL,
    proposal_date date DEFAULT CURRENT_DATE,
    valid_until date,
    status text DEFAULT 'pending'::text,
    notes text,
    converted_to_client_id uuid,
    converted_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now(),
    created_by uuid,
    CONSTRAINT proposals_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'accepted'::text, 'rejected'::text, 'expired'::text]))),
    CONSTRAINT proposals_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.report_history (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    scheduled_report_id uuid,
    report_id uuid,
    sent_to jsonb NOT NULL,
    sent_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    status character varying(20) DEFAULT 'sent'::character varying,
    error_message text,
    file_url text,
    CONSTRAINT report_history_status_check CHECK (((status)::text = ANY ((ARRAY['sent'::character varying, 'failed'::character varying, 'pending'::character varying])::text[]))),
    CONSTRAINT report_history_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.route_locations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    route_id uuid NOT NULL,
    location_id uuid NOT NULL,
    visit_order integer DEFAULT 0 NOT NULL,
    estimated_travel_minutes integer DEFAULT 0,
    estimated_service_minutes integer DEFAULT 60,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT route_locations_pkey PRIMARY KEY (id),
    CONSTRAINT route_locations_route_id_location_id_key UNIQUE (route_id, location_id)
);

CREATE TABLE IF NOT EXISTS public.routes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    name character varying(255) NOT NULL,
    description text,
    color character varying(7) DEFAULT '#3b82f6'::character varying NOT NULL,
    day_of_week integer,
    technician_id uuid,
    is_active boolean DEFAULT true NOT NULL,
    optimized_order jsonb,
    total_estimated_minutes integer,
    total_distance_km numeric(10,2),
    last_optimized_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT routes_pkey PRIMARY KEY (id),
    CONSTRAINT routes_company_id_name_key UNIQUE (company_id, name)
);

CREATE TABLE IF NOT EXISTS public.scheduled_reports (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    report_id uuid,
    name character varying(255) NOT NULL,
    schedule_type character varying(20) NOT NULL,
    schedule_config jsonb NOT NULL,
    recipients jsonb NOT NULL,
    last_sent_at timestamp with time zone,
    next_send_at timestamp with time zone,
    is_active boolean DEFAULT true,
    created_by uuid,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT scheduled_reports_schedule_type_check CHECK (((schedule_type)::text = ANY ((ARRAY['daily'::character varying, 'weekly'::character varying, 'monthly'::character varying, 'quarterly'::character varying])::text[]))),
    CONSTRAINT scheduled_reports_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.scheduled_services (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    client_id uuid NOT NULL,
    location_id uuid NOT NULL,
    service_type_id uuid NOT NULL,
    technician_id uuid,
    scheduled_date date NOT NULL,
    scheduled_time time without time zone,
    estimated_duration_minutes integer DEFAULT 120,
    status character varying(50) DEFAULT 'scheduled'::character varying NOT NULL,
    is_recurring boolean DEFAULT false,
    parent_service_id uuid,
    recurrence_instance_number integer DEFAULT 0,
    service_price numeric(12,2) DEFAULT 0,
    additional_costs numeric(12,2) DEFAULT 0,
    special_instructions text,
    admin_notes text,
    cancellation_reason text,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    requires_reminder boolean DEFAULT false,
    reminder_days_before integer DEFAULT 3,
    reminder_status character varying(20) DEFAULT 'pending'::character varying,
    service_categories uuid[] DEFAULT '{}'::uuid[],
    completed_at timestamp with time zone,
    started_at timestamp with time zone,
    route_id uuid,
    time_window_start time without time zone,
    time_window_end time without time zone,
    is_date_locked boolean DEFAULT false NOT NULL,
    CONSTRAINT scheduled_services_reminder_days_before_check CHECK ((reminder_days_before >= 0)),
    CONSTRAINT scheduled_services_reminder_status_check CHECK (((reminder_status)::text = ANY ((ARRAY['pending'::character varying, 'reminded'::character varying, 'confirmed'::character varying, 'cancelled'::character varying])::text[]))),
    CONSTRAINT scheduled_services_status_check CHECK (((status)::text = ANY ((ARRAY['scheduled'::character varying, 'confirmed'::character varying, 'in_progress'::character varying, 'completed'::character varying, 'cancelled'::character varying, 'rescheduled'::character varying, 'pending_validation'::character varying])::text[]))),
    CONSTRAINT scheduled_services_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.service_anomalies (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    service_execution_id uuid,
    technician_id uuid,
    anomaly_type character varying(50),
    severity character varying(20),
    description text,
    device_inspection_id uuid,
    anomaly_data jsonb,
    status character varying(20) DEFAULT 'pending'::character varying,
    reviewed_by uuid,
    reviewed_at timestamp with time zone,
    review_notes text,
    detected_at timestamp with time zone DEFAULT now(),
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT service_anomalies_anomaly_type_check CHECK (((anomaly_type)::text = ANY ((ARRAY['no_gps_movement'::character varying, 'too_fast_inspection'::character varying, 'missing_photos'::character varying, 'out_of_radius'::character varying, 'invalid_qr'::character varying, 'suspicious_pattern'::character varying, 'low_gps_accuracy'::character varying, 'inspection_sequence_anomaly'::character varying])::text[]))),
    CONSTRAINT service_anomalies_severity_check CHECK (((severity)::text = ANY ((ARRAY['low'::character varying, 'medium'::character varying, 'high'::character varying, 'critical'::character varying])::text[]))),
    CONSTRAINT service_anomalies_status_check CHECK (((status)::text = ANY ((ARRAY['pending'::character varying, 'reviewed'::character varying, 'resolved'::character varying, 'false_positive'::character varying])::text[]))),
    CONSTRAINT service_anomalies_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.service_assigned_technicians (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    scheduled_service_id uuid NOT NULL,
    technician_id uuid NOT NULL,
    is_primary boolean DEFAULT false,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT service_assigned_technicians_pkey PRIMARY KEY (id),
    CONSTRAINT service_assigned_technicians_scheduled_service_id_technicia_key UNIQUE (scheduled_service_id, technician_id)
);

CREATE TABLE IF NOT EXISTS public.service_execution_route (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    service_execution_id uuid NOT NULL,
    latitude numeric(10,8) NOT NULL,
    longitude numeric(11,8) NOT NULL,
    accuracy_meters numeric(8,2),
    checkpoint_type character varying(50),
    checkpoint_reference_id uuid,
    captured_at timestamp with time zone DEFAULT now(),
    is_valid_location boolean DEFAULT true,
    validation_notes text,
    CONSTRAINT service_execution_route_checkpoint_type_check CHECK (((checkpoint_type)::text = ANY ((ARRAY['service_start'::character varying, 'device_inspection'::character varying, 'photo_capture'::character varying, 'service_end'::character varying])::text[]))),
    CONSTRAINT service_execution_route_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.service_executions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    scheduled_service_id uuid NOT NULL,
    technician_id uuid NOT NULL,
    started_at timestamp with time zone,
    completed_at timestamp with time zone,
    actual_duration_minutes integer,
    start_latitude numeric(10,8),
    start_longitude numeric(11,8),
    end_latitude numeric(10,8),
    end_longitude numeric(11,8),
    work_description text,
    areas_treated text[],
    techniques_used text[],
    observations text,
    recommendations text,
    before_photos text[],
    during_photos text[],
    after_photos text[],
    client_signature_url text,
    client_name_signed character varying(255),
    client_position character varying(255),
    client_rut character varying(20),
    client_satisfaction_rating integer,
    client_feedback text,
    execution_status character varying(50) DEFAULT 'draft'::character varying,
    validated_by uuid,
    validated_at timestamp with time zone,
    validation_notes text,
    certificate_generated boolean DEFAULT false,
    certificate_url text,
    certificate_number character varying(100),
    certificate_sent_at timestamp with time zone,
    certificate_sent_to character varying(255),
    total_product_cost numeric(12,2) DEFAULT 0,
    payment_status character varying(50) DEFAULT 'pending'::character varying,
    payment_date date,
    payment_reference character varying(255),
    invoice_pdf_url text,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    representative_email character varying,
    CONSTRAINT service_executions_client_satisfaction_rating_check CHECK (((client_satisfaction_rating >= 1) AND (client_satisfaction_rating <= 5))),
    CONSTRAINT service_executions_execution_status_check CHECK (((execution_status)::text = ANY ((ARRAY['draft'::character varying, 'in_progress'::character varying, 'completed'::character varying, 'pending_validation'::character varying, 'validated'::character varying, 'rejected'::character varying])::text[]))),
    CONSTRAINT service_executions_payment_status_check CHECK (((payment_status)::text = ANY ((ARRAY['pending'::character varying, 'paid'::character varying, 'overdue'::character varying])::text[]))),
    CONSTRAINT service_executions_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.service_frequencies (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name character varying(100) NOT NULL,
    code character varying(50) NOT NULL,
    days_interval integer DEFAULT 0 NOT NULL,
    description text,
    is_active boolean DEFAULT true,
    sort_order integer DEFAULT 0,
    company_id uuid,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT service_frequencies_pkey PRIMARY KEY (id),
    CONSTRAINT service_frequencies_code_key UNIQUE (code)
);

CREATE TABLE IF NOT EXISTS public.service_gps_tracking (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    service_execution_id uuid,
    technician_id uuid,
    latitude numeric(10,8) NOT NULL,
    longitude numeric(11,8) NOT NULL,
    accuracy numeric(10,2),
    altitude numeric(10,2),
    speed numeric(10,2),
    heading numeric(10,2),
    "timestamp" timestamp with time zone DEFAULT now(),
    battery_level integer,
    is_moving boolean,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT service_gps_tracking_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.service_invoice_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    invoice_id uuid NOT NULL,
    service_execution_id uuid,
    scheduled_service_id uuid,
    location_id uuid,
    description text,
    amount numeric(12,2) DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT service_invoice_items_pkey PRIMARY KEY (id),
    CONSTRAINT service_invoice_items_invoice_id_service_execution_id_key UNIQUE (invoice_id, service_execution_id)
);

CREATE TABLE IF NOT EXISTS public.service_invoice_payments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    invoice_id uuid NOT NULL,
    payment_date date NOT NULL,
    amount numeric(12,2) NOT NULL,
    payment_method character varying(50),
    payment_reference character varying(255),
    notes text,
    recorded_by uuid,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    CONSTRAINT service_invoice_payments_payment_method_check CHECK (((payment_method)::text = ANY ((ARRAY['cash'::character varying, 'transfer'::character varying, 'check'::character varying, 'credit_card'::character varying, 'debit_card'::character varying, 'other'::character varying])::text[]))),
    CONSTRAINT service_invoice_payments_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.service_invoice_reminders (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    invoice_id uuid NOT NULL,
    reminder_type character varying(50),
    channel character varying(50),
    sent_to character varying(255),
    sent_at timestamp with time zone DEFAULT now(),
    status character varying(50) DEFAULT 'sent'::character varying,
    message_content text,
    sent_by uuid,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT service_invoice_reminders_channel_check CHECK (((channel)::text = ANY ((ARRAY['email'::character varying, 'whatsapp'::character varying, 'sms'::character varying, 'phone'::character varying])::text[]))),
    CONSTRAINT service_invoice_reminders_reminder_type_check CHECK (((reminder_type)::text = ANY ((ARRAY['preventive'::character varying, 'due_date'::character varying, 'overdue_7'::character varying, 'overdue_15'::character varying, 'overdue_30'::character varying, 'manual'::character varying])::text[]))),
    CONSTRAINT service_invoice_reminders_status_check CHECK (((status)::text = ANY ((ARRAY['sent'::character varying, 'delivered'::character varying, 'failed'::character varying, 'opened'::character varying])::text[]))),
    CONSTRAINT service_invoice_reminders_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.service_invoices (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    client_id uuid NOT NULL,
    invoice_number character varying(100) NOT NULL,
    invoice_date date NOT NULL,
    due_date date NOT NULL,
    subtotal numeric(12,2) DEFAULT 0 NOT NULL,
    tax_amount numeric(12,2) DEFAULT 0 NOT NULL,
    total_amount numeric(12,2) NOT NULL,
    currency character varying(10) DEFAULT 'CLP'::character varying,
    uf_value numeric(12,4),
    uf_date date,
    status character varying(50) DEFAULT 'pending'::character varying,
    days_overdue integer DEFAULT 0,
    notes text,
    internal_notes text,
    pdf_url text,
    pdf_filename character varying(255),
    created_by uuid,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    CONSTRAINT service_invoices_currency_check CHECK (((currency)::text = ANY ((ARRAY['CLP'::character varying, 'UF'::character varying, 'USD'::character varying])::text[]))),
    CONSTRAINT service_invoices_status_check CHECK (((status)::text = ANY ((ARRAY['pending'::character varying, 'paid'::character varying, 'overdue'::character varying, 'cancelled'::character varying])::text[]))),
    CONSTRAINT service_invoices_pkey PRIMARY KEY (id),
    CONSTRAINT service_invoices_company_id_invoice_number_key UNIQUE (company_id, invoice_number)
);

CREATE TABLE IF NOT EXISTS public.service_photos (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    service_execution_id uuid,
    photo_url text NOT NULL,
    photo_type text DEFAULT 'general'::text,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT service_photos_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.service_product_usage (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    service_execution_id uuid NOT NULL,
    product_id uuid NOT NULL,
    warehouse_id uuid NOT NULL,
    quantity_used numeric(12,3) NOT NULL,
    quantity_unit character varying(20) NOT NULL,
    quantity_in_storage_unit numeric(12,3),
    unit_cost numeric(12,4),
    total_cost numeric(12,2),
    application_method character varying(255),
    target_pest character varying(255),
    dilution_rate character varying(100),
    application_area text,
    applied_at timestamp with time zone DEFAULT now(),
    stock_deficit boolean DEFAULT false,
    CONSTRAINT service_product_usage_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.service_recurrence_config (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    scheduled_service_id uuid NOT NULL,
    recurrence_type character varying(50) NOT NULL,
    week_of_month integer,
    day_of_week integer,
    interval_value integer DEFAULT 1,
    end_type character varying(50),
    end_date date,
    max_occurrences integer,
    current_occurrence integer DEFAULT 0,
    next_occurrence_date date,
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    CONSTRAINT service_recurrence_config_day_of_week_check CHECK (((day_of_week >= 0) AND (day_of_week <= 6))),
    CONSTRAINT service_recurrence_config_end_type_check CHECK (((end_type)::text = ANY ((ARRAY['never'::character varying, 'after_occurrences'::character varying, 'on_date'::character varying])::text[]))),
    CONSTRAINT service_recurrence_config_recurrence_type_check CHECK (((recurrence_type)::text = ANY ((ARRAY['weekly'::character varying, 'biweekly'::character varying, 'monthly'::character varying, 'quarterly'::character varying, 'yearly'::character varying])::text[]))),
    CONSTRAINT service_recurrence_config_week_of_month_check CHECK (((week_of_month >= 1) AND (week_of_month <= 4))),
    CONSTRAINT service_recurrence_config_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.service_statuses (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name character varying(100) NOT NULL,
    code character varying(50) NOT NULL,
    color character varying(20) DEFAULT '#6B7280'::character varying,
    description text,
    is_active boolean DEFAULT true,
    sort_order integer DEFAULT 0,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT service_statuses_pkey PRIMARY KEY (id),
    CONSTRAINT service_statuses_code_key UNIQUE (code)
);

CREATE TABLE IF NOT EXISTS public.service_types (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    name character varying(255) NOT NULL,
    category character varying(50) NOT NULL,
    description text,
    estimated_duration_minutes integer DEFAULT 120,
    requires_certification boolean DEFAULT false,
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    CONSTRAINT service_types_category_check CHECK (((category)::text = ANY ((ARRAY['desratizacion'::character varying, 'desinsectacion'::character varying, 'control_aves'::character varying, 'higienizado'::character varying, 'sanitizacion'::character varying, 'exclusion_plagas'::character varying])::text[]))),
    CONSTRAINT service_types_pkey PRIMARY KEY (id),
    CONSTRAINT service_types_company_id_name_key UNIQUE (company_id, name)
);

CREATE TABLE IF NOT EXISTS public.stock_requests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    technician_id uuid NOT NULL,
    product_id uuid NOT NULL,
    quantity_requested numeric(12,3) NOT NULL,
    reason text,
    status character varying(20) DEFAULT 'pending'::character varying NOT NULL,
    admin_notes text,
    reviewed_by uuid,
    reviewed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    CONSTRAINT stock_requests_quantity_requested_check CHECK ((quantity_requested > (0)::numeric)),
    CONSTRAINT stock_requests_status_check CHECK (((status)::text = ANY ((ARRAY['pending'::character varying, 'approved'::character varying, 'rejected'::character varying])::text[]))),
    CONSTRAINT stock_requests_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.suppliers (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    supplier_name character varying(255) NOT NULL,
    supplier_rut character varying(20),
    contact_person character varying(255),
    contact_phone character varying(50),
    contact_email character varying(255),
    address text,
    city character varying(100),
    country character varying(100) DEFAULT 'Chile'::character varying,
    payment_terms text,
    notes text,
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    is_complete boolean DEFAULT false,
    CONSTRAINT suppliers_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.support_attachments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    ticket_id uuid,
    response_id uuid,
    file_name character varying(255) NOT NULL,
    file_path character varying(500) NOT NULL,
    file_size integer,
    mime_type character varying(100),
    uploaded_by uuid,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT support_attachments_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.support_ticket_responses (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    ticket_id uuid,
    user_id uuid,
    message text NOT NULL,
    is_internal boolean DEFAULT false,
    created_at timestamp with time zone DEFAULT now(),
    author_name character varying(255),
    author_email character varying(255),
    response_type character varying(50) DEFAULT 'user_response'::character varying,
    attachments jsonb DEFAULT '[]'::jsonb,
    CONSTRAINT check_response_type CHECK (((response_type)::text = ANY ((ARRAY['user_response'::character varying, 'admin_response'::character varying, 'system_note'::character varying])::text[]))),
    CONSTRAINT support_ticket_responses_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.support_tickets (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    ticket_number character varying(20) NOT NULL,
    company_id uuid,
    user_id uuid,
    title character varying(255) NOT NULL,
    description text NOT NULL,
    priority character varying(20) DEFAULT 'medium'::character varying,
    status character varying(20) DEFAULT 'open'::character varying,
    category character varying(50) DEFAULT 'general'::character varying,
    assigned_to uuid,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    resolved_at timestamp with time zone,
    closed_at timestamp with time zone,
    subject character varying(255),
    user_name character varying(255),
    user_email character varying(255),
    company_name character varying(255),
    attachments jsonb DEFAULT '[]'::jsonb,
    metadata jsonb DEFAULT '{}'::jsonb,
    CONSTRAINT check_category CHECK (((category)::text = ANY ((ARRAY['technical'::character varying, 'billing'::character varying, 'general'::character varying, 'feature_request'::character varying, 'bug_report'::character varying, 'account'::character varying, 'integration'::character varying, 'performance'::character varying, 'security'::character varying, 'training'::character varying, 'notifications'::character varying, 'backup'::character varying, 'permissions'::character varying, 'export'::character varying])::text[]))),
    CONSTRAINT check_priority CHECK (((priority)::text = ANY ((ARRAY['low'::character varying, 'medium'::character varying, 'high'::character varying, 'urgent'::character varying, 'critical'::character varying])::text[]))),
    CONSTRAINT check_status CHECK (((status)::text = ANY ((ARRAY['open'::character varying, 'in_progress'::character varying, 'waiting_response'::character varying, 'resolved'::character varying, 'closed'::character varying])::text[]))),
    CONSTRAINT support_tickets_category_check CHECK (((category)::text = ANY ((ARRAY['technical'::character varying, 'billing'::character varying, 'general'::character varying, 'feature_request'::character varying, 'bug_report'::character varying, 'account'::character varying, 'integration'::character varying, 'performance'::character varying, 'security'::character varying, 'training'::character varying, 'notifications'::character varying, 'backup'::character varying, 'permissions'::character varying, 'export'::character varying])::text[]))),
    CONSTRAINT support_tickets_priority_check CHECK (((priority)::text = ANY ((ARRAY['low'::character varying, 'medium'::character varying, 'high'::character varying, 'urgent'::character varying, 'critical'::character varying])::text[]))),
    CONSTRAINT support_tickets_status_check CHECK (((status)::text = ANY ((ARRAY['open'::character varying, 'in_progress'::character varying, 'waiting_response'::character varying, 'resolved'::character varying, 'closed'::character varying])::text[]))),
    CONSTRAINT support_tickets_pkey PRIMARY KEY (id),
    CONSTRAINT support_tickets_ticket_number_key UNIQUE (ticket_number)
);

CREATE TABLE IF NOT EXISTS public.system_metrics (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    metric_type character varying(50) NOT NULL,
    metric_name character varying(100) NOT NULL,
    metric_value numeric NOT NULL,
    metric_data jsonb,
    period_start timestamp with time zone NOT NULL,
    period_end timestamp with time zone NOT NULL,
    calculated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT system_metrics_pkey PRIMARY KEY (id),
    CONSTRAINT system_metrics_metric_type_metric_name_period_start_period__key UNIQUE (metric_type, metric_name, period_start, period_end)
);

CREATE TABLE IF NOT EXISTS public.system_settings (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    category character varying(50) NOT NULL,
    key character varying(100) NOT NULL,
    value text NOT NULL,
    description text,
    is_encrypted boolean DEFAULT false,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    updated_by uuid,
    CONSTRAINT system_settings_pkey PRIMARY KEY (id),
    CONSTRAINT system_settings_category_key_key UNIQUE (category, key),
    CONSTRAINT system_settings_key_unique UNIQUE (key)
);

CREATE TABLE IF NOT EXISTS public.technician_absences (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    technician_id uuid NOT NULL,
    absence_type character varying(50) NOT NULL,
    start_date date NOT NULL,
    end_date date NOT NULL,
    reason text,
    approved_by uuid,
    approved_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT technician_absences_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.technician_availability (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    technician_id uuid NOT NULL,
    day_of_week integer NOT NULL,
    start_time time without time zone NOT NULL,
    end_time time without time zone NOT NULL,
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT technician_availability_day_of_week_check CHECK (((day_of_week >= 0) AND (day_of_week <= 6))),
    CONSTRAINT technician_availability_pkey PRIMARY KEY (id),
    CONSTRAINT technician_availability_technician_id_day_of_week_start_tim_key UNIQUE (technician_id, day_of_week, start_time)
);

CREATE TABLE IF NOT EXISTS public.technician_certifications (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    technician_id uuid NOT NULL,
    specialty_id uuid NOT NULL,
    certification_number character varying(100),
    issued_by character varying(255),
    issue_date date,
    expiry_date date,
    certificate_file_url text,
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    CONSTRAINT technician_certifications_pkey PRIMARY KEY (id),
    CONSTRAINT technician_certifications_technician_id_specialty_id_key UNIQUE (technician_id, specialty_id)
);

CREATE TABLE IF NOT EXISTS public.technician_inventory (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    technician_id uuid NOT NULL,
    product_id uuid NOT NULL,
    current_stock numeric(10,3) DEFAULT 0,
    last_updated timestamp with time zone DEFAULT now(),
    CONSTRAINT technician_inventory_pkey PRIMARY KEY (id),
    CONSTRAINT technician_inventory_technician_id_product_id_key UNIQUE (technician_id, product_id)
);

CREATE TABLE IF NOT EXISTS public.technician_performance (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    technician_id uuid NOT NULL,
    total_services_completed integer DEFAULT 0,
    services_on_time integer DEFAULT 0,
    services_delayed integer DEFAULT 0,
    average_service_duration integer DEFAULT 0,
    client_satisfaction_score numeric(3,2) DEFAULT 0.00,
    quality_issues_count integer DEFAULT 0,
    average_devices_per_hour numeric(5,2) DEFAULT 0.00,
    product_efficiency_score numeric(3,2) DEFAULT 0.00,
    total_revenue_generated numeric(12,2) DEFAULT 0.00,
    average_revenue_per_service numeric(10,2) DEFAULT 0.00,
    period_start date NOT NULL,
    period_end date NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    CONSTRAINT technician_performance_pkey PRIMARY KEY (id),
    CONSTRAINT technician_performance_technician_id_period_start_period_en_key UNIQUE (technician_id, period_start, period_end)
);

CREATE TABLE IF NOT EXISTS public.technician_specialties (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    name character varying(100) NOT NULL,
    description text,
    requires_certification boolean DEFAULT false,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT technician_specialties_pkey PRIMARY KEY (id),
    CONSTRAINT technician_specialties_company_id_name_key UNIQUE (company_id, name)
);

CREATE TABLE IF NOT EXISTS public.technician_warehouse_stock (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    warehouse_id uuid NOT NULL,
    product_id uuid NOT NULL,
    current_stock numeric(12,3) DEFAULT 0,
    last_updated timestamp with time zone DEFAULT now(),
    CONSTRAINT technician_warehouse_stock_pkey PRIMARY KEY (id),
    CONSTRAINT technician_warehouse_stock_warehouse_id_product_id_key UNIQUE (warehouse_id, product_id)
);

CREATE TABLE IF NOT EXISTS public.technician_warehouses (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    technician_id uuid NOT NULL,
    company_id uuid NOT NULL,
    warehouse_name character varying(255) NOT NULL,
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    CONSTRAINT technician_warehouses_pkey PRIMARY KEY (id),
    CONSTRAINT technician_warehouses_technician_id_key UNIQUE (technician_id)
);

CREATE TABLE IF NOT EXISTS public.technicians (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    user_profile_id uuid,
    full_name text NOT NULL,
    rut text NOT NULL,
    phone text,
    email text,
    license_number text,
    vehicle_plate text,
    signature_url text,
    is_active boolean DEFAULT true,
    hire_date date DEFAULT CURRENT_DATE,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    CONSTRAINT technicians_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.time_clock_records (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    technician_id uuid NOT NULL,
    company_id uuid NOT NULL,
    record_type text NOT NULL,
    recorded_at timestamp with time zone DEFAULT now() NOT NULL,
    latitude numeric(10,7),
    longitude numeric(10,7),
    gps_accuracy_meters numeric(8,2),
    recorded_by uuid NOT NULL,
    notes text,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT time_clock_records_record_type_check CHECK ((record_type = ANY (ARRAY['work_start'::text, 'lunch_start'::text, 'lunch_end'::text, 'work_end'::text]))),
    CONSTRAINT time_clock_records_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.units_of_measure (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name character varying(100) NOT NULL,
    code character varying(20) NOT NULL,
    symbol character varying(10),
    description text,
    is_active boolean DEFAULT true,
    sort_order integer DEFAULT 0,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT units_of_measure_pkey PRIMARY KEY (id),
    CONSTRAINT units_of_measure_code_key UNIQUE (code)
);

CREATE TABLE IF NOT EXISTS public.user_profiles (
    id uuid NOT NULL,
    full_name text,
    role text DEFAULT 'technician'::text NOT NULL,
    company_id uuid,
    phone text,
    avatar_url text,
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    signature_url text,
    rut character varying(20),
    max_daily_minutes integer DEFAULT 420,
    CONSTRAINT user_profiles_role_check CHECK ((role = ANY (ARRAY['global_admin'::text, 'company_admin'::text, 'technician'::text]))),
    CONSTRAINT user_profiles_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.warehouse_transfers (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    product_id uuid NOT NULL,
    transfer_type character varying(50) NOT NULL,
    from_warehouse_id uuid,
    to_warehouse_id uuid,
    quantity numeric(12,3) NOT NULL,
    unit_cost numeric(12,4),
    reason text,
    authorized_by uuid,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT warehouse_transfers_transfer_type_check CHECK (((transfer_type)::text = ANY ((ARRAY['main_to_technician'::character varying, 'technician_to_main'::character varying, 'technician_to_technician'::character varying])::text[]))),
    CONSTRAINT warehouse_transfers_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.work_orders (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    client_id uuid NOT NULL,
    technician_id uuid NOT NULL,
    scheduled_date date NOT NULL,
    scheduled_time time without time zone,
    estimated_duration integer DEFAULT 60,
    services_to_perform jsonb NOT NULL,
    status text DEFAULT 'scheduled'::text,
    started_at timestamp with time zone,
    completed_at timestamp with time zone,
    service_report jsonb,
    products_used jsonb,
    client_signature_url text,
    client_representative_name text,
    client_representative_rut text,
    validated_by uuid,
    validated_at timestamp with time zone,
    validation_notes text,
    service_amount numeric(10,2),
    is_paid boolean DEFAULT false,
    payment_date date,
    invoice_url text,
    certificate_sent boolean DEFAULT false,
    certificate_sent_at timestamp with time zone,
    certificate_url text,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    CONSTRAINT work_orders_status_check CHECK ((status = ANY (ARRAY['scheduled'::text, 'in_progress'::text, 'completed'::text, 'cancelled'::text, 'pending_validation'::text]))),
    CONSTRAINT work_orders_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.work_schedules (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    technician_id uuid NOT NULL,
    company_id uuid NOT NULL,
    schedule_name character varying(255) DEFAULT 'Horario estándar'::character varying NOT NULL,
    start_time time without time zone DEFAULT '08:00:00'::time without time zone NOT NULL,
    end_time time without time zone DEFAULT '17:00:00'::time without time zone NOT NULL,
    lunch_start time without time zone DEFAULT '12:00:00'::time without time zone NOT NULL,
    lunch_end time without time zone DEFAULT '13:00:00'::time without time zone NOT NULL,
    work_monday boolean DEFAULT true,
    work_tuesday boolean DEFAULT true,
    work_wednesday boolean DEFAULT true,
    work_thursday boolean DEFAULT true,
    work_friday boolean DEFAULT true,
    work_saturday boolean DEFAULT false,
    work_sunday boolean DEFAULT false,
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    monday_start time without time zone,
    monday_end time without time zone,
    monday_lunch_start time without time zone,
    monday_lunch_end time without time zone,
    tuesday_start time without time zone,
    tuesday_end time without time zone,
    tuesday_lunch_start time without time zone,
    tuesday_lunch_end time without time zone,
    wednesday_start time without time zone,
    wednesday_end time without time zone,
    wednesday_lunch_start time without time zone,
    wednesday_lunch_end time without time zone,
    thursday_start time without time zone,
    thursday_end time without time zone,
    thursday_lunch_start time without time zone,
    thursday_lunch_end time without time zone,
    friday_start time without time zone,
    friday_end time without time zone,
    friday_lunch_start time without time zone,
    friday_lunch_end time without time zone,
    saturday_start time without time zone,
    saturday_end time without time zone,
    saturday_lunch_start time without time zone,
    saturday_lunch_end time without time zone,
    sunday_start time without time zone,
    sunday_end time without time zone,
    sunday_lunch_start time without time zone,
    sunday_lunch_end time without time zone,
    CONSTRAINT work_schedules_pkey PRIMARY KEY (id)
);

-- =========== CLAVES FORANEAS ===========
ALTER TABLE public.invoices ADD CONSTRAINT invoices_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE public.invoices ADD CONSTRAINT invoices_subscription_id_fkey FOREIGN KEY (subscription_id) REFERENCES company_subscriptions(id);
ALTER TABLE public.permission_requests ADD CONSTRAINT permission_requests_approved_by_fkey FOREIGN KEY (approved_by) REFERENCES user_profiles(id);
ALTER TABLE public.permission_requests ADD CONSTRAINT permission_requests_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE public.permission_requests ADD CONSTRAINT permission_requests_technician_id_fkey FOREIGN KEY (technician_id) REFERENCES user_profiles(id) ON DELETE CASCADE;
ALTER TABLE public.time_clock_records ADD CONSTRAINT time_clock_records_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE public.time_clock_records ADD CONSTRAINT time_clock_records_recorded_by_fkey FOREIGN KEY (recorded_by) REFERENCES user_profiles(id);
ALTER TABLE public.time_clock_records ADD CONSTRAINT time_clock_records_technician_id_fkey FOREIGN KEY (technician_id) REFERENCES user_profiles(id) ON DELETE CASCADE;
ALTER TABLE public.attendance_corrections ADD CONSTRAINT attendance_corrections_corrected_by_fkey FOREIGN KEY (corrected_by) REFERENCES user_profiles(id);
ALTER TABLE public.attendance_corrections ADD CONSTRAINT attendance_corrections_record_id_fkey FOREIGN KEY (record_id) REFERENCES time_clock_records(id) ON DELETE CASCADE;
ALTER TABLE public.client_locations ADD CONSTRAINT client_locations_client_id_fkey FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE;
ALTER TABLE public.client_location_areas ADD CONSTRAINT client_location_areas_location_id_fkey FOREIGN KEY (location_id) REFERENCES client_locations(id) ON DELETE CASCADE;
ALTER TABLE public.company_subscriptions ADD CONSTRAINT company_subscriptions_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE public.company_subscriptions ADD CONSTRAINT company_subscriptions_plan_id_fkey FOREIGN KEY (plan_id) REFERENCES plans(id);
ALTER TABLE public.company_subscriptions ADD CONSTRAINT fk_company_subscriptions_plan_id FOREIGN KEY (plan_id) REFERENCES plans(id);
ALTER TABLE public.support_ticket_responses ADD CONSTRAINT support_ticket_responses_ticket_id_fkey FOREIGN KEY (ticket_id) REFERENCES support_tickets(id) ON DELETE CASCADE;
ALTER TABLE public.support_ticket_responses ADD CONSTRAINT support_ticket_responses_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.support_attachments ADD CONSTRAINT support_attachments_response_id_fkey FOREIGN KEY (response_id) REFERENCES support_ticket_responses(id) ON DELETE CASCADE;
ALTER TABLE public.support_attachments ADD CONSTRAINT support_attachments_ticket_id_fkey FOREIGN KEY (ticket_id) REFERENCES support_tickets(id) ON DELETE CASCADE;
ALTER TABLE public.support_attachments ADD CONSTRAINT support_attachments_uploaded_by_fkey FOREIGN KEY (uploaded_by) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.service_execution_route ADD CONSTRAINT service_execution_route_service_execution_id_fkey FOREIGN KEY (service_execution_id) REFERENCES service_executions(id) ON DELETE CASCADE;
ALTER TABLE public.support_tickets ADD CONSTRAINT support_tickets_assigned_to_fkey FOREIGN KEY (assigned_to) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.support_tickets ADD CONSTRAINT support_tickets_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE public.support_tickets ADD CONSTRAINT support_tickets_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.gps_anomalies ADD CONSTRAINT gps_anomalies_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE public.gps_anomalies ADD CONSTRAINT gps_anomalies_resolved_by_fkey FOREIGN KEY (resolved_by) REFERENCES user_profiles(id);
ALTER TABLE public.gps_anomalies ADD CONSTRAINT gps_anomalies_service_execution_id_fkey FOREIGN KEY (service_execution_id) REFERENCES service_executions(id) ON DELETE CASCADE;
ALTER TABLE public.gps_anomalies ADD CONSTRAINT gps_anomalies_technician_id_fkey FOREIGN KEY (technician_id) REFERENCES user_profiles(id) ON DELETE CASCADE;
ALTER TABLE public.device_inspection_gps ADD CONSTRAINT device_inspection_gps_device_inspection_id_fkey FOREIGN KEY (device_inspection_id) REFERENCES device_inspections(id) ON DELETE CASCADE;
ALTER TABLE public.user_profiles ADD CONSTRAINT user_profiles_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE SET NULL;
ALTER TABLE public.user_profiles ADD CONSTRAINT user_profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.inspection_verification_logs ADD CONSTRAINT inspection_verification_logs_device_inspection_id_fkey FOREIGN KEY (device_inspection_id) REFERENCES device_inspections(id) ON DELETE CASCADE;
ALTER TABLE public.inspection_verification_logs ADD CONSTRAINT inspection_verification_logs_technician_id_fkey FOREIGN KEY (technician_id) REFERENCES user_profiles(id);
ALTER TABLE public.products ADD CONSTRAINT products_category_id_fkey FOREIGN KEY (category_id) REFERENCES product_categories(id);
ALTER TABLE public.products ADD CONSTRAINT products_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE public.product_categories ADD CONSTRAINT product_categories_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE public.proposals ADD CONSTRAINT proposals_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE public.proposals ADD CONSTRAINT proposals_created_by_fkey FOREIGN KEY (created_by) REFERENCES user_profiles(id);
ALTER TABLE public.technicians ADD CONSTRAINT technicians_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE public.technicians ADD CONSTRAINT technicians_user_profile_id_fkey FOREIGN KEY (user_profile_id) REFERENCES user_profiles(id);
ALTER TABLE public.client_location_services ADD CONSTRAINT client_location_services_location_id_fkey FOREIGN KEY (location_id) REFERENCES client_locations(id) ON DELETE CASCADE;
ALTER TABLE public.client_location_services ADD CONSTRAINT client_location_services_zone_id_fkey FOREIGN KEY (zone_id) REFERENCES location_zones(id) ON DELETE SET NULL;
ALTER TABLE public.technician_inventory ADD CONSTRAINT technician_inventory_product_id_fkey FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE;
ALTER TABLE public.technician_inventory ADD CONSTRAINT technician_inventory_technician_id_fkey FOREIGN KEY (technician_id) REFERENCES technicians(id) ON DELETE CASCADE;
ALTER TABLE public.service_gps_tracking ADD CONSTRAINT service_gps_tracking_service_execution_id_fkey FOREIGN KEY (service_execution_id) REFERENCES service_executions(id) ON DELETE CASCADE;
ALTER TABLE public.service_gps_tracking ADD CONSTRAINT service_gps_tracking_technician_id_fkey FOREIGN KEY (technician_id) REFERENCES user_profiles(id);
ALTER TABLE public.financial_expenses ADD CONSTRAINT financial_expenses_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE public.financial_expenses ADD CONSTRAINT financial_expenses_created_by_fkey FOREIGN KEY (created_by) REFERENCES user_profiles(id);
ALTER TABLE public.work_orders ADD CONSTRAINT work_orders_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE public.work_orders ADD CONSTRAINT work_orders_technician_id_fkey FOREIGN KEY (technician_id) REFERENCES technicians(id) ON DELETE CASCADE;
ALTER TABLE public.work_orders ADD CONSTRAINT work_orders_validated_by_fkey FOREIGN KEY (validated_by) REFERENCES user_profiles(id);
ALTER TABLE public.financial_incomes ADD CONSTRAINT financial_incomes_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE public.financial_incomes ADD CONSTRAINT financial_incomes_created_by_fkey FOREIGN KEY (created_by) REFERENCES user_profiles(id);
ALTER TABLE public.financial_incomes ADD CONSTRAINT financial_incomes_work_order_id_fkey FOREIGN KEY (work_order_id) REFERENCES scheduled_services(id) ON DELETE SET NULL;
ALTER TABLE public.service_assigned_technicians ADD CONSTRAINT service_assigned_technicians_scheduled_service_id_fkey FOREIGN KEY (scheduled_service_id) REFERENCES scheduled_services(id) ON DELETE CASCADE;
ALTER TABLE public.service_assigned_technicians ADD CONSTRAINT service_assigned_technicians_technician_id_fkey FOREIGN KEY (technician_id) REFERENCES user_profiles(id) ON DELETE CASCADE;
ALTER TABLE public.custom_reports ADD CONSTRAINT custom_reports_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);
ALTER TABLE public.scheduled_reports ADD CONSTRAINT scheduled_reports_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);
ALTER TABLE public.scheduled_reports ADD CONSTRAINT scheduled_reports_report_id_fkey FOREIGN KEY (report_id) REFERENCES custom_reports(id) ON DELETE CASCADE;
ALTER TABLE public.report_history ADD CONSTRAINT report_history_report_id_fkey FOREIGN KEY (report_id) REFERENCES custom_reports(id) ON DELETE CASCADE;
ALTER TABLE public.report_history ADD CONSTRAINT report_history_scheduled_report_id_fkey FOREIGN KEY (scheduled_report_id) REFERENCES scheduled_reports(id) ON DELETE CASCADE;
ALTER TABLE public.system_settings ADD CONSTRAINT system_settings_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES auth.users(id);
ALTER TABLE public.service_anomalies ADD CONSTRAINT service_anomalies_device_inspection_id_fkey FOREIGN KEY (device_inspection_id) REFERENCES device_inspections(id) ON DELETE SET NULL;
ALTER TABLE public.service_anomalies ADD CONSTRAINT service_anomalies_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES user_profiles(id);
ALTER TABLE public.service_anomalies ADD CONSTRAINT service_anomalies_service_execution_id_fkey FOREIGN KEY (service_execution_id) REFERENCES service_executions(id) ON DELETE CASCADE;
ALTER TABLE public.service_anomalies ADD CONSTRAINT service_anomalies_technician_id_fkey FOREIGN KEY (technician_id) REFERENCES user_profiles(id);
ALTER TABLE public.technician_specialties ADD CONSTRAINT technician_specialties_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE public.service_frequencies ADD CONSTRAINT service_frequencies_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE public.technician_certifications ADD CONSTRAINT technician_certifications_specialty_id_fkey FOREIGN KEY (specialty_id) REFERENCES technician_specialties(id) ON DELETE CASCADE;
ALTER TABLE public.technician_certifications ADD CONSTRAINT technician_certifications_technician_id_fkey FOREIGN KEY (technician_id) REFERENCES user_profiles(id) ON DELETE CASCADE;
ALTER TABLE public.service_invoices ADD CONSTRAINT service_invoices_client_id_fkey FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE RESTRICT;
ALTER TABLE public.service_invoices ADD CONSTRAINT service_invoices_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE RESTRICT;
ALTER TABLE public.service_invoices ADD CONSTRAINT service_invoices_created_by_fkey FOREIGN KEY (created_by) REFERENCES user_profiles(id) ON DELETE SET NULL;
ALTER TABLE public.service_invoice_items ADD CONSTRAINT service_invoice_items_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE RESTRICT;
ALTER TABLE public.service_invoice_items ADD CONSTRAINT service_invoice_items_invoice_id_fkey FOREIGN KEY (invoice_id) REFERENCES service_invoices(id) ON DELETE CASCADE;
ALTER TABLE public.service_invoice_items ADD CONSTRAINT service_invoice_items_location_id_fkey FOREIGN KEY (location_id) REFERENCES client_locations(id) ON DELETE SET NULL;
ALTER TABLE public.service_invoice_items ADD CONSTRAINT service_invoice_items_scheduled_service_id_fkey FOREIGN KEY (scheduled_service_id) REFERENCES scheduled_services(id) ON DELETE RESTRICT;
ALTER TABLE public.service_invoice_items ADD CONSTRAINT service_invoice_items_service_execution_id_fkey FOREIGN KEY (service_execution_id) REFERENCES service_executions(id) ON DELETE RESTRICT;
ALTER TABLE public.service_invoice_payments ADD CONSTRAINT service_invoice_payments_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE RESTRICT;
ALTER TABLE public.service_invoice_payments ADD CONSTRAINT service_invoice_payments_invoice_id_fkey FOREIGN KEY (invoice_id) REFERENCES service_invoices(id) ON DELETE CASCADE;
ALTER TABLE public.service_invoice_payments ADD CONSTRAINT service_invoice_payments_recorded_by_fkey FOREIGN KEY (recorded_by) REFERENCES user_profiles(id) ON DELETE SET NULL;
ALTER TABLE public.service_invoice_reminders ADD CONSTRAINT service_invoice_reminders_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE RESTRICT;
ALTER TABLE public.service_invoice_reminders ADD CONSTRAINT service_invoice_reminders_invoice_id_fkey FOREIGN KEY (invoice_id) REFERENCES service_invoices(id) ON DELETE CASCADE;
ALTER TABLE public.service_invoice_reminders ADD CONSTRAINT service_invoice_reminders_sent_by_fkey FOREIGN KEY (sent_by) REFERENCES user_profiles(id) ON DELETE SET NULL;
ALTER TABLE public.work_schedules ADD CONSTRAINT work_schedules_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE public.work_schedules ADD CONSTRAINT work_schedules_technician_id_fkey FOREIGN KEY (technician_id) REFERENCES user_profiles(id) ON DELETE CASCADE;
ALTER TABLE public.technician_performance ADD CONSTRAINT technician_performance_technician_id_fkey FOREIGN KEY (technician_id) REFERENCES user_profiles(id) ON DELETE CASCADE;
ALTER TABLE public.technician_availability ADD CONSTRAINT technician_availability_technician_id_fkey FOREIGN KEY (technician_id) REFERENCES user_profiles(id) ON DELETE CASCADE;
ALTER TABLE public.payment_methods ADD CONSTRAINT payment_methods_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE public.technician_absences ADD CONSTRAINT technician_absences_approved_by_fkey FOREIGN KEY (approved_by) REFERENCES user_profiles(id);
ALTER TABLE public.technician_absences ADD CONSTRAINT technician_absences_technician_id_fkey FOREIGN KEY (technician_id) REFERENCES user_profiles(id) ON DELETE CASCADE;
ALTER TABLE public.suppliers ADD CONSTRAINT suppliers_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE public.routes ADD CONSTRAINT routes_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE public.routes ADD CONSTRAINT routes_technician_id_fkey FOREIGN KEY (technician_id) REFERENCES user_profiles(id) ON DELETE SET NULL;
ALTER TABLE public.location_zones ADD CONSTRAINT location_zones_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE public.location_zones ADD CONSTRAINT location_zones_location_id_fkey FOREIGN KEY (location_id) REFERENCES client_locations(id) ON DELETE CASCADE;
ALTER TABLE public.expense_categories ADD CONSTRAINT expense_categories_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE public.route_locations ADD CONSTRAINT route_locations_location_id_fkey FOREIGN KEY (location_id) REFERENCES client_locations(id) ON DELETE CASCADE;
ALTER TABLE public.route_locations ADD CONSTRAINT route_locations_route_id_fkey FOREIGN KEY (route_id) REFERENCES routes(id) ON DELETE CASCADE;
ALTER TABLE public.expenses ADD CONSTRAINT expenses_category_id_fkey FOREIGN KEY (category_id) REFERENCES expense_categories(id) ON DELETE RESTRICT;
ALTER TABLE public.expenses ADD CONSTRAINT expenses_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE public.expenses ADD CONSTRAINT expenses_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.expenses ADD CONSTRAINT expenses_supplier_id_fkey FOREIGN KEY (supplier_id) REFERENCES suppliers(id) ON DELETE SET NULL;
ALTER TABLE public.inventory_products ADD CONSTRAINT inventory_products_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE public.technician_warehouse_stock ADD CONSTRAINT technician_warehouse_stock_product_id_fkey FOREIGN KEY (product_id) REFERENCES inventory_products(id) ON DELETE RESTRICT;
ALTER TABLE public.technician_warehouse_stock ADD CONSTRAINT technician_warehouse_stock_warehouse_id_fkey FOREIGN KEY (warehouse_id) REFERENCES technician_warehouses(id) ON DELETE CASCADE;
ALTER TABLE public.warehouse_transfers ADD CONSTRAINT warehouse_transfers_authorized_by_fkey FOREIGN KEY (authorized_by) REFERENCES user_profiles(id);
ALTER TABLE public.warehouse_transfers ADD CONSTRAINT warehouse_transfers_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE public.warehouse_transfers ADD CONSTRAINT warehouse_transfers_from_warehouse_id_fkey FOREIGN KEY (from_warehouse_id) REFERENCES technician_warehouses(id);
ALTER TABLE public.warehouse_transfers ADD CONSTRAINT warehouse_transfers_product_id_fkey FOREIGN KEY (product_id) REFERENCES inventory_products(id) ON DELETE RESTRICT;
ALTER TABLE public.warehouse_transfers ADD CONSTRAINT warehouse_transfers_to_warehouse_id_fkey FOREIGN KEY (to_warehouse_id) REFERENCES technician_warehouses(id);
ALTER TABLE public.product_purchases ADD CONSTRAINT product_purchases_product_id_fkey FOREIGN KEY (product_id) REFERENCES inventory_products(id) ON DELETE RESTRICT;
ALTER TABLE public.inventory_movements ADD CONSTRAINT inventory_movements_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE public.inventory_movements ADD CONSTRAINT inventory_movements_performed_by_fkey FOREIGN KEY (performed_by) REFERENCES user_profiles(id);
ALTER TABLE public.inventory_movements ADD CONSTRAINT inventory_movements_product_id_fkey FOREIGN KEY (product_id) REFERENCES inventory_products(id) ON DELETE RESTRICT;
ALTER TABLE public.inventory_alerts ADD CONSTRAINT inventory_alerts_product_id_fkey FOREIGN KEY (product_id) REFERENCES inventory_products(id) ON DELETE CASCADE;
ALTER TABLE public.inventory_alerts ADD CONSTRAINT inventory_alerts_resolved_by_fkey FOREIGN KEY (resolved_by) REFERENCES user_profiles(id);
ALTER TABLE public.device_types ADD CONSTRAINT device_types_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE public.service_product_usage ADD CONSTRAINT service_product_usage_product_id_fkey FOREIGN KEY (product_id) REFERENCES inventory_products(id) ON DELETE RESTRICT;
ALTER TABLE public.service_product_usage ADD CONSTRAINT service_product_usage_service_execution_id_fkey FOREIGN KEY (service_execution_id) REFERENCES service_executions(id) ON DELETE CASCADE;
ALTER TABLE public.service_product_usage ADD CONSTRAINT service_product_usage_warehouse_id_fkey FOREIGN KEY (warehouse_id) REFERENCES technician_warehouses(id) ON DELETE RESTRICT;
ALTER TABLE public.service_executions ADD CONSTRAINT service_executions_scheduled_service_id_fkey FOREIGN KEY (scheduled_service_id) REFERENCES scheduled_services(id) ON DELETE CASCADE;
ALTER TABLE public.service_executions ADD CONSTRAINT service_executions_technician_id_fkey FOREIGN KEY (technician_id) REFERENCES user_profiles(id) ON DELETE RESTRICT;
ALTER TABLE public.service_executions ADD CONSTRAINT service_executions_validated_by_fkey FOREIGN KEY (validated_by) REFERENCES user_profiles(id);
ALTER TABLE public.client_location_contacts ADD CONSTRAINT client_location_contacts_location_id_fkey FOREIGN KEY (location_id) REFERENCES client_locations(id) ON DELETE CASCADE;
ALTER TABLE public.client_service_agreements ADD CONSTRAINT client_service_agreements_client_id_fkey FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE;
ALTER TABLE public.client_documents ADD CONSTRAINT client_documents_client_id_fkey FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE;
ALTER TABLE public.client_documents ADD CONSTRAINT client_documents_uploaded_by_fkey FOREIGN KEY (uploaded_by) REFERENCES user_profiles(id);
ALTER TABLE public.service_recurrence_config ADD CONSTRAINT service_recurrence_config_scheduled_service_id_fkey FOREIGN KEY (scheduled_service_id) REFERENCES scheduled_services(id) ON DELETE CASCADE;
ALTER TABLE public.clients ADD CONSTRAINT clients_client_type_id_fkey FOREIGN KEY (client_type_id) REFERENCES client_types(id);
ALTER TABLE public.clients ADD CONSTRAINT clients_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE public.clients ADD CONSTRAINT clients_created_by_fkey FOREIGN KEY (created_by) REFERENCES user_profiles(id);
ALTER TABLE public.clients ADD CONSTRAINT fk_clients_client_type FOREIGN KEY (client_type) REFERENCES client_types(id) ON DELETE SET NULL;
ALTER TABLE public.service_types ADD CONSTRAINT service_types_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE public.client_location_devices ADD CONSTRAINT client_location_devices_correlated_device_id_fkey FOREIGN KEY (correlated_device_id) REFERENCES client_location_devices(id) ON DELETE SET NULL;
ALTER TABLE public.client_location_devices ADD CONSTRAINT client_location_devices_device_type_id_fkey FOREIGN KEY (device_type_id) REFERENCES device_types(id) ON DELETE RESTRICT;
ALTER TABLE public.client_location_devices ADD CONSTRAINT client_location_devices_location_id_fkey FOREIGN KEY (location_id) REFERENCES client_locations(id) ON DELETE CASCADE;
ALTER TABLE public.client_location_devices ADD CONSTRAINT client_location_devices_service_type_id_fkey FOREIGN KEY (service_type_id) REFERENCES service_types(id) ON DELETE RESTRICT;
ALTER TABLE public.client_location_devices ADD CONSTRAINT client_location_devices_zone_id_fkey FOREIGN KEY (zone_id) REFERENCES location_zones(id) ON DELETE SET NULL;
ALTER TABLE public.technician_warehouses ADD CONSTRAINT technician_warehouses_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE public.technician_warehouses ADD CONSTRAINT technician_warehouses_technician_id_fkey FOREIGN KEY (technician_id) REFERENCES user_profiles(id) ON DELETE CASCADE;
ALTER TABLE public.scheduled_services ADD CONSTRAINT scheduled_services_client_id_fkey FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE;
ALTER TABLE public.scheduled_services ADD CONSTRAINT scheduled_services_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE public.scheduled_services ADD CONSTRAINT scheduled_services_created_by_fkey FOREIGN KEY (created_by) REFERENCES user_profiles(id);
ALTER TABLE public.scheduled_services ADD CONSTRAINT scheduled_services_location_id_fkey FOREIGN KEY (location_id) REFERENCES client_locations(id) ON DELETE CASCADE;
ALTER TABLE public.scheduled_services ADD CONSTRAINT scheduled_services_parent_service_id_fkey FOREIGN KEY (parent_service_id) REFERENCES scheduled_services(id) ON DELETE SET NULL;
ALTER TABLE public.scheduled_services ADD CONSTRAINT scheduled_services_route_id_fkey FOREIGN KEY (route_id) REFERENCES routes(id) ON DELETE SET NULL;
ALTER TABLE public.scheduled_services ADD CONSTRAINT scheduled_services_service_type_id_fkey FOREIGN KEY (service_type_id) REFERENCES service_types(id) ON DELETE RESTRICT;
ALTER TABLE public.scheduled_services ADD CONSTRAINT scheduled_services_technician_id_fkey FOREIGN KEY (technician_id) REFERENCES user_profiles(id) ON DELETE SET NULL;
ALTER TABLE public.client_types ADD CONSTRAINT client_types_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE public.expense_items ADD CONSTRAINT expense_items_expense_id_fkey FOREIGN KEY (expense_id) REFERENCES expenses(id) ON DELETE CASCADE;
ALTER TABLE public.expense_items ADD CONSTRAINT expense_items_product_id_fkey FOREIGN KEY (product_id) REFERENCES inventory_products(id) ON DELETE SET NULL;
ALTER TABLE public.stock_requests ADD CONSTRAINT stock_requests_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
ALTER TABLE public.stock_requests ADD CONSTRAINT stock_requests_product_id_fkey FOREIGN KEY (product_id) REFERENCES inventory_products(id) ON DELETE RESTRICT;
ALTER TABLE public.stock_requests ADD CONSTRAINT stock_requests_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES user_profiles(id) ON DELETE SET NULL;
ALTER TABLE public.stock_requests ADD CONSTRAINT stock_requests_technician_id_fkey FOREIGN KEY (technician_id) REFERENCES user_profiles(id) ON DELETE CASCADE;
ALTER TABLE public.service_photos ADD CONSTRAINT service_photos_service_execution_id_fkey FOREIGN KEY (service_execution_id) REFERENCES service_executions(id) ON DELETE CASCADE;
ALTER TABLE public.device_type_custom_fields ADD CONSTRAINT device_type_custom_fields_device_type_id_fkey FOREIGN KEY (device_type_id) REFERENCES device_types(id) ON DELETE CASCADE;
ALTER TABLE public.device_inspections ADD CONSTRAINT device_inspections_device_id_fkey FOREIGN KEY (device_id) REFERENCES client_location_devices(id) ON DELETE RESTRICT;
ALTER TABLE public.device_inspections ADD CONSTRAINT device_inspections_service_execution_id_fkey FOREIGN KEY (service_execution_id) REFERENCES service_executions(id) ON DELETE CASCADE;
ALTER TABLE public.device_type_products ADD CONSTRAINT device_type_products_device_type_id_fkey FOREIGN KEY (device_type_id) REFERENCES device_types(id) ON DELETE CASCADE;
ALTER TABLE public.device_type_products ADD CONSTRAINT device_type_products_product_id_fkey FOREIGN KEY (product_id) REFERENCES inventory_products(id) ON DELETE RESTRICT;

-- =========== INDICES ===========
CREATE INDEX idx_technician_performance_technician ON public.technician_performance USING btree (technician_id);
CREATE INDEX idx_invoice_items_company ON public.service_invoice_items USING btree (company_id);
CREATE INDEX idx_service_executions_payment ON public.service_executions USING btree (payment_status, payment_date);
CREATE INDEX idx_support_tickets_ticket_number ON public.support_tickets USING btree (ticket_number);
CREATE INDEX idx_system_settings_key ON public.system_settings USING btree (key);
CREATE INDEX idx_scheduled_services_reminder_status ON public.scheduled_services USING btree (reminder_status) WHERE (requires_reminder = true);
CREATE INDEX idx_user_profiles_company_id ON public.user_profiles USING btree (company_id);
CREATE INDEX idx_user_profiles_role ON public.user_profiles USING btree (role);
CREATE INDEX idx_technician_certifications_technician ON public.technician_certifications USING btree (technician_id);
CREATE UNIQUE INDEX idx_mv_product_stock_id ON public.mv_product_stock_consolidated USING btree (product_id);
CREATE INDEX idx_invoice_items_invoice ON public.service_invoice_items USING btree (invoice_id);
CREATE INDEX idx_stock_requests_created ON public.stock_requests USING btree (created_at DESC);
CREATE INDEX idx_support_tickets_user_email ON public.support_tickets USING btree (user_email);
CREATE INDEX idx_companies_status ON public.companies USING btree (status);
CREATE INDEX idx_expenses_category ON public.expenses USING btree (category_id);
CREATE INDEX idx_companies_company_size ON public.companies USING btree (company_size);
CREATE INDEX idx_service_assigned_technicians_service ON public.service_assigned_technicians USING btree (scheduled_service_id);
CREATE INDEX idx_financial_incomes_work_order_id ON public.financial_incomes USING btree (work_order_id);
CREATE INDEX idx_permission_requests_technician ON public.permission_requests USING btree (technician_id);
CREATE INDEX idx_service_invoices_company ON public.service_invoices USING btree (company_id);
CREATE INDEX idx_scheduled_services_date ON public.scheduled_services USING btree (company_id, scheduled_date);
CREATE INDEX idx_scheduled_services_route ON public.scheduled_services USING btree (route_id);
CREATE INDEX idx_client_location_services_zone ON public.client_location_services USING btree (zone_id);
CREATE INDEX idx_notification_templates_type ON public.notification_templates USING btree (type);
CREATE INDEX idx_support_attachments_response_id ON public.support_attachments USING btree (response_id);
CREATE INDEX idx_invoices_company_id ON public.invoices USING btree (company_id);
CREATE INDEX idx_permission_requests_status ON public.permission_requests USING btree (status);
CREATE INDEX idx_expenses_due_date ON public.expenses USING btree (due_date);
CREATE INDEX idx_warehouse_transfers_product ON public.warehouse_transfers USING btree (product_id, created_at DESC);
CREATE INDEX idx_technicians_company_id ON public.technicians USING btree (company_id);
CREATE INDEX idx_clients_company ON public.clients USING btree (company_id);
CREATE INDEX idx_support_tickets_assigned_to ON public.support_tickets USING btree (assigned_to);
CREATE INDEX idx_route_locations_location ON public.route_locations USING btree (location_id);
CREATE INDEX idx_location_services_location ON public.client_location_services USING btree (location_id);
CREATE INDEX idx_device_inspections_execution ON public.device_inspections USING btree (service_execution_id);
CREATE INDEX idx_devices_zone ON public.client_location_devices USING btree (zone_id);
CREATE INDEX idx_work_orders_client_id ON public.work_orders USING btree (client_id);
CREATE INDEX idx_support_tickets_created_at ON public.support_tickets USING btree (created_at);
CREATE INDEX idx_custom_reports_type ON public.custom_reports USING btree (report_type);
CREATE INDEX idx_service_executions_service ON public.service_executions USING btree (scheduled_service_id);
CREATE INDEX idx_devices_correlated ON public.client_location_devices USING btree (correlated_device_id);
CREATE INDEX idx_scheduled_services_technician ON public.scheduled_services USING btree (technician_id, scheduled_date);
CREATE INDEX idx_work_orders_company_id ON public.work_orders USING btree (company_id);
CREATE INDEX idx_financial_incomes_company_id ON public.financial_incomes USING btree (company_id);
CREATE INDEX idx_invoices_issue_date ON public.invoices USING btree (issue_date);
CREATE INDEX idx_system_metrics_type_period ON public.system_metrics USING btree (metric_type, period_start, period_end);
CREATE INDEX idx_client_location_devices_service_type ON public.client_location_devices USING btree (service_type_id);
CREATE INDEX idx_verification_logs_date ON public.inspection_verification_logs USING btree (created_at);
CREATE INDEX idx_technician_performance_period ON public.technician_performance USING btree (period_start, period_end);
CREATE INDEX idx_support_ticket_responses_ticket_id ON public.support_ticket_responses USING btree (ticket_id);
CREATE INDEX idx_service_invoices_due_date ON public.service_invoices USING btree (due_date);
CREATE INDEX idx_support_tickets_company_id ON public.support_tickets USING btree (company_id);
CREATE INDEX idx_permission_requests_company ON public.permission_requests USING btree (company_id);
CREATE INDEX idx_gps_anomalies_unresolved ON public.gps_anomalies USING btree (is_resolved) WHERE (is_resolved = false);
CREATE INDEX idx_invoice_items_location ON public.service_invoice_items USING btree (location_id);
CREATE INDEX idx_time_clock_records_technician_date ON public.time_clock_records USING btree (technician_id, recorded_at);
CREATE INDEX idx_warehouse_transfers_date ON public.warehouse_transfers USING btree (created_at DESC);
CREATE INDEX idx_service_route_execution ON public.service_execution_route USING btree (service_execution_id);
CREATE INDEX idx_invoice_reminders_company ON public.service_invoice_reminders USING btree (company_id);
CREATE INDEX idx_expense_items_expense ON public.expense_items USING btree (expense_id);
CREATE INDEX idx_companies_region ON public.companies USING btree (region);
CREATE INDEX idx_support_tickets_category ON public.support_tickets USING btree (category);
CREATE INDEX idx_anomalies_type ON public.service_anomalies USING btree (anomaly_type);
CREATE INDEX idx_work_orders_status ON public.work_orders USING btree (status);
CREATE INDEX idx_expenses_company ON public.expenses USING btree (company_id);
CREATE INDEX idx_technician_certifications_expiry ON public.technician_certifications USING btree (expiry_date);
CREATE INDEX idx_user_profiles_is_active ON public.user_profiles USING btree (is_active);
CREATE INDEX idx_support_responses_ticket_id ON public.support_ticket_responses USING btree (ticket_id);
CREATE INDEX idx_routes_company ON public.routes USING btree (company_id, is_active);
CREATE INDEX idx_service_assigned_technicians_technician ON public.service_assigned_technicians USING btree (technician_id);
CREATE INDEX idx_financial_expenses_company_id ON public.financial_expenses USING btree (company_id);
CREATE INDEX idx_support_tickets_description_search ON public.support_tickets USING gin (to_tsvector('spanish'::regconfig, description));
CREATE INDEX idx_company_subscriptions_company_id ON public.company_subscriptions USING btree (company_id);
CREATE INDEX idx_client_location_services_location ON public.client_location_services USING btree (location_id);
CREATE INDEX idx_suppliers_company ON public.suppliers USING btree (company_id);
CREATE INDEX idx_verification_logs_technician ON public.inspection_verification_logs USING btree (technician_id);
CREATE INDEX idx_gps_tracking_timestamp ON public.service_gps_tracking USING btree ("timestamp");
CREATE INDEX idx_service_product_usage_technician ON public.service_product_usage USING btree (warehouse_id, applied_at DESC);
CREATE INDEX idx_gps_anomalies_service ON public.gps_anomalies USING btree (service_execution_id);
CREATE INDEX idx_gps_tracking_technician ON public.service_gps_tracking USING btree (technician_id);
CREATE INDEX idx_technicians_active ON public.technicians USING btree (is_active);
CREATE INDEX idx_inventory_products_is_active ON public.inventory_products USING btree (is_active) WHERE (is_active = true);
CREATE INDEX idx_client_locations_client ON public.client_locations USING btree (client_id);
CREATE INDEX idx_user_profiles_rut ON public.user_profiles USING btree (company_id, rut) WHERE (rut IS NOT NULL);
CREATE INDEX idx_support_attachments_response ON public.support_attachments USING btree (response_id);
CREATE INDEX idx_invoice_payments_invoice ON public.service_invoice_payments USING btree (invoice_id);
CREATE UNIQUE INDEX client_location_devices_location_id_zone_id_device_number_activ ON public.client_location_devices USING btree (location_id, zone_id, device_number) WHERE ((is_active = true) AND (zone_id IS NOT NULL));
CREATE INDEX idx_device_inspections_device ON public.device_inspections USING btree (device_id);
CREATE INDEX idx_support_ticket_responses_created_at ON public.support_ticket_responses USING btree (created_at);
CREATE INDEX idx_expense_categories_company ON public.expense_categories USING btree (company_id);
CREATE INDEX idx_clients_client_type ON public.clients USING btree (client_type_id);
CREATE INDEX idx_report_history_sent_at ON public.report_history USING btree (sent_at);
CREATE INDEX idx_client_location_devices_correlated ON public.client_location_devices USING btree (correlated_device_id);
CREATE INDEX idx_routes_technician ON public.routes USING btree (technician_id);
CREATE INDEX idx_anomalies_execution ON public.service_anomalies USING btree (service_execution_id);
CREATE INDEX idx_verification_logs_inspection ON public.inspection_verification_logs USING btree (device_inspection_id);
CREATE INDEX idx_service_invoices_client ON public.service_invoices USING btree (client_id);
CREATE INDEX idx_anomalies_status ON public.service_anomalies USING btree (status);
CREATE INDEX idx_services_zone ON public.client_location_services USING btree (zone_id);
CREATE INDEX idx_support_tickets_company_name ON public.support_tickets USING btree (company_name);
CREATE INDEX idx_company_subscriptions_status ON public.company_subscriptions USING btree (status);
CREATE INDEX idx_device_inspection_gps_inspection ON public.device_inspection_gps USING btree (device_inspection_id);
CREATE INDEX idx_work_schedules_technician ON public.work_schedules USING btree (technician_id);
CREATE INDEX idx_client_location_devices_zone ON public.client_location_devices USING btree (zone_id);
CREATE INDEX idx_suppliers_active ON public.suppliers USING btree (is_active);
CREATE INDEX idx_technician_stock_product ON public.technician_warehouse_stock USING btree (product_id, current_stock);
CREATE INDEX idx_route_locations_route ON public.route_locations USING btree (route_id);
CREATE INDEX idx_support_responses_created_at ON public.support_ticket_responses USING btree (created_at);
CREATE INDEX idx_stock_requests_status ON public.stock_requests USING btree (status);
CREATE INDEX idx_client_location_areas_location ON public.client_location_areas USING btree (location_id);
CREATE INDEX idx_anomalies_severity ON public.service_anomalies USING btree (severity);
CREATE INDEX idx_invoice_items_execution ON public.service_invoice_items USING btree (service_execution_id);
CREATE INDEX idx_work_orders_technician_id ON public.work_orders USING btree (technician_id);
CREATE INDEX idx_stock_requests_company ON public.stock_requests USING btree (company_id);
CREATE INDEX idx_time_clock_records_company ON public.time_clock_records USING btree (company_id);
CREATE INDEX idx_technician_certifications_specialty ON public.technician_certifications USING btree (specialty_id);
CREATE INDEX idx_location_zones_global ON public.location_zones USING btree (is_global) WHERE (is_global = true);
CREATE INDEX idx_client_types_active ON public.client_types USING btree (is_active);
CREATE INDEX idx_support_attachments_ticket_id ON public.support_attachments USING btree (ticket_id);
CREATE INDEX idx_integration_settings_provider ON public.integration_settings USING btree (provider);
CREATE INDEX idx_scheduled_reports_active ON public.scheduled_reports USING btree (is_active, next_send_at);
CREATE INDEX idx_support_tickets_title_search ON public.support_tickets USING gin (to_tsvector('spanish'::regconfig, (title)::text));
CREATE INDEX idx_location_zones_company ON public.location_zones USING btree (company_id);
CREATE INDEX idx_invoice_reminders_invoice ON public.service_invoice_reminders USING btree (invoice_id);
CREATE INDEX idx_anomalies_technician ON public.service_anomalies USING btree (technician_id);
CREATE INDEX idx_client_types_company ON public.client_types USING btree (company_id);
CREATE INDEX idx_companies_industry_focus ON public.companies USING btree (industry_focus);
CREATE INDEX idx_invoices_status ON public.invoices USING btree (status);
CREATE INDEX idx_service_product_usage_date ON public.service_product_usage USING btree (applied_at DESC);
CREATE INDEX idx_custom_reports_created_by ON public.custom_reports USING btree (created_by);
CREATE INDEX idx_attendance_corrections_record ON public.attendance_corrections USING btree (record_id);
CREATE INDEX idx_support_tickets_status ON public.support_tickets USING btree (status);
CREATE INDEX idx_device_inspections_status ON public.device_inspections USING btree (status);
CREATE INDEX idx_service_invoices_invoice_number ON public.service_invoices USING btree (invoice_number);
CREATE INDEX idx_expense_items_product ON public.expense_items USING btree (product_id);
CREATE INDEX idx_inventory_movements_type ON public.inventory_movements USING btree (movement_type, created_at DESC);
CREATE INDEX idx_client_services_client_id ON public.client_services USING btree (client_id);
CREATE INDEX idx_inventory_products_service_category ON public.inventory_products USING btree (service_category) WHERE (is_active = true);
CREATE INDEX idx_devices_service_type ON public.client_location_devices USING btree (service_type_id);
CREATE INDEX idx_inventory_movements_product_date ON public.inventory_movements USING btree (product_id, created_at DESC);
CREATE INDEX idx_verification_logs_status ON public.inspection_verification_logs USING btree (verification_status);
CREATE INDEX idx_technician_warehouses_technician ON public.technician_warehouses USING btree (technician_id);
CREATE INDEX idx_expense_categories_code ON public.expense_categories USING btree (category_code);
CREATE INDEX idx_invoice_payments_company ON public.service_invoice_payments USING btree (company_id);
CREATE INDEX idx_gps_tracking_execution ON public.service_gps_tracking USING btree (service_execution_id);
CREATE INDEX idx_service_route_time ON public.service_execution_route USING btree (captured_at);
CREATE INDEX idx_device_type_products_type ON public.device_type_products USING btree (device_type_id);
CREATE INDEX idx_system_settings_category ON public.system_settings USING btree (category);
CREATE INDEX idx_service_invoices_status ON public.service_invoices USING btree (status);
CREATE INDEX idx_products_category ON public.products USING btree (category_id);
CREATE INDEX idx_location_zones_location ON public.location_zones USING btree (location_id);
CREATE INDEX idx_notification_templates_category ON public.notification_templates USING btree (category);
CREATE INDEX idx_support_attachments_ticket ON public.support_attachments USING btree (ticket_id);
CREATE INDEX idx_inventory_products_low_stock ON public.inventory_products USING btree (company_id, low_stock_alert) WHERE (low_stock_alert = true);
CREATE INDEX idx_technician_certifications_active ON public.technician_certifications USING btree (is_active);
CREATE INDEX idx_products_sku ON public.products USING btree (sku);
CREATE INDEX idx_expenses_status ON public.expenses USING btree (payment_status);
CREATE INDEX idx_work_orders_scheduled_date ON public.work_orders USING btree (scheduled_date);
CREATE INDEX idx_device_type_products_product ON public.device_type_products USING btree (product_id);
CREATE INDEX idx_stock_requests_pending ON public.stock_requests USING btree (company_id, status, created_at DESC) WHERE ((status)::text = 'pending'::text);
CREATE INDEX idx_expense_categories_type ON public.expense_categories USING btree (expense_type);
CREATE INDEX idx_support_tickets_priority ON public.support_tickets USING btree (priority);
CREATE INDEX idx_expenses_supplier ON public.expenses USING btree (supplier_id);
CREATE INDEX idx_notification_templates_active ON public.notification_templates USING btree (is_active);
CREATE INDEX idx_products_company_id ON public.products USING btree (company_id);
CREATE INDEX idx_inventory_products_company ON public.inventory_products USING btree (company_id);
CREATE INDEX idx_invoices_due_date ON public.invoices USING btree (due_date);
CREATE INDEX idx_inventory_alerts_pending ON public.inventory_alerts USING btree (is_resolved, created_at DESC) WHERE (is_resolved = false);
CREATE INDEX idx_technician_availability_day ON public.technician_availability USING btree (day_of_week);
CREATE INDEX idx_technician_availability_technician ON public.technician_availability USING btree (technician_id);
CREATE INDEX idx_stock_requests_technician ON public.stock_requests USING btree (technician_id);
CREATE INDEX idx_location_services_active ON public.client_location_services USING btree (is_active);
CREATE INDEX idx_expense_categories_expense_type ON public.expense_categories USING btree (expense_type);

-- =========== FUNCIONES ===========
CREATE OR REPLACE FUNCTION public.calculate_days_overdue()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
$function$
;
CREATE OR REPLACE FUNCTION public.calculate_distance_meters(lat1 numeric, lon1 numeric, lat2 numeric, lon2 numeric)
 RETURNS numeric
 LANGUAGE plpgsql
 IMMUTABLE
AS $function$
DECLARE
    R DECIMAL := 6371000; -- Radio de la Tierra en metros
    dlat DECIMAL;
    dlon DECIMAL;
    a DECIMAL;
    c DECIMAL;
BEGIN
    IF lat1 IS NULL OR lon1 IS NULL OR lat2 IS NULL OR lon2 IS NULL THEN
        RETURN NULL;
    END IF;
    
    dlat := radians(lat2 - lat1);
    dlon := radians(lon2 - lon1);
    
    a := sin(dlat/2) * sin(dlat/2) + 
         cos(radians(lat1)) * cos(radians(lat2)) * 
         sin(dlon/2) * sin(dlon/2);
    c := 2 * atan2(sqrt(a), sqrt(1-a));
    
    RETURN R * c;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.calculate_gps_distance(lat1 numeric, lon1 numeric, lat2 numeric, lon2 numeric)
 RETURNS numeric
 LANGUAGE plpgsql
 IMMUTABLE
AS $function$
DECLARE
    earth_radius CONSTANT DECIMAL := 6371000; -- metros
    dlat DECIMAL;
    dlon DECIMAL;
    a DECIMAL;
    c DECIMAL;
    distance DECIMAL;
BEGIN
    -- Convertir grados a radianes
    dlat := radians(lat2 - lat1);
    dlon := radians(lon2 - lon1);
    
    -- Fórmula Haversine
    a := sin(dlat/2) * sin(dlat/2) + 
         cos(radians(lat1)) * cos(radians(lat2)) * 
         sin(dlon/2) * sin(dlon/2);
    
    c := 2 * atan2(sqrt(a), sqrt(1-a));
    distance := earth_radius * c;
    
    RETURN ROUND(distance, 2);
END;
$function$
;
CREATE OR REPLACE FUNCTION public.check_low_stock()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    IF NEW.main_warehouse_stock <= NEW.minimum_stock AND 
       OLD.main_warehouse_stock > NEW.minimum_stock THEN
        
        INSERT INTO inventory_alerts (
            product_id, alert_type, alert_message, severity
        ) VALUES (
            NEW.id,
            CASE WHEN NEW.main_warehouse_stock <= 0 THEN 'out_of_stock' ELSE 'low_stock' END,
            'El producto ' || NEW.name || ' tiene stock bajo en bodega principal (' || NEW.main_warehouse_stock || ' ' || NEW.storage_unit || ')',
            CASE WHEN NEW.main_warehouse_stock <= 0 THEN 'critical' ELSE 'warning' END
        );
        
        UPDATE inventory_products
        SET low_stock_alert = true
        WHERE id = NEW.id;
    END IF;
    
    RETURN NEW;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.create_technician_warehouse()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    IF NEW.role = 'technician' THEN
        INSERT INTO technician_warehouses (
            technician_id, company_id, warehouse_name
        ) VALUES (
            NEW.id, 
            NEW.company_id, 
            'Bodega de ' || NEW.full_name
        );
    END IF;
    
    RETURN NEW;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.deduct_product_from_technician_warehouse()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    UPDATE technician_warehouse_stock
    SET current_stock = current_stock - NEW.quantity_used,
        last_updated = NOW()
    WHERE warehouse_id = NEW.warehouse_id 
    AND product_id = NEW.product_id;
    
    UPDATE service_executions
    SET total_product_cost = total_product_cost + COALESCE(NEW.total_cost, 0)
    WHERE id = NEW.service_execution_id;
    
    RETURN NEW;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.generate_device_qr_code()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    IF NEW.qr_code IS NULL THEN
        NEW.qr_code := 'DEV-' || SUBSTRING(NEW.id::text, 1, 8) || '-' || LPAD(NEW.device_number, 3, '0');
    END IF;
    RETURN NEW;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.generate_ticket_number()
 RETURNS text
 LANGUAGE plpgsql
AS $function$
DECLARE
    today_date TEXT;
    sequence_num INTEGER;
    new_ticket_number TEXT;
BEGIN
    -- Formato: VPS-YYYYMMDD-NNNN
    today_date := TO_CHAR(NOW(), 'YYYYMMDD');
    
    -- Obtener el siguiente número de secuencia para hoy
    -- Usar alias para evitar ambigüedad
    SELECT COALESCE(MAX(
        CAST(SPLIT_PART(st.ticket_number, '-', 3) AS INTEGER)
    ), 0) + 1
    INTO sequence_num
    FROM support_tickets st
    WHERE st.ticket_number LIKE 'VPS-' || today_date || '-%';
    
    -- Formatear número de ticket
    new_ticket_number := 'VPS-' || today_date || '-' || LPAD(sequence_num::TEXT, 4, '0');
    
    RETURN new_ticket_number;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.get_support_statistics()
 RETURNS json
 LANGUAGE plpgsql
AS $function$
DECLARE
    result JSON;
BEGIN
    SELECT json_build_object(
        'total_tickets', (SELECT COUNT(*) FROM support_tickets),
        'open_tickets', (SELECT COUNT(*) FROM support_tickets WHERE status = 'open'),
        'in_progress_tickets', (SELECT COUNT(*) FROM support_tickets WHERE status = 'in_progress'),
        'waiting_response_tickets', (SELECT COUNT(*) FROM support_tickets WHERE status = 'waiting_response'),
        'resolved_tickets', (SELECT COUNT(*) FROM support_tickets WHERE status = 'resolved'),
        'closed_tickets', (SELECT COUNT(*) FROM support_tickets WHERE status = 'closed'),
        'resolved_today', (
            SELECT COUNT(*) FROM support_tickets 
            WHERE resolved_at::DATE = CURRENT_DATE
        ),
        'avg_response_time_hours', (
            SELECT COALESCE(
                AVG(EXTRACT(EPOCH FROM (resolved_at - created_at)) / 3600), 
                0
            )::NUMERIC(10,2)
            FROM support_tickets 
            WHERE resolved_at IS NOT NULL
        ),
        'tickets_by_priority', json_build_object(
            'low', (SELECT COUNT(*) FROM support_tickets WHERE priority = 'low'),
            'medium', (SELECT COUNT(*) FROM support_tickets WHERE priority = 'medium'),
            'high', (SELECT COUNT(*) FROM support_tickets WHERE priority = 'high'),
            'urgent', (SELECT COUNT(*) FROM support_tickets WHERE priority = 'urgent'),
            'critical', (SELECT COUNT(*) FROM support_tickets WHERE priority = 'critical')
        ),
        'tickets_by_category', json_build_object(
            'technical', (SELECT COUNT(*) FROM support_tickets WHERE category = 'technical'),
            'billing', (SELECT COUNT(*) FROM support_tickets WHERE category = 'billing'),
            'general', (SELECT COUNT(*) FROM support_tickets WHERE category = 'general'),
            'feature_request', (SELECT COUNT(*) FROM support_tickets WHERE category = 'feature_request'),
            'bug_report', (SELECT COUNT(*) FROM support_tickets WHERE category = 'bug_report')
        ),
        'recent_activity', (
            SELECT json_agg(
                json_build_object(
                    'ticket_number', ticket_number,
                    'title', title,
                    'status', status,
                    'priority', priority,
                    'created_at', created_at,
                    'user_name', user_name
                )
            )
            FROM (
                SELECT ticket_number, title, status, priority, created_at, user_name
                FROM support_tickets 
                ORDER BY created_at DESC 
                LIMIT 5
            ) recent
        )
    ) INTO result;
    
    RETURN result;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.get_user_company_id()
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT company_id FROM user_profiles WHERE id = auth.uid() LIMIT 1;
$function$
;
CREATE OR REPLACE FUNCTION public.get_user_company_id(user_id uuid)
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
    SELECT company_id FROM user_profiles WHERE id = user_id LIMIT 1;
$function$
;
CREATE OR REPLACE FUNCTION public.get_user_role()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT role FROM user_profiles WHERE id = auth.uid() LIMIT 1;
$function$
;
CREATE OR REPLACE FUNCTION public.get_user_role(user_id uuid)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
    SELECT role FROM user_profiles WHERE id = user_id LIMIT 1;
$function$
;
CREATE OR REPLACE FUNCTION public.is_company_admin_for_user(target_user_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  current_user_company_id UUID;
  current_user_role TEXT;
  target_user_company_id UUID;
BEGIN
  -- Get current user's company_id and role
  SELECT company_id, role INTO current_user_company_id, current_user_role
  FROM user_profiles
  WHERE id = auth.uid();
  
  -- Get target user's company_id
  SELECT company_id INTO target_user_company_id
  FROM user_profiles
  WHERE id = target_user_id;
  
  -- Check if current user is company_admin or global_admin and in same company
  RETURN (
    (current_user_role = 'company_admin' AND current_user_company_id = target_user_company_id)
    OR current_user_role = 'global_admin'
  );
END;
$function$
;
CREATE OR REPLACE FUNCTION public.is_global_admin()
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
    RETURN EXISTS (
        SELECT 1 
        FROM user_profiles 
        WHERE id = auth.uid() 
        AND role = 'global_admin'
    );
END;
$function$
;
CREATE OR REPLACE FUNCTION public.is_global_admin(user_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  user_role text;
BEGIN
  SELECT role INTO user_role
  FROM user_profiles
  WHERE id = user_id;
  
  RETURN user_role = 'global_admin';
END;
$function$
;
CREATE OR REPLACE FUNCTION public.link_devices_to_service_types()
 RETURNS void
 LANGUAGE plpgsql
AS $function$
DECLARE
  device_record RECORD;
BEGIN
  FOR device_record IN 
    SELECT d.id, d.device_type_id, dt.service_category, cl.id as location_id, c.company_id
    FROM client_location_devices d
    JOIN device_types dt ON dt.id = d.device_type_id
    JOIN client_locations cl ON cl.id = d.location_id
    JOIN clients c ON c.id = cl.client_id
    WHERE d.service_type_id IS NULL
  LOOP
    -- Find matching service type
    UPDATE client_location_devices d
    SET service_type_id = (
      SELECT st.id 
      FROM service_types st
      WHERE st.company_id = device_record.company_id
      AND st.category = device_record.service_category
      LIMIT 1
    )
    WHERE d.id = device_record.id;
  END LOOP;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.migrate_device_zones_to_zone_id()
 RETURNS void
 LANGUAGE plpgsql
AS $function$
DECLARE
  device_record RECORD;
  zone_record RECORD;
BEGIN
  FOR device_record IN 
    SELECT d.id, d.location_id, d.zone,
           c.company_id
    FROM client_location_devices d
    JOIN client_locations cl ON cl.id = d.location_id
    JOIN clients c ON c.id = cl.client_id
    WHERE d.zone IS NOT NULL AND d.zone_id IS NULL
  LOOP
    -- Try to find matching zone
    SELECT id INTO zone_record
    FROM location_zones
    WHERE location_id = device_record.location_id
    AND LOWER(name) = LOWER(device_record.zone)
    LIMIT 1;
    
    -- If zone doesn't exist, create it
    IF NOT FOUND THEN
      INSERT INTO location_zones (location_id, name, company_id)
      VALUES (device_record.location_id, device_record.zone, device_record.company_id)
      RETURNING id INTO zone_record;
    END IF;
    
    -- Update device with zone_id
    UPDATE client_location_devices
    SET zone_id = zone_record.id
    WHERE id = device_record.id;
  END LOOP;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.prevent_inconsistent_company_status()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
$function$
;
CREATE OR REPLACE FUNCTION public.process_warehouse_transfer()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    IF NEW.transfer_type = 'main_to_technician' THEN
        UPDATE inventory_products 
        SET main_warehouse_stock = main_warehouse_stock - NEW.quantity
        WHERE id = NEW.product_id;
        
        INSERT INTO technician_warehouse_stock (warehouse_id, product_id, current_stock)
        VALUES (NEW.to_warehouse_id, NEW.product_id, NEW.quantity)
        ON CONFLICT (warehouse_id, product_id) 
        DO UPDATE SET 
            current_stock = technician_warehouse_stock.current_stock + NEW.quantity,
            last_updated = NOW();
            
    ELSIF NEW.transfer_type = 'technician_to_main' THEN
        UPDATE inventory_products 
        SET main_warehouse_stock = main_warehouse_stock + NEW.quantity
        WHERE id = NEW.product_id;
        
        UPDATE technician_warehouse_stock
        SET current_stock = current_stock - NEW.quantity,
            last_updated = NOW()
        WHERE warehouse_id = NEW.from_warehouse_id 
        AND product_id = NEW.product_id;
    END IF;
    
    RETURN NEW;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.refresh_product_stock_view()
 RETURNS void
 LANGUAGE plpgsql
AS $function$
BEGIN
  REFRESH MATERIALIZED VIEW CONCURRENTLY mv_product_stock_consolidated;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.set_due_date()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    IF NEW.due_date IS NULL THEN
        NEW.due_date = NEW.issue_date + INTERVAL '30 days';
    END IF;
    RETURN NEW;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.set_ticket_number()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    IF NEW.ticket_number IS NULL OR NEW.ticket_number = '' THEN
        NEW.ticket_number := generate_ticket_number();
    END IF;
    RETURN NEW;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.set_ticket_number_and_title()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    -- Generar número de ticket si no existe
    IF NEW.ticket_number IS NULL OR NEW.ticket_number = '' THEN
        NEW.ticket_number := generate_ticket_number();
    END IF;
    
    -- Asegurar que title y subject tengan valores
    IF NEW.title IS NULL OR NEW.title = '' THEN
        NEW.title := COALESCE(NEW.subject, 'Ticket sin título');
    END IF;
    
    IF NEW.subject IS NULL OR NEW.subject = '' THEN
        NEW.subject := NEW.title;
    END IF;
    
    -- Actualizar timestamp
    NEW.updated_at := NOW();
    
    RETURN NEW;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.trigger_refresh_stock_view()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  PERFORM refresh_product_stock_view();
  RETURN NEW;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.update_invoice_status_on_payment()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
$function$
;
CREATE OR REPLACE FUNCTION public.update_routes_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.update_service_invoices_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.update_stock_requests_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.update_support_ticket_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.update_technician_performance_metrics()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
  service_duration INTEGER;
  current_period_start DATE;
  current_period_end DATE;
BEGIN
  -- Solo actualizar cuando un servicio se completa
  IF NEW.status = 'completed' AND OLD.status != 'completed' THEN
    
    -- Calcular duración del servicio en minutos
    service_duration := EXTRACT(EPOCH FROM (NEW.completed_at - NEW.started_at)) / 60;
    
    -- Determinar el período actual (mes actual)
    current_period_start := DATE_TRUNC('month', NEW.completed_at::DATE);
    current_period_end := (DATE_TRUNC('month', NEW.completed_at::DATE) + INTERVAL '1 month - 1 day')::DATE;
    
    -- Insertar o actualizar métricas del técnico
    INSERT INTO technician_performance (
      technician_id,
      total_services_completed,
      services_on_time,
      services_delayed,
      average_service_duration,
      period_start,
      period_end
    ) VALUES (
      NEW.technician_id,
      1,
      CASE WHEN NEW.completed_at <= NEW.scheduled_date + NEW.scheduled_time + INTERVAL '30 minutes' THEN 1 ELSE 0 END,
      CASE WHEN NEW.completed_at > NEW.scheduled_date + NEW.scheduled_time + INTERVAL '30 minutes' THEN 1 ELSE 0 END,
      service_duration,
      current_period_start,
      current_period_end
    )
    ON CONFLICT (technician_id, period_start, period_end)
    DO UPDATE SET
      total_services_completed = technician_performance.total_services_completed + 1,
      services_on_time = technician_performance.services_on_time + 
        CASE WHEN NEW.completed_at <= NEW.scheduled_date + NEW.scheduled_time + INTERVAL '30 minutes' THEN 1 ELSE 0 END,
      services_delayed = technician_performance.services_delayed + 
        CASE WHEN NEW.completed_at > NEW.scheduled_date + NEW.scheduled_time + INTERVAL '30 minutes' THEN 1 ELSE 0 END,
      average_service_duration = (
        (technician_performance.average_service_duration * technician_performance.total_services_completed + service_duration) /
        (technician_performance.total_services_completed + 1)
      ),
      updated_at = NOW();
      
  END IF;
  
  RETURN NEW;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.validate_company_billing_status()
 RETURNS TABLE(company_id uuid, company_name text, status text, issue text, recommended_action text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
$function$
;
CREATE OR REPLACE FUNCTION public.validate_device_inspection_gps()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
    location_lat DECIMAL(10,8);
    location_lng DECIMAL(11,8);
    device_lat DECIMAL(10,8);
    device_lng DECIMAL(11,8);
    distance_to_location DECIMAL(10,2);
    distance_to_device DECIMAL(10,2);
    max_distance_location CONSTANT DECIMAL := 500; -- 500 metros de la sede
    max_distance_device CONSTANT DECIMAL := 50; -- 50 metros del dispositivo
    v_company_id UUID;
    v_service_execution_id UUID;
    v_technician_id UUID;
BEGIN
    -- Obtener coordenadas de la sede
    SELECT cl.latitude, cl.longitude, se.id, se.technician_id, se.company_id
    INTO location_lat, location_lng, v_service_execution_id, v_technician_id, v_company_id
    FROM device_inspections di
    JOIN service_executions se ON se.id = di.service_execution_id
    JOIN scheduled_services ss ON ss.id = se.scheduled_service_id
    JOIN client_locations cl ON cl.id = ss.location_id
    WHERE di.id = NEW.device_inspection_id;
    
    -- Calcular distancia a la sede
    IF location_lat IS NOT NULL AND location_lng IS NOT NULL THEN
        distance_to_location := calculate_gps_distance(
            NEW.technician_latitude, 
            NEW.technician_longitude,
            location_lat,
            location_lng
        );
        NEW.distance_from_location_meters := distance_to_location;
        
        -- Validar si está muy lejos de la sede
        IF distance_to_location > max_distance_location THEN
            NEW.is_within_acceptable_range := false;
            NEW.gps_anomaly := true;
            NEW.anomaly_reason := 'Técnico está a ' || ROUND(distance_to_location) || 'm de la sede (máx: ' || max_distance_location || 'm)';
            
            -- Crear alerta de anomalía
            INSERT INTO gps_anomalies (
                company_id,
                service_execution_id,
                technician_id,
                anomaly_type,
                severity,
                anomaly_description,
                anomaly_data
            ) VALUES (
                v_company_id,
                v_service_execution_id,
                v_technician_id,
                'too_far_from_location',
                'high',
                'Técnico reportó inspección de dispositivo estando a ' || ROUND(distance_to_location) || ' metros de la sede',
                jsonb_build_object(
                    'device_inspection_gps_id', NEW.id,
                    'distance_meters', distance_to_location,
                    'max_allowed_meters', max_distance_location,
                    'technician_coords', jsonb_build_object('lat', NEW.technician_latitude, 'lng', NEW.technician_longitude),
                    'location_coords', jsonb_build_object('lat', location_lat, 'lng', location_lng)
                )
            );
        END IF;
    END IF;
    
    -- Obtener coordenadas del dispositivo específico (si existen)
    SELECT latitude, longitude
    INTO device_lat, device_lng
    FROM client_location_devices cld
    JOIN device_inspections di ON di.device_id = cld.id
    WHERE di.id = NEW.device_inspection_id;
    
    -- Calcular distancia al dispositivo específico
    IF device_lat IS NOT NULL AND device_lng IS NOT NULL THEN
        distance_to_device := calculate_gps_distance(
            NEW.technician_latitude,
            NEW.technician_longitude,
            device_lat,
            device_lng
        );
        NEW.distance_from_device_meters := distance_to_device;
        
        -- Validar si está muy lejos del dispositivo
        IF distance_to_device > max_distance_device THEN
            NEW.is_within_acceptable_range := false;
            NEW.gps_anomaly := true;
            NEW.anomaly_reason := COALESCE(NEW.anomaly_reason || ' | ', '') || 
                'Técnico está a ' || ROUND(distance_to_device) || 'm del dispositivo (máx: ' || max_distance_device || 'm)';
            
            -- Crear alerta de anomalía
            INSERT INTO gps_anomalies (
                company_id,
                service_execution_id,
                technician_id,
                anomaly_type,
                severity,
                anomaly_description,
                anomaly_data
            ) VALUES (
                v_company_id,
                v_service_execution_id,
                v_technician_id,
                'too_far_from_device',
                'critical',
                'Técnico reportó inspección estando a ' || ROUND(distance_to_device) || ' metros del dispositivo',
                jsonb_build_object(
                    'device_inspection_gps_id', NEW.id,
                    'distance_meters', distance_to_device,
                    'max_allowed_meters', max_distance_device,
                    'technician_coords', jsonb_build_object('lat', NEW.technician_latitude, 'lng', NEW.technician_longitude),
                    'device_coords', jsonb_build_object('lat', device_lat, 'lng', device_lng)
                )
            );
        END IF;
    END IF;
    
    RETURN NEW;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.validate_tuv_correlation()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  -- If there's a correlated device, verify this is a TUV device
  IF NEW.correlated_device_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM device_types dt 
      WHERE dt.id = NEW.device_type_id 
      AND dt.name ILIKE '%TUV%'
    ) THEN
      RAISE EXCEPTION 'Only TUV devices can have correlated devices';
    END IF;
    
    -- Verify correlated device is in the same location
    IF NOT EXISTS (
      SELECT 1 FROM client_location_devices 
      WHERE id = NEW.correlated_device_id 
      AND location_id = NEW.location_id
    ) THEN
      RAISE EXCEPTION 'Correlated device must be in the same location';
    END IF;
  END IF;
  
  RETURN NEW;
END;
$function$
;

-- =========== VISTAS ===========
CREATE OR REPLACE VIEW public.v_devices_complete AS
 SELECT d.id,
    d.device_number,
    d.device_name,
    d.location_detail,
    d.floor_level,
    d.zone,
    d.installation_date,
    d.last_inspection_date,
    d.is_active,
    dt.name AS device_type_name,
    dt.service_category,
    st.name AS service_type_name,
    lz.name AS zone_name,
    cl.location_name,
    c.client_name,
    corr_d.device_number AS correlated_device_number,
    corr_dt.name AS correlated_device_type,
    d.notes
   FROM client_location_devices d
     JOIN device_types dt ON dt.id = d.device_type_id
     LEFT JOIN service_types st ON st.id = d.service_type_id
     LEFT JOIN location_zones lz ON lz.id = d.zone_id
     JOIN client_locations cl ON cl.id = d.location_id
     JOIN clients c ON c.id = cl.client_id
     LEFT JOIN client_location_devices corr_d ON corr_d.id = d.correlated_device_id
     LEFT JOIN device_types corr_dt ON corr_dt.id = corr_d.device_type_id;
CREATE MATERIALIZED VIEW public.mv_product_stock_consolidated AS
 SELECT ip.id AS product_id,
    ip.name AS product_name,
    ip.internal_code,
    ip.brand,
    ip.service_category,
    ip.storage_unit,
    ip.main_warehouse_stock,
    ip.minimum_stock,
    ip.average_cost_per_unit,
    ip.toxicity_level,
    COALESCE(tws_summary.total_technician_stock, 0::numeric) AS total_technician_stock,
    COALESCE(tws_summary.technician_count, 0::bigint) AS technician_count,
    ip.main_warehouse_stock + COALESCE(tws_summary.total_technician_stock, 0::numeric) AS total_stock_all_warehouses,
    (ip.main_warehouse_stock + COALESCE(tws_summary.total_technician_stock, 0::numeric)) * ip.average_cost_per_unit AS total_value_all_warehouses,
        CASE
            WHEN ip.main_warehouse_stock = 0::numeric THEN 'out_of_stock'::text
            WHEN ip.main_warehouse_stock <= ip.minimum_stock THEN 'low_stock'::text
            ELSE 'normal'::text
        END AS stock_status
   FROM inventory_products ip
     LEFT JOIN ( SELECT tws.product_id,
            sum(tws.current_stock) AS total_technician_stock,
            count(DISTINCT tws.warehouse_id) AS technician_count
           FROM technician_warehouse_stock tws
             JOIN technician_warehouses tw ON tw.id = tws.warehouse_id AND tw.is_active = true
          GROUP BY tws.product_id) tws_summary ON tws_summary.product_id = ip.id
  WHERE ip.is_active = true;
CREATE OR REPLACE VIEW public.service_verification_summary AS
 SELECT se.id AS execution_id,
    se.scheduled_service_id,
    ss.client_id,
    ss.location_id,
    ss.technician_id,
    ss.scheduled_date,
    count(DISTINCT di.id) AS total_devices,
    count(DISTINCT di.id) FILTER (WHERE di.qr_scanned = true) AS devices_with_qr,
    count(DISTINCT di.id) FILTER (WHERE di.photos_count >= di.minimum_photos_required) AS devices_with_photos,
    count(DISTINCT sgt.id) AS gps_points_recorded,
    avg(sgt.accuracy) AS avg_gps_accuracy,
    count(DISTINCT sa.id) AS total_anomalies,
    count(DISTINCT sa.id) FILTER (WHERE sa.severity::text = ANY (ARRAY['high'::character varying, 'critical'::character varying]::text[])) AS critical_anomalies,
    count(DISTINCT di.id) FILTER (WHERE di.qr_scanned = true)::numeric * 100.0 / NULLIF(count(DISTINCT di.id), 0)::numeric AS qr_verification_percentage,
    count(DISTINCT di.id) FILTER (WHERE di.photos_count >= di.minimum_photos_required)::numeric * 100.0 / NULLIF(count(DISTINCT di.id), 0)::numeric AS photo_compliance_percentage
   FROM service_executions se
     LEFT JOIN scheduled_services ss ON se.scheduled_service_id = ss.id
     LEFT JOIN device_inspections di ON di.service_execution_id = se.id
     LEFT JOIN service_gps_tracking sgt ON sgt.service_execution_id = se.id
     LEFT JOIN service_anomalies sa ON sa.service_execution_id = se.id
  GROUP BY se.id, se.scheduled_service_id, ss.client_id, ss.location_id, ss.technician_id, ss.scheduled_date;
CREATE OR REPLACE VIEW public.v_stock_deficit_services AS
 SELECT spu.id AS usage_id,
    spu.service_execution_id,
    spu.product_id,
    ip.name AS product_name,
    spu.quantity_used,
    spu.quantity_unit,
    COALESCE(tws.current_stock, 0::numeric) AS current_stock,
    spu.quantity_used - COALESCE(tws.current_stock, 0::numeric) AS deficit_quantity,
    spu.stock_deficit,
    spu.applied_at,
    se.scheduled_service_id,
    se.technician_id,
    se.execution_status,
    ss.status AS service_status,
    ss.scheduled_date,
    c.client_name,
    cl.location_name
   FROM service_product_usage spu
     JOIN inventory_products ip ON ip.id = spu.product_id
     LEFT JOIN technician_warehouse_stock tws ON tws.warehouse_id = spu.warehouse_id AND tws.product_id = spu.product_id
     JOIN service_executions se ON se.id = spu.service_execution_id
     JOIN scheduled_services ss ON ss.id = se.scheduled_service_id
     JOIN clients c ON c.id = ss.client_id
     JOIN client_locations cl ON cl.id = ss.location_id
  WHERE spu.stock_deficit = true AND se.execution_status::text = 'completed'::text;
CREATE OR REPLACE VIEW public.v_technician_spending_30d AS
 SELECT se.technician_id,
    up.full_name AS technician_name,
    sum(COALESCE(spu.total_cost, 0::numeric)) AS total_spent,
    count(DISTINCT spu.product_id) AS product_count,
    count(DISTINCT spu.service_execution_id) AS service_count
   FROM service_product_usage spu
     JOIN service_executions se ON se.id = spu.service_execution_id
     JOIN user_profiles up ON up.id = se.technician_id
  WHERE spu.applied_at >= (now() - '30 days'::interval)
  GROUP BY se.technician_id, up.full_name
  ORDER BY (sum(COALESCE(spu.total_cost, 0::numeric))) DESC;
CREATE OR REPLACE VIEW public.v_top_consumed_products AS
 SELECT ip.id AS product_id,
    ip.name AS product_name,
    ip.service_category,
    ip.storage_unit,
    sum(spu.quantity_used) AS total_consumed,
    count(DISTINCT spu.service_execution_id) AS service_count,
    count(DISTINCT se.technician_id) AS technician_count,
    sum(COALESCE(spu.total_cost, 0::numeric)) AS total_cost
   FROM service_product_usage spu
     JOIN inventory_products ip ON ip.id = spu.product_id
     JOIN service_executions se ON se.id = spu.service_execution_id
  WHERE spu.applied_at >= (now() - '30 days'::interval)
  GROUP BY ip.id, ip.name, ip.service_category, ip.storage_unit
  ORDER BY (sum(spu.quantity_used)) DESC;
CREATE OR REPLACE VIEW public.v_recent_inventory_movements AS
 SELECT im.id,
    im.movement_type,
    im.quantity,
    im.unit_cost,
    im.stock_after,
    im.notes,
    im.created_at,
    ip.name AS product_name,
    ip.storage_unit,
    ip.internal_code,
    up.full_name AS performed_by_name
   FROM inventory_movements im
     JOIN inventory_products ip ON ip.id = im.product_id
     LEFT JOIN user_profiles up ON up.id = im.performed_by
  ORDER BY im.created_at DESC
 LIMIT 100;

-- =========== TRIGGERS ===========
CREATE TRIGGER check_company_status_consistency BEFORE UPDATE ON public.companies FOR EACH ROW EXECUTE FUNCTION prevent_inconsistent_company_status();
CREATE TRIGGER set_invoice_due_date BEFORE INSERT ON public.invoices FOR EACH ROW EXECUTE FUNCTION set_due_date();
CREATE TRIGGER update_client_locations_updated_at BEFORE UPDATE ON public.client_locations FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_client_location_areas_updated_at BEFORE UPDATE ON public.client_location_areas FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER generate_ticket_number_trigger BEFORE INSERT ON public.support_tickets FOR EACH ROW EXECUTE FUNCTION set_ticket_number();
CREATE TRIGGER trigger_set_ticket_number_and_title BEFORE INSERT OR UPDATE ON public.support_tickets FOR EACH ROW EXECUTE FUNCTION set_ticket_number_and_title();
CREATE TRIGGER update_support_ticket_updated_at_trigger BEFORE UPDATE ON public.support_tickets FOR EACH ROW EXECUTE FUNCTION update_support_ticket_updated_at();
CREATE TRIGGER trigger_validate_device_inspection_gps BEFORE INSERT ON public.device_inspection_gps FOR EACH ROW EXECUTE FUNCTION validate_device_inspection_gps();
CREATE TRIGGER trigger_create_technician_warehouse AFTER INSERT ON public.user_profiles FOR EACH ROW EXECUTE FUNCTION create_technician_warehouse();
CREATE TRIGGER update_client_location_services_updated_at BEFORE UPDATE ON public.client_location_services FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER trigger_calculate_days_overdue BEFORE INSERT OR UPDATE ON public.service_invoices FOR EACH ROW EXECUTE FUNCTION calculate_days_overdue();
CREATE TRIGGER trigger_service_invoices_updated_at BEFORE UPDATE ON public.service_invoices FOR EACH ROW EXECUTE FUNCTION update_service_invoices_updated_at();
CREATE TRIGGER trigger_invoice_payments_updated_at BEFORE UPDATE ON public.service_invoice_payments FOR EACH ROW EXECUTE FUNCTION update_service_invoices_updated_at();
CREATE TRIGGER trigger_update_invoice_status_on_payment AFTER INSERT ON public.service_invoice_payments FOR EACH ROW EXECUTE FUNCTION update_invoice_status_on_payment();
CREATE TRIGGER trigger_routes_updated_at BEFORE UPDATE ON public.routes FOR EACH ROW EXECUTE FUNCTION update_routes_updated_at();
CREATE TRIGGER update_location_zones_updated_at BEFORE UPDATE ON public.location_zones FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER trigger_check_low_stock AFTER UPDATE ON public.inventory_products FOR EACH ROW EXECUTE FUNCTION check_low_stock();
CREATE TRIGGER trigger_refresh_on_stock_change AFTER UPDATE OF main_warehouse_stock ON public.inventory_products FOR EACH ROW WHEN ((old.main_warehouse_stock IS DISTINCT FROM new.main_warehouse_stock)) EXECUTE FUNCTION trigger_refresh_stock_view();
CREATE TRIGGER update_inventory_products_updated_at BEFORE UPDATE ON public.inventory_products FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER trigger_refresh_on_tech_stock_change AFTER INSERT OR DELETE OR UPDATE ON public.technician_warehouse_stock FOR EACH ROW EXECUTE FUNCTION trigger_refresh_stock_view();
CREATE TRIGGER trigger_process_warehouse_transfer AFTER INSERT ON public.warehouse_transfers FOR EACH ROW EXECUTE FUNCTION process_warehouse_transfer();
CREATE TRIGGER update_device_types_updated_at BEFORE UPDATE ON public.device_types FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER trigger_deduct_product_usage AFTER INSERT ON public.service_product_usage FOR EACH ROW EXECUTE FUNCTION deduct_product_from_technician_warehouse();
CREATE TRIGGER update_service_executions_updated_at BEFORE UPDATE ON public.service_executions FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_client_service_agreements_updated_at BEFORE UPDATE ON public.client_service_agreements FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_service_recurrence_config_updated_at BEFORE UPDATE ON public.service_recurrence_config FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_clients_updated_at BEFORE UPDATE ON public.clients FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_service_types_updated_at BEFORE UPDATE ON public.service_types FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER trigger_generate_device_qr BEFORE INSERT ON public.client_location_devices FOR EACH ROW EXECUTE FUNCTION generate_device_qr_code();
CREATE TRIGGER trigger_validate_tuv_correlation BEFORE INSERT OR UPDATE ON public.client_location_devices FOR EACH ROW EXECUTE FUNCTION validate_tuv_correlation();
CREATE TRIGGER update_client_location_devices_updated_at BEFORE UPDATE ON public.client_location_devices FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_technician_warehouses_updated_at BEFORE UPDATE ON public.technician_warehouses FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER trigger_update_technician_performance AFTER UPDATE ON public.scheduled_services FOR EACH ROW EXECUTE FUNCTION update_technician_performance_metrics();
CREATE TRIGGER update_scheduled_services_updated_at BEFORE UPDATE ON public.scheduled_services FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER trigger_update_stock_requests_updated_at BEFORE UPDATE ON public.stock_requests FOR EACH ROW EXECUTE FUNCTION update_stock_requests_updated_at();

-- =========== RLS ===========
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permission_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.time_clock_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chilean_holidays ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_corrections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_location_areas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_ticket_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_execution_route ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gps_anomalies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.device_inspection_gps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspection_verification_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.proposals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.technicians ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_location_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.technician_inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_gps_tracking ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.financial_expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.work_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.financial_incomes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_assigned_technicians ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scheduled_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.report_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_metrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.integration_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_anomalies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.technician_specialties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_frequencies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.technician_certifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_invoice_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_invoice_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_invoice_reminders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.work_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_statuses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.technician_performance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.technician_availability ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_methods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.technician_absences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.units_of_measure ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.routes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.location_zones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expense_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.route_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.technician_warehouse_stock ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.warehouse_transfers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.device_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_product_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_executions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_location_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_service_agreements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_recurrence_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_location_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.technician_warehouses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scheduled_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expense_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.device_type_custom_fields ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.device_inspections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.device_type_products ENABLE ROW LEVEL SECURITY;

-- =========== POLITICAS ===========
CREATE POLICY global_admin_all_companies ON public.companies FOR ALL TO authenticated
  USING (is_global_admin());
CREATE POLICY users_own_company ON public.companies FOR ALL TO authenticated
  USING ((id IN ( SELECT user_profiles.company_id
   FROM user_profiles
  WHERE (user_profiles.id = auth.uid()))));
CREATE POLICY global_admin_all_invoices ON public.invoices FOR ALL TO authenticated
  USING (is_global_admin());
CREATE POLICY users_own_invoices ON public.invoices FOR SELECT TO authenticated
  USING ((company_id IN ( SELECT user_profiles.company_id
   FROM user_profiles
  WHERE (user_profiles.id = auth.uid()))));
CREATE POLICY "Admins can update company requests" ON public.permission_requests FOR UPDATE
  USING ((company_id IN ( SELECT user_profiles.company_id
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'company_admin'::text)))));
CREATE POLICY "Admins can view company requests" ON public.permission_requests FOR SELECT
  USING ((company_id IN ( SELECT user_profiles.company_id
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'company_admin'::text)))));
CREATE POLICY "Global admins can view all requests" ON public.permission_requests FOR SELECT
  USING ((EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'global_admin'::text)))));
CREATE POLICY "Technicians can create own requests" ON public.permission_requests FOR INSERT
  WITH CHECK ((technician_id = auth.uid()));
CREATE POLICY "Technicians can update own pending requests" ON public.permission_requests FOR UPDATE
  USING (((technician_id = auth.uid()) AND (status = 'pending'::text)));
CREATE POLICY "Technicians can view own requests" ON public.permission_requests FOR SELECT
  USING ((technician_id = auth.uid()));
CREATE POLICY "Admins can insert clock records in company" ON public.time_clock_records FOR INSERT
  WITH CHECK ((company_id IN ( SELECT user_profiles.company_id
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'company_admin'::text)))));
CREATE POLICY "Admins can view all clock records in company" ON public.time_clock_records FOR SELECT
  USING ((company_id IN ( SELECT user_profiles.company_id
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'company_admin'::text)))));
CREATE POLICY "Global admins can view all clock records" ON public.time_clock_records FOR SELECT
  USING ((EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'global_admin'::text)))));
CREATE POLICY "Technicians can insert own clock records" ON public.time_clock_records FOR INSERT
  WITH CHECK ((technician_id = auth.uid()));
CREATE POLICY "Technicians can view own clock records" ON public.time_clock_records FOR SELECT
  USING ((technician_id = auth.uid()));
CREATE POLICY "Authenticated users can view holidays" ON public.chilean_holidays FOR SELECT
  USING ((auth.role() = 'authenticated'::text));
CREATE POLICY "Global admins can manage holidays" ON public.chilean_holidays FOR ALL
  USING ((EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'global_admin'::text)))));
CREATE POLICY "Admins can insert company corrections" ON public.attendance_corrections FOR INSERT
  WITH CHECK ((corrected_by IN ( SELECT user_profiles.id
   FROM user_profiles
  WHERE (user_profiles.company_id IN ( SELECT user_profiles_1.company_id
           FROM user_profiles user_profiles_1
          WHERE ((user_profiles_1.id = auth.uid()) AND (user_profiles_1.role = 'company_admin'::text)))))));
CREATE POLICY "Admins can view company corrections" ON public.attendance_corrections FOR SELECT
  USING ((corrected_by IN ( SELECT user_profiles.id
   FROM user_profiles
  WHERE (user_profiles.company_id IN ( SELECT user_profiles_1.company_id
           FROM user_profiles user_profiles_1
          WHERE ((user_profiles_1.id = auth.uid()) AND (user_profiles_1.role = 'company_admin'::text)))))));
CREATE POLICY "Global admins can view all corrections" ON public.attendance_corrections FOR SELECT
  USING ((EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'global_admin'::text)))));
CREATE POLICY company_users_client_locations ON public.client_locations FOR ALL TO authenticated
  USING ((client_id IN ( SELECT clients.id
   FROM clients
  WHERE (clients.company_id IN ( SELECT user_profiles.company_id
           FROM user_profiles
          WHERE (user_profiles.id = auth.uid()))))));
CREATE POLICY global_admin_all_client_locations ON public.client_locations FOR ALL TO authenticated
  USING (is_global_admin());
CREATE POLICY company_users_client_location_areas ON public.client_location_areas FOR ALL TO authenticated
  USING ((location_id IN ( SELECT cl.id
   FROM (client_locations cl
     JOIN clients c ON ((cl.client_id = c.id)))
  WHERE (c.company_id IN ( SELECT user_profiles.company_id
           FROM user_profiles
          WHERE (user_profiles.id = auth.uid()))))));
CREATE POLICY global_admin_all_client_location_areas ON public.client_location_areas FOR ALL TO authenticated
  USING (is_global_admin());
CREATE POLICY global_admin_all_subscriptions ON public.company_subscriptions FOR ALL TO authenticated
  USING (is_global_admin());
CREATE POLICY users_own_subscriptions ON public.company_subscriptions FOR SELECT TO authenticated
  USING ((company_id IN ( SELECT user_profiles.company_id
   FROM user_profiles
  WHERE (user_profiles.id = auth.uid()))));
CREATE POLICY all_users_view_plans ON public.plans FOR SELECT TO authenticated
  USING ((is_active = true));
CREATE POLICY global_admin_all_plans ON public.plans FOR ALL TO authenticated
  USING (is_global_admin());
CREATE POLICY support_responses_delete_policy ON public.support_ticket_responses FOR DELETE
  USING ((auth.role() = 'authenticated'::text));
CREATE POLICY support_responses_insert_policy ON public.support_ticket_responses FOR INSERT
  WITH CHECK ((auth.role() = 'authenticated'::text));
CREATE POLICY support_responses_select_policy ON public.support_ticket_responses FOR SELECT
  USING ((auth.role() = 'authenticated'::text));
CREATE POLICY support_responses_update_policy ON public.support_ticket_responses FOR UPDATE
  USING ((auth.role() = 'authenticated'::text))
  WITH CHECK ((auth.role() = 'authenticated'::text));
CREATE POLICY support_attachments_delete_policy ON public.support_attachments FOR DELETE
  USING ((auth.role() = 'authenticated'::text));
CREATE POLICY support_attachments_insert_policy ON public.support_attachments FOR INSERT
  WITH CHECK ((auth.role() = 'authenticated'::text));
CREATE POLICY support_attachments_select_policy ON public.support_attachments FOR SELECT
  USING ((auth.role() = 'authenticated'::text));
CREATE POLICY support_attachments_update_policy ON public.support_attachments FOR UPDATE
  USING ((auth.role() = 'authenticated'::text))
  WITH CHECK ((auth.role() = 'authenticated'::text));
CREATE POLICY service_execution_route_company_isolation ON public.service_execution_route FOR ALL
  USING ((EXISTS ( SELECT 1
   FROM (service_executions se
     JOIN user_profiles up ON ((up.id = se.technician_id)))
  WHERE ((se.id = service_execution_route.service_execution_id) AND (up.company_id = ( SELECT user_profiles.company_id
           FROM user_profiles
          WHERE (user_profiles.id = auth.uid())))))));
CREATE POLICY support_tickets_admin_manage ON public.support_tickets FOR ALL
  USING ((get_user_role() = ANY (ARRAY['company_admin'::text, 'admin'::text, 'global_admin'::text])))
  WITH CHECK ((get_user_role() = ANY (ARRAY['company_admin'::text, 'admin'::text, 'global_admin'::text])));
CREATE POLICY support_tickets_company_read ON public.support_tickets FOR SELECT
  USING (((company_id = get_user_company_id()) OR (company_id IS NULL)));
CREATE POLICY support_tickets_delete_policy ON public.support_tickets FOR DELETE
  USING ((auth.role() = 'authenticated'::text));
CREATE POLICY support_tickets_insert_policy ON public.support_tickets FOR INSERT
  WITH CHECK ((auth.role() = 'authenticated'::text));
CREATE POLICY support_tickets_select_policy ON public.support_tickets FOR SELECT
  USING ((auth.role() = 'authenticated'::text));
CREATE POLICY support_tickets_update_policy ON public.support_tickets FOR UPDATE
  USING ((auth.role() = 'authenticated'::text))
  WITH CHECK ((auth.role() = 'authenticated'::text));
CREATE POLICY gps_anomalies_company_isolation ON public.gps_anomalies FOR ALL
  USING ((company_id = ( SELECT user_profiles.company_id
   FROM user_profiles
  WHERE (user_profiles.id = auth.uid()))));
CREATE POLICY device_inspection_gps_company_isolation ON public.device_inspection_gps FOR ALL
  USING ((EXISTS ( SELECT 1
   FROM (device_inspections di
     JOIN service_executions se ON ((se.id = di.service_execution_id)))
  WHERE ((di.id = device_inspection_gps.device_inspection_id) AND (se.technician_id IN ( SELECT user_profiles.id
           FROM user_profiles
          WHERE (user_profiles.company_id = ( SELECT user_profiles_1.company_id
                   FROM user_profiles user_profiles_1
                  WHERE (user_profiles_1.id = auth.uid())))))))));
CREATE POLICY "Company admins can insert technician profiles" ON public.user_profiles FOR INSERT TO authenticated
  WITH CHECK (((role = 'technician'::text) AND (EXISTS ( SELECT 1
   FROM user_profiles up
  WHERE ((up.id = auth.uid()) AND (up.role = ANY (ARRAY['company_admin'::text, 'global_admin'::text])) AND ((up.company_id = up.company_id) OR (up.role = 'global_admin'::text)))))));
CREATE POLICY "Company admins can update their technicians" ON public.user_profiles FOR UPDATE TO authenticated
  USING (is_company_admin_for_user(id))
  WITH CHECK (is_company_admin_for_user(id));
CREATE POLICY "Company admins can view company technicians" ON public.user_profiles FOR SELECT TO authenticated
  USING (((id = auth.uid()) OR (get_user_role(auth.uid()) = 'global_admin'::text) OR ((get_user_role(auth.uid()) = 'company_admin'::text) AND (company_id = get_user_company_id(auth.uid())))));
CREATE POLICY "Global admins can delete profiles" ON public.user_profiles FOR DELETE
  USING (is_global_admin(auth.uid()));
CREATE POLICY "Global admins can insert profiles" ON public.user_profiles FOR INSERT
  WITH CHECK (is_global_admin(auth.uid()));
CREATE POLICY "Global admins can update all profiles" ON public.user_profiles FOR UPDATE
  USING (is_global_admin(auth.uid()));
CREATE POLICY "Global admins can view all profiles" ON public.user_profiles FOR SELECT
  USING (is_global_admin(auth.uid()));
CREATE POLICY "Users can insert own profile" ON public.user_profiles FOR INSERT
  WITH CHECK ((auth.uid() = id));
CREATE POLICY "Users can update own profile" ON public.user_profiles FOR UPDATE
  USING ((auth.uid() = id));
CREATE POLICY "Users can view own profile" ON public.user_profiles FOR SELECT
  USING ((auth.uid() = id));
CREATE POLICY "Users can view verification logs" ON public.inspection_verification_logs FOR ALL TO authenticated
  USING ((EXISTS ( SELECT 1
   FROM user_profiles up
  WHERE ((up.id = auth.uid()) AND ((up.role = ANY (ARRAY['global_admin'::text, 'company_admin'::text])) OR (inspection_verification_logs.technician_id = auth.uid()))))));
CREATE POLICY technicians_admin_manage ON public.technicians FOR ALL TO authenticated
  USING (((get_user_role() = 'company_admin'::text) AND (company_id = get_user_company_id())))
  WITH CHECK (((get_user_role() = 'company_admin'::text) AND (company_id = get_user_company_id())));
CREATE POLICY technicians_company_read ON public.technicians FOR SELECT TO authenticated
  USING ((company_id = get_user_company_id()));
CREATE POLICY technicians_global ON public.technicians FOR ALL TO authenticated
  USING (is_global_admin())
  WITH CHECK (is_global_admin());
CREATE POLICY "Company users can manage their location services" ON public.client_location_services FOR ALL TO authenticated
  USING ((EXISTS ( SELECT 1
   FROM ((client_locations cl
     JOIN clients c ON ((cl.client_id = c.id)))
     JOIN user_profiles p ON ((c.company_id = p.company_id)))
  WHERE ((cl.id = client_location_services.location_id) AND (p.id = auth.uid())))))
  WITH CHECK ((EXISTS ( SELECT 1
   FROM ((client_locations cl
     JOIN clients c ON ((cl.client_id = c.id)))
     JOIN user_profiles p ON ((c.company_id = p.company_id)))
  WHERE ((cl.id = client_location_services.location_id) AND (p.id = auth.uid())))));
CREATE POLICY "Company users can view their location services" ON public.client_location_services FOR SELECT TO authenticated
  USING ((EXISTS ( SELECT 1
   FROM ((client_locations cl
     JOIN clients c ON ((cl.client_id = c.id)))
     JOIN user_profiles p ON ((c.company_id = p.company_id)))
  WHERE ((cl.id = client_location_services.location_id) AND (p.id = auth.uid())))));
CREATE POLICY "Global admin can manage all location services" ON public.client_location_services FOR ALL TO authenticated
  USING ((EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'global_admin'::text)))));
CREATE POLICY "System can insert GPS tracking" ON public.service_gps_tracking FOR INSERT TO authenticated
  WITH CHECK ((technician_id = auth.uid()));
CREATE POLICY "Users can view their own GPS tracking" ON public.service_gps_tracking FOR SELECT TO authenticated
  USING (((technician_id = auth.uid()) OR (EXISTS ( SELECT 1
   FROM user_profiles up
  WHERE ((up.id = auth.uid()) AND (up.role = ANY (ARRAY['global_admin'::text, 'company_admin'::text])))))));
CREATE POLICY financial_incomes_admin ON public.financial_incomes FOR ALL TO authenticated
  USING (((get_user_role() = 'company_admin'::text) AND (company_id = get_user_company_id())))
  WITH CHECK (((get_user_role() = 'company_admin'::text) AND (company_id = get_user_company_id())));
CREATE POLICY financial_incomes_global ON public.financial_incomes FOR ALL TO authenticated
  USING (is_global_admin())
  WITH CHECK (is_global_admin());
CREATE POLICY sat_admin_manage ON public.service_assigned_technicians FOR ALL TO authenticated
  USING (((get_user_role() = 'company_admin'::text) AND (EXISTS ( SELECT 1
   FROM scheduled_services s
  WHERE ((s.id = service_assigned_technicians.scheduled_service_id) AND (s.company_id = get_user_company_id()))))))
  WITH CHECK (((get_user_role() = 'company_admin'::text) AND (EXISTS ( SELECT 1
   FROM scheduled_services s
  WHERE ((s.id = service_assigned_technicians.scheduled_service_id) AND (s.company_id = get_user_company_id()))))));
CREATE POLICY sat_company_read ON public.service_assigned_technicians FOR SELECT TO authenticated
  USING ((EXISTS ( SELECT 1
   FROM scheduled_services s
  WHERE ((s.id = service_assigned_technicians.scheduled_service_id) AND (s.company_id = get_user_company_id())))));
CREATE POLICY sat_global ON public.service_assigned_technicians FOR ALL TO authenticated
  USING (is_global_admin())
  WITH CHECK (is_global_admin());
CREATE POLICY "Allow all operations on custom_reports" ON public.custom_reports FOR ALL
  USING ((auth.uid() IS NOT NULL));
CREATE POLICY "Allow all operations on scheduled_reports" ON public.scheduled_reports FOR ALL
  USING ((auth.uid() IS NOT NULL));
CREATE POLICY "Allow all operations on report_history" ON public.report_history FOR ALL
  USING ((auth.uid() IS NOT NULL));
CREATE POLICY "Allow all operations on system_metrics" ON public.system_metrics FOR ALL
  USING ((auth.uid() IS NOT NULL));
CREATE POLICY "Admin can manage system settings" ON public.system_settings FOR ALL
  USING ((EXISTS ( SELECT 1
   FROM user_profiles up
  WHERE ((up.id = auth.uid()) AND (up.role = 'global_admin'::text)))));
CREATE POLICY "Global admin can manage system settings" ON public.system_settings FOR ALL
  USING ((EXISTS ( SELECT 1
   FROM user_profiles up
  WHERE ((up.id = auth.uid()) AND (up.role = 'global_admin'::text)))));
CREATE POLICY "Admin can manage notification templates" ON public.notification_templates FOR ALL
  USING ((EXISTS ( SELECT 1
   FROM user_profiles up
  WHERE ((up.id = auth.uid()) AND (up.role = 'global_admin'::text)))));
CREATE POLICY "Global admin can manage notification templates" ON public.notification_templates FOR ALL
  USING ((EXISTS ( SELECT 1
   FROM user_profiles up
  WHERE ((up.id = auth.uid()) AND (up.role = 'global_admin'::text)))));
CREATE POLICY "Global admin can manage integration settings" ON public.integration_settings FOR ALL
  USING ((EXISTS ( SELECT 1
   FROM user_profiles up
  WHERE ((up.id = auth.uid()) AND (up.role = 'global_admin'::text)))));
CREATE POLICY "Supervisors can update anomalies" ON public.service_anomalies FOR UPDATE TO authenticated
  USING ((EXISTS ( SELECT 1
   FROM user_profiles up
  WHERE ((up.id = auth.uid()) AND (up.role = ANY (ARRAY['global_admin'::text, 'company_admin'::text, 'supervisor'::text]))))));
CREATE POLICY "Users can view anomalies" ON public.service_anomalies FOR SELECT TO authenticated
  USING (((technician_id = auth.uid()) OR (EXISTS ( SELECT 1
   FROM user_profiles up
  WHERE ((up.id = auth.uid()) AND (up.role = ANY (ARRAY['global_admin'::text, 'company_admin'::text, 'supervisor'::text])))))));
CREATE POLICY "Company users can manage their specialties" ON public.technician_specialties FOR ALL
  USING ((company_id IN ( SELECT user_profiles.company_id
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.company_id IS NOT NULL)))));
CREATE POLICY service_frequencies_global ON public.service_frequencies FOR ALL TO authenticated
  USING (is_global_admin())
  WITH CHECK (is_global_admin());
CREATE POLICY service_frequencies_manage ON public.service_frequencies FOR ALL TO authenticated
  USING (((company_id IS NOT NULL) AND (company_id = get_user_company_id())))
  WITH CHECK (((company_id IS NOT NULL) AND (company_id = get_user_company_id())));
CREATE POLICY service_frequencies_read ON public.service_frequencies FOR SELECT TO authenticated
  USING (((company_id IS NULL) OR (company_id = get_user_company_id())));
CREATE POLICY "Company users can manage their technician data" ON public.technician_certifications FOR ALL
  USING ((technician_id IN ( SELECT user_profiles.id
   FROM user_profiles
  WHERE (user_profiles.company_id IN ( SELECT user_profiles_1.company_id
           FROM user_profiles user_profiles_1
          WHERE (user_profiles_1.id = auth.uid()))))));
CREATE POLICY service_invoices_admin ON public.service_invoices FOR ALL TO authenticated
  USING (((get_user_role() = 'company_admin'::text) AND (company_id = get_user_company_id())))
  WITH CHECK (((get_user_role() = 'company_admin'::text) AND (company_id = get_user_company_id())));
CREATE POLICY service_invoices_global ON public.service_invoices FOR ALL TO authenticated
  USING (is_global_admin())
  WITH CHECK (is_global_admin());
CREATE POLICY service_invoice_items_admin ON public.service_invoice_items FOR ALL TO authenticated
  USING (((get_user_role() = 'company_admin'::text) AND (company_id = get_user_company_id())))
  WITH CHECK (((get_user_role() = 'company_admin'::text) AND (company_id = get_user_company_id())));
CREATE POLICY service_invoice_items_global ON public.service_invoice_items FOR ALL TO authenticated
  USING (is_global_admin())
  WITH CHECK (is_global_admin());
CREATE POLICY service_invoice_payments_admin ON public.service_invoice_payments FOR ALL TO authenticated
  USING (((get_user_role() = 'company_admin'::text) AND (company_id = get_user_company_id())))
  WITH CHECK (((get_user_role() = 'company_admin'::text) AND (company_id = get_user_company_id())));
CREATE POLICY service_invoice_payments_global ON public.service_invoice_payments FOR ALL TO authenticated
  USING (is_global_admin())
  WITH CHECK (is_global_admin());
CREATE POLICY service_invoice_reminders_admin ON public.service_invoice_reminders FOR ALL TO authenticated
  USING (((get_user_role() = 'company_admin'::text) AND (company_id = get_user_company_id())))
  WITH CHECK (((get_user_role() = 'company_admin'::text) AND (company_id = get_user_company_id())));
CREATE POLICY service_invoice_reminders_global ON public.service_invoice_reminders FOR ALL TO authenticated
  USING (is_global_admin())
  WITH CHECK (is_global_admin());
CREATE POLICY "Admins can manage schedules in company" ON public.work_schedules FOR ALL
  USING ((company_id IN ( SELECT user_profiles.company_id
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'company_admin'::text)))));
CREATE POLICY "Company admins can manage work schedules" ON public.work_schedules FOR ALL
  USING ((company_id IN ( SELECT user_profiles.company_id
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = ANY (ARRAY['company_admin'::text, 'global_admin'::text]))))));
CREATE POLICY "Global admins can manage all schedules" ON public.work_schedules FOR ALL
  USING ((EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'global_admin'::text)))));
CREATE POLICY "Technicians can view own schedule" ON public.work_schedules FOR SELECT
  USING ((technician_id = auth.uid()));
CREATE POLICY service_statuses_global_manage ON public.service_statuses FOR ALL TO authenticated
  USING (is_global_admin())
  WITH CHECK (is_global_admin());
CREATE POLICY service_statuses_read_all ON public.service_statuses FOR SELECT TO authenticated
  USING (true);
CREATE POLICY "Company users can view technician performance" ON public.technician_performance FOR SELECT
  USING ((technician_id IN ( SELECT user_profiles.id
   FROM user_profiles
  WHERE (user_profiles.company_id IN ( SELECT user_profiles_1.company_id
           FROM user_profiles user_profiles_1
          WHERE (user_profiles_1.id = auth.uid()))))));
CREATE POLICY "Company users can manage technician availability" ON public.technician_availability FOR ALL
  USING ((technician_id IN ( SELECT user_profiles.id
   FROM user_profiles
  WHERE (user_profiles.company_id IN ( SELECT user_profiles_1.company_id
           FROM user_profiles user_profiles_1
          WHERE (user_profiles_1.id = auth.uid()))))));
CREATE POLICY payment_methods_company ON public.payment_methods FOR ALL TO authenticated
  USING ((company_id = get_user_company_id()))
  WITH CHECK ((company_id = get_user_company_id()));
CREATE POLICY payment_methods_global ON public.payment_methods FOR ALL TO authenticated
  USING (is_global_admin())
  WITH CHECK (is_global_admin());
CREATE POLICY "Company users can manage technician absences" ON public.technician_absences FOR ALL
  USING ((technician_id IN ( SELECT user_profiles.id
   FROM user_profiles
  WHERE (user_profiles.company_id IN ( SELECT user_profiles_1.company_id
           FROM user_profiles user_profiles_1
          WHERE (user_profiles_1.id = auth.uid()))))));
CREATE POLICY units_of_measure_global_manage ON public.units_of_measure FOR ALL TO authenticated
  USING (is_global_admin())
  WITH CHECK (is_global_admin());
CREATE POLICY units_of_measure_read_all ON public.units_of_measure FOR SELECT TO authenticated
  USING (true);
CREATE POLICY "Users can insert suppliers in their company" ON public.suppliers FOR INSERT
  WITH CHECK ((company_id IN ( SELECT user_profiles.company_id
   FROM user_profiles
  WHERE (user_profiles.id = auth.uid()))));
CREATE POLICY "Users can update suppliers in their company" ON public.suppliers FOR UPDATE
  USING ((company_id IN ( SELECT user_profiles.company_id
   FROM user_profiles
  WHERE (user_profiles.id = auth.uid()))));
CREATE POLICY "Users can view suppliers from their company" ON public.suppliers FOR SELECT
  USING ((company_id IN ( SELECT user_profiles.company_id
   FROM user_profiles
  WHERE (user_profiles.id = auth.uid()))));
CREATE POLICY "Users can delete their company routes" ON public.routes FOR DELETE
  USING ((company_id IN ( SELECT user_profiles.company_id
   FROM user_profiles
  WHERE (user_profiles.id = auth.uid()))));
CREATE POLICY "Users can insert their company routes" ON public.routes FOR INSERT
  WITH CHECK ((company_id IN ( SELECT user_profiles.company_id
   FROM user_profiles
  WHERE (user_profiles.id = auth.uid()))));
CREATE POLICY "Users can update their company routes" ON public.routes FOR UPDATE
  USING ((company_id IN ( SELECT user_profiles.company_id
   FROM user_profiles
  WHERE (user_profiles.id = auth.uid()))));
CREATE POLICY "Users can view their company routes" ON public.routes FOR SELECT
  USING ((company_id IN ( SELECT user_profiles.company_id
   FROM user_profiles
  WHERE (user_profiles.id = auth.uid()))));
CREATE POLICY routes_admin_manage ON public.routes FOR ALL
  USING (((get_user_role() = ANY (ARRAY['company_admin'::text, 'admin'::text, 'global_admin'::text])) AND (company_id = get_user_company_id())))
  WITH CHECK (((get_user_role() = ANY (ARRAY['company_admin'::text, 'admin'::text, 'global_admin'::text])) AND (company_id = get_user_company_id())));
CREATE POLICY routes_company_read ON public.routes FOR SELECT
  USING ((company_id = get_user_company_id()));
CREATE POLICY company_users_location_zones ON public.location_zones FOR ALL TO authenticated
  USING (((is_global = true) OR (company_id IN ( SELECT user_profiles.company_id
   FROM user_profiles
  WHERE (user_profiles.id = auth.uid())))));
CREATE POLICY global_admin_all_location_zones ON public.location_zones FOR ALL TO authenticated
  USING ((EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'global_admin'::text)))));
CREATE POLICY "Users can insert expense categories in their company" ON public.expense_categories FOR INSERT
  WITH CHECK ((company_id IN ( SELECT user_profiles.company_id
   FROM user_profiles
  WHERE (user_profiles.id = auth.uid()))));
CREATE POLICY "Users can update expense categories in their company" ON public.expense_categories FOR UPDATE
  USING ((company_id IN ( SELECT user_profiles.company_id
   FROM user_profiles
  WHERE (user_profiles.id = auth.uid()))));
CREATE POLICY "Users can view expense categories from their company" ON public.expense_categories FOR SELECT
  USING ((company_id IN ( SELECT user_profiles.company_id
   FROM user_profiles
  WHERE (user_profiles.id = auth.uid()))));
CREATE POLICY "Users can delete their company route_locations" ON public.route_locations FOR DELETE
  USING ((route_id IN ( SELECT routes.id
   FROM routes
  WHERE (routes.company_id IN ( SELECT user_profiles.company_id
           FROM user_profiles
          WHERE (user_profiles.id = auth.uid()))))));
CREATE POLICY "Users can insert their company route_locations" ON public.route_locations FOR INSERT
  WITH CHECK ((route_id IN ( SELECT routes.id
   FROM routes
  WHERE (routes.company_id IN ( SELECT user_profiles.company_id
           FROM user_profiles
          WHERE (user_profiles.id = auth.uid()))))));
CREATE POLICY "Users can update their company route_locations" ON public.route_locations FOR UPDATE
  USING ((route_id IN ( SELECT routes.id
   FROM routes
  WHERE (routes.company_id IN ( SELECT user_profiles.company_id
           FROM user_profiles
          WHERE (user_profiles.id = auth.uid()))))));
CREATE POLICY "Users can view their company route_locations" ON public.route_locations FOR SELECT
  USING ((route_id IN ( SELECT routes.id
   FROM routes
  WHERE (routes.company_id IN ( SELECT user_profiles.company_id
           FROM user_profiles
          WHERE (user_profiles.id = auth.uid()))))));
CREATE POLICY "Users can insert expenses in their company" ON public.expenses FOR INSERT
  WITH CHECK ((company_id IN ( SELECT user_profiles.company_id
   FROM user_profiles
  WHERE (user_profiles.id = auth.uid()))));
CREATE POLICY "Users can update expenses in their company" ON public.expenses FOR UPDATE
  USING ((company_id IN ( SELECT user_profiles.company_id
   FROM user_profiles
  WHERE (user_profiles.id = auth.uid()))));
CREATE POLICY "Users can view expenses from their company" ON public.expenses FOR SELECT
  USING ((company_id IN ( SELECT user_profiles.company_id
   FROM user_profiles
  WHERE (user_profiles.id = auth.uid()))));
CREATE POLICY expenses_admin_manage ON public.expenses FOR ALL
  USING (((get_user_role() = ANY (ARRAY['company_admin'::text, 'admin'::text, 'global_admin'::text])) AND (company_id = get_user_company_id())))
  WITH CHECK (((get_user_role() = ANY (ARRAY['company_admin'::text, 'admin'::text, 'global_admin'::text])) AND (company_id = get_user_company_id())));
CREATE POLICY expenses_technician_read ON public.expenses FOR SELECT
  USING ((company_id = get_user_company_id()));
CREATE POLICY company_users_inventory_products ON public.inventory_products FOR ALL TO authenticated
  USING ((company_id IN ( SELECT user_profiles.company_id
   FROM user_profiles
  WHERE (user_profiles.id = auth.uid()))));
CREATE POLICY global_admin_all_inventory_products ON public.inventory_products FOR ALL TO authenticated
  USING (is_global_admin());
CREATE POLICY inventory_products_admin_manage ON public.inventory_products FOR ALL
  USING (((get_user_role() = ANY (ARRAY['company_admin'::text, 'admin'::text, 'global_admin'::text])) AND (company_id = get_user_company_id())))
  WITH CHECK (((get_user_role() = ANY (ARRAY['company_admin'::text, 'admin'::text, 'global_admin'::text])) AND (company_id = get_user_company_id())));
CREATE POLICY inventory_products_technician_read ON public.inventory_products FOR SELECT
  USING ((company_id = get_user_company_id()));
CREATE POLICY global_admin_all_technician_warehouse_stock ON public.technician_warehouse_stock FOR ALL TO authenticated
  USING (is_global_admin());
CREATE POLICY technician_own_warehouse ON public.technician_warehouse_stock FOR ALL TO authenticated
  USING (((warehouse_id IN ( SELECT technician_warehouses.id
   FROM technician_warehouses
  WHERE (technician_warehouses.technician_id = auth.uid()))) OR (EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = ANY (ARRAY['company_admin'::text, 'admin'::text, 'manager'::text, 'global_admin'::text])))))));
CREATE POLICY technician_own_warehouse_stock ON public.technician_warehouse_stock FOR ALL TO authenticated
  USING (((warehouse_id IN ( SELECT technician_warehouses.id
   FROM technician_warehouses
  WHERE (technician_warehouses.technician_id = auth.uid()))) OR is_global_admin() OR (EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = ANY (ARRAY['admin'::text, 'manager'::text])))))));
CREATE POLICY company_users_warehouse_transfers ON public.warehouse_transfers FOR ALL TO authenticated
  USING ((company_id IN ( SELECT user_profiles.company_id
   FROM user_profiles
  WHERE (user_profiles.id = auth.uid()))));
CREATE POLICY global_admin_all_warehouse_transfers ON public.warehouse_transfers FOR ALL TO authenticated
  USING (is_global_admin());
CREATE POLICY global_admin_all_product_purchases ON public.product_purchases FOR ALL TO authenticated
  USING (is_global_admin());
CREATE POLICY company_users_inventory_movements ON public.inventory_movements FOR ALL TO authenticated
  USING ((company_id IN ( SELECT user_profiles.company_id
   FROM user_profiles
  WHERE (user_profiles.id = auth.uid()))));
CREATE POLICY global_admin_all_inventory_movements ON public.inventory_movements FOR ALL TO authenticated
  USING (is_global_admin());
CREATE POLICY company_users_inventory_alerts ON public.inventory_alerts FOR ALL TO authenticated
  USING ((product_id IN ( SELECT inventory_products.id
   FROM inventory_products
  WHERE (inventory_products.company_id IN ( SELECT user_profiles.company_id
           FROM user_profiles
          WHERE (user_profiles.id = auth.uid()))))));
CREATE POLICY global_admin_all_inventory_alerts ON public.inventory_alerts FOR ALL TO authenticated
  USING (is_global_admin());
CREATE POLICY company_users_device_types ON public.device_types FOR ALL TO authenticated
  USING (((company_id IS NULL) OR (company_id IN ( SELECT user_profiles.company_id
   FROM user_profiles
  WHERE (user_profiles.id = auth.uid())))));
CREATE POLICY global_admin_all_device_types ON public.device_types FOR ALL TO authenticated
  USING (is_global_admin());
CREATE POLICY company_users_service_product_usage ON public.service_product_usage FOR ALL TO authenticated
  USING ((service_execution_id IN ( SELECT se.id
   FROM (service_executions se
     JOIN scheduled_services ss ON ((se.scheduled_service_id = ss.id)))
  WHERE (ss.company_id IN ( SELECT user_profiles.company_id
           FROM user_profiles
          WHERE (user_profiles.id = auth.uid()))))));
CREATE POLICY global_admin_all_service_product_usage ON public.service_product_usage FOR ALL TO authenticated
  USING (is_global_admin());
CREATE POLICY company_users_service_executions ON public.service_executions FOR ALL TO authenticated
  USING ((scheduled_service_id IN ( SELECT scheduled_services.id
   FROM scheduled_services
  WHERE (scheduled_services.company_id IN ( SELECT user_profiles.company_id
           FROM user_profiles
          WHERE (user_profiles.id = auth.uid()))))));
CREATE POLICY global_admin_all_service_executions ON public.service_executions FOR ALL TO authenticated
  USING (is_global_admin());
CREATE POLICY company_users_client_location_contacts ON public.client_location_contacts FOR ALL TO authenticated
  USING ((location_id IN ( SELECT cl.id
   FROM (client_locations cl
     JOIN clients c ON ((cl.client_id = c.id)))
  WHERE (c.company_id IN ( SELECT user_profiles.company_id
           FROM user_profiles
          WHERE (user_profiles.id = auth.uid()))))));
CREATE POLICY global_admin_all_client_location_contacts ON public.client_location_contacts FOR ALL TO authenticated
  USING (is_global_admin());
CREATE POLICY company_users_client_service_agreements ON public.client_service_agreements FOR ALL TO authenticated
  USING ((client_id IN ( SELECT clients.id
   FROM clients
  WHERE (clients.company_id IN ( SELECT user_profiles.company_id
           FROM user_profiles
          WHERE (user_profiles.id = auth.uid()))))));
CREATE POLICY global_admin_all_client_service_agreements ON public.client_service_agreements FOR ALL TO authenticated
  USING (is_global_admin());
CREATE POLICY company_users_client_documents ON public.client_documents FOR ALL TO authenticated
  USING ((client_id IN ( SELECT clients.id
   FROM clients
  WHERE (clients.company_id IN ( SELECT user_profiles.company_id
           FROM user_profiles
          WHERE (user_profiles.id = auth.uid()))))));
CREATE POLICY global_admin_all_client_documents ON public.client_documents FOR ALL TO authenticated
  USING (is_global_admin());
CREATE POLICY company_users_service_recurrence_config ON public.service_recurrence_config FOR ALL TO authenticated
  USING ((scheduled_service_id IN ( SELECT scheduled_services.id
   FROM scheduled_services
  WHERE (scheduled_services.company_id IN ( SELECT user_profiles.company_id
           FROM user_profiles
          WHERE (user_profiles.id = auth.uid()))))));
CREATE POLICY global_admin_all_service_recurrence_config ON public.service_recurrence_config FOR ALL TO authenticated
  USING (is_global_admin());
CREATE POLICY clients_admin_manage ON public.clients FOR ALL
  USING (((get_user_role() = ANY (ARRAY['company_admin'::text, 'admin'::text, 'global_admin'::text])) AND (company_id = get_user_company_id())))
  WITH CHECK (((get_user_role() = ANY (ARRAY['company_admin'::text, 'admin'::text, 'global_admin'::text])) AND (company_id = get_user_company_id())));
CREATE POLICY clients_technician_read ON public.clients FOR SELECT
  USING ((company_id = get_user_company_id()));
CREATE POLICY company_users_clients ON public.clients FOR ALL TO authenticated
  USING ((company_id IN ( SELECT user_profiles.company_id
   FROM user_profiles
  WHERE (user_profiles.id = auth.uid()))));
CREATE POLICY global_admin_all_clients ON public.clients FOR ALL TO authenticated
  USING (is_global_admin());
CREATE POLICY "Users can delete service types from their company" ON public.service_types FOR DELETE TO authenticated
  USING ((company_id IN ( SELECT user_profiles.company_id
   FROM user_profiles
  WHERE (user_profiles.id = auth.uid()))));
CREATE POLICY "Users can insert service types for their company" ON public.service_types FOR INSERT TO authenticated
  WITH CHECK ((company_id IN ( SELECT user_profiles.company_id
   FROM user_profiles
  WHERE (user_profiles.id = auth.uid()))));
CREATE POLICY "Users can update service types from their company" ON public.service_types FOR UPDATE TO authenticated
  USING ((company_id IN ( SELECT user_profiles.company_id
   FROM user_profiles
  WHERE (user_profiles.id = auth.uid()))));
CREATE POLICY "Users can view service types from their company" ON public.service_types FOR SELECT TO authenticated
  USING ((company_id IN ( SELECT user_profiles.company_id
   FROM user_profiles
  WHERE (user_profiles.id = auth.uid()))));
CREATE POLICY company_users_service_types ON public.service_types FOR ALL TO authenticated
  USING ((company_id IN ( SELECT user_profiles.company_id
   FROM user_profiles
  WHERE (user_profiles.id = auth.uid()))));
CREATE POLICY global_admin_all_service_types ON public.service_types FOR ALL TO authenticated
  USING (is_global_admin());
CREATE POLICY "Users can delete devices in their company" ON public.client_location_devices FOR DELETE
  USING ((location_id IN ( SELECT cl.id
   FROM (client_locations cl
     JOIN clients c ON ((c.id = cl.client_id)))
  WHERE (c.company_id = ( SELECT user_profiles.company_id
           FROM user_profiles
          WHERE (user_profiles.id = auth.uid()))))));
CREATE POLICY "Users can insert devices in their company" ON public.client_location_devices FOR INSERT
  WITH CHECK ((location_id IN ( SELECT cl.id
   FROM (client_locations cl
     JOIN clients c ON ((c.id = cl.client_id)))
  WHERE (c.company_id = ( SELECT user_profiles.company_id
           FROM user_profiles
          WHERE (user_profiles.id = auth.uid()))))));
CREATE POLICY "Users can update devices in their company" ON public.client_location_devices FOR UPDATE
  USING ((location_id IN ( SELECT cl.id
   FROM (client_locations cl
     JOIN clients c ON ((c.id = cl.client_id)))
  WHERE (c.company_id = ( SELECT user_profiles.company_id
           FROM user_profiles
          WHERE (user_profiles.id = auth.uid()))))));
CREATE POLICY "Users can view devices from their company" ON public.client_location_devices FOR SELECT
  USING ((location_id IN ( SELECT cl.id
   FROM (client_locations cl
     JOIN clients c ON ((c.id = cl.client_id)))
  WHERE (c.company_id = ( SELECT user_profiles.company_id
           FROM user_profiles
          WHERE (user_profiles.id = auth.uid()))))));
CREATE POLICY company_users_client_location_devices ON public.client_location_devices FOR ALL TO authenticated
  USING ((location_id IN ( SELECT cl.id
   FROM (client_locations cl
     JOIN clients c ON ((cl.client_id = c.id)))
  WHERE (c.company_id IN ( SELECT user_profiles.company_id
           FROM user_profiles
          WHERE (user_profiles.id = auth.uid()))))));
CREATE POLICY global_admin_all_client_location_devices ON public.client_location_devices FOR ALL TO authenticated
  USING (is_global_admin());
CREATE POLICY technician_warehouses_admin_all ON public.technician_warehouses FOR ALL TO authenticated
  USING ((EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = ANY (ARRAY['company_admin'::text, 'global_admin'::text]))))));
CREATE POLICY technician_warehouses_own ON public.technician_warehouses FOR SELECT TO authenticated
  USING ((technician_id = auth.uid()));
CREATE POLICY company_users_scheduled_services ON public.scheduled_services FOR ALL TO authenticated
  USING ((company_id IN ( SELECT user_profiles.company_id
   FROM user_profiles
  WHERE (user_profiles.id = auth.uid()))))
  WITH CHECK ((company_id IN ( SELECT user_profiles.company_id
   FROM user_profiles
  WHERE (user_profiles.id = auth.uid()))));
CREATE POLICY global_admin_all_scheduled_services ON public.scheduled_services FOR ALL TO authenticated
  USING (is_global_admin());
CREATE POLICY technician_assigned_services_view ON public.scheduled_services FOR SELECT TO authenticated
  USING (((technician_id = auth.uid()) OR (company_id IN ( SELECT user_profiles.company_id
   FROM user_profiles
  WHERE (user_profiles.id = auth.uid())))));
CREATE POLICY technician_view_assigned_services ON public.scheduled_services FOR SELECT TO authenticated
  USING (((technician_id = auth.uid()) AND (company_id IN ( SELECT user_profiles.company_id
   FROM user_profiles
  WHERE (user_profiles.id = auth.uid())))));
CREATE POLICY "Company admin can manage their client types" ON public.client_types FOR ALL TO authenticated
  USING ((EXISTS ( SELECT 1
   FROM user_profiles p
  WHERE ((p.id = auth.uid()) AND (p.company_id = client_types.company_id) AND (p.role = 'company_admin'::text)))));
CREATE POLICY "Company users can view their client types" ON public.client_types FOR SELECT TO authenticated
  USING ((EXISTS ( SELECT 1
   FROM user_profiles p
  WHERE ((p.id = auth.uid()) AND (p.company_id = client_types.company_id)))));
CREATE POLICY "Global admin can manage all client types" ON public.client_types FOR ALL TO authenticated
  USING ((EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'global_admin'::text)))));
CREATE POLICY "Users can insert expense items in their company" ON public.expense_items FOR INSERT
  WITH CHECK ((expense_id IN ( SELECT expenses.id
   FROM expenses
  WHERE (expenses.company_id IN ( SELECT user_profiles.company_id
           FROM user_profiles
          WHERE (user_profiles.id = auth.uid()))))));
CREATE POLICY "Users can update expense items in their company" ON public.expense_items FOR UPDATE
  USING ((expense_id IN ( SELECT expenses.id
   FROM expenses
  WHERE (expenses.company_id IN ( SELECT user_profiles.company_id
           FROM user_profiles
          WHERE (user_profiles.id = auth.uid()))))));
CREATE POLICY "Users can view expense items from their company" ON public.expense_items FOR SELECT
  USING ((expense_id IN ( SELECT expenses.id
   FROM expenses
  WHERE (expenses.company_id IN ( SELECT user_profiles.company_id
           FROM user_profiles
          WHERE (user_profiles.id = auth.uid()))))));
CREATE POLICY admin_company_requests ON public.stock_requests FOR ALL TO authenticated
  USING ((company_id IN ( SELECT user_profiles.company_id
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = ANY (ARRAY['company_admin'::text, 'global_admin'::text]))))));
CREATE POLICY company_admin_requests ON public.stock_requests FOR ALL
  USING ((company_id IN ( SELECT user_profiles.company_id
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = ANY (ARRAY['company_admin'::text, 'global_admin'::text]))))));
CREATE POLICY technician_own_requests ON public.stock_requests FOR ALL TO authenticated
  USING ((technician_id = auth.uid()));
CREATE POLICY "Technicians can manage their service photos" ON public.service_photos FOR ALL
  USING (true);
CREATE POLICY company_users_device_type_custom_fields ON public.device_type_custom_fields FOR ALL TO authenticated
  USING ((device_type_id IN ( SELECT device_types.id
   FROM device_types
  WHERE ((device_types.company_id IS NULL) OR (device_types.company_id IN ( SELECT user_profiles.company_id
           FROM user_profiles
          WHERE (user_profiles.id = auth.uid())))))));
CREATE POLICY global_admin_all_device_type_custom_fields ON public.device_type_custom_fields FOR ALL TO authenticated
  USING (is_global_admin());
CREATE POLICY "Users can manage device inspections" ON public.device_inspections FOR ALL TO authenticated
  USING ((EXISTS ( SELECT 1
   FROM ((service_executions se
     JOIN scheduled_services ss ON ((se.scheduled_service_id = ss.id)))
     JOIN user_profiles up ON ((up.id = auth.uid())))
  WHERE ((se.id = device_inspections.service_execution_id) AND ((up.role = ANY (ARRAY['global_admin'::text, 'company_admin'::text])) OR (ss.technician_id = auth.uid()) OR (up.company_id = ss.company_id))))));
CREATE POLICY company_users_device_inspections ON public.device_inspections FOR ALL TO authenticated
  USING ((service_execution_id IN ( SELECT se.id
   FROM (service_executions se
     JOIN scheduled_services ss ON ((se.scheduled_service_id = ss.id)))
  WHERE (ss.company_id IN ( SELECT user_profiles.company_id
           FROM user_profiles
          WHERE (user_profiles.id = auth.uid()))))));
CREATE POLICY global_admin_all_device_inspections ON public.device_inspections FOR ALL TO authenticated
  USING (is_global_admin());
CREATE POLICY admin_device_type_products ON public.device_type_products FOR ALL TO authenticated
  USING ((EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = ANY (ARRAY['company_admin'::text, 'global_admin'::text]))))));
CREATE POLICY technician_read_device_type_products ON public.device_type_products FOR SELECT TO authenticated
  USING ((EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'technician'::text)))));
