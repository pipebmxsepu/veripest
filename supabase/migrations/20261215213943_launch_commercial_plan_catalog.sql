do $$
declare
  offer record;
  existing_plan public.plans%rowtype;
begin
  lock table public.plans in share row exclusive mode;

  for offer in
    select * from (values
      ('Inicio', 34990::numeric, 1, 3, false, 'Para equipos pequeños que quieren ordenar servicios, documentos y cobros.',
        array['Portal administrativo y acceso móvil para técnicos', 'Servicios, certificados PDF y facturas vinculadas', 'Saldos por cliente y sede, abonos parciales y recordatorios manuales']),
      ('Operación', 64990::numeric, 2, 7, false, 'Para equipos que coordinan varias cuadrillas y clientes con más de una sede.',
        array['Incluye el flujo de servicios, certificados y cobranza de Inicio', 'Capacidad para varias cuadrillas y dos cuentas administrativas', 'Pagos distribuidos e informes de cartera por cliente y sede']),
      ('Corporativo', null::numeric, null::integer, null::integer, true, 'Para equipos con más técnicos o necesidades de implementación que requieren una cotización.',
        array['Portal administrativo y acceso móvil para equipos de terreno', 'Servicios, certificados, facturas, abonos y cartera por sede', 'Precio mensual y alcance de implementación acordados con cada empresa'])
    ) as catalog(name, price, admins, technicians, attendance, description, features)
  loop
    if (select count(*) from public.plans where name = offer.name) > 1 then
      raise exception 'Hay más de un plan con nombre %', offer.name;
    end if;

    select * into existing_plan
    from public.plans where name = offer.name
    for update;

    if not found then
      insert into public.plans (name, description, suggested_price, billing_cycle, features, limits, is_active)
      values (offer.name, offer.description, offer.price, 'monthly', to_jsonb(offer.features),
        jsonb_build_object('max_admins', offer.admins, 'max_technicians', offer.technicians,
          'attendance_enabled', offer.attendance), true);
      continue;
    end if;

    if (
      existing_plan.limits->'max_admins' is distinct from coalesce(to_jsonb(offer.admins), 'null'::jsonb)
      or existing_plan.limits->'max_technicians' is distinct from coalesce(to_jsonb(offer.technicians), 'null'::jsonb)
    ) and (
      exists (select 1 from public.companies where plan_id = existing_plan.id)
      or exists (select 1 from public.company_subscriptions where plan_id = existing_plan.id)
    ) then
      raise exception 'El plan % ya tiene empresas o suscripciones asociadas y sus cupos difieren', offer.name;
    end if;

    update public.plans
    set suggested_price = offer.price,
        description = offer.description,
        features = to_jsonb(offer.features),
        limits = coalesce(existing_plan.limits, jsonb_build_object('attendance_enabled', offer.attendance))
          || jsonb_build_object('max_admins', offer.admins, 'max_technicians', offer.technicians),
        billing_cycle = 'monthly',
        is_active = true,
        updated_at = now()
    where id = existing_plan.id;
  end loop;
end;
$$;
