-- Seis vistas quedaron creadas con SECURITY DEFINER (comportamiento por
-- defecto al usar CREATE VIEW sin especificarlo en versiones antiguas de
-- Postgres/algunas migraciones historicas). Eso hace que se ejecuten con
-- los privilegios del dueño de la vista, ignorando por completo las
-- politicas RLS de las tablas que consultan.
--
-- Combinado con que estas vistas tenian ademas GRANT SELECT para el rol
-- "anon" (heredado del GRANT por defecto sobre el schema public), esto
-- significaba que cualquiera con la clave publica anon de Supabase --
-- expuesta en el frontend, sin necesidad de iniciar sesion -- podia leer
-- gasto de tecnicos, movimientos de inventario, dispositivos de clientes
-- y resumenes de verificacion de servicios de TODAS las empresas, sin
-- ningun filtro de RLS.
--
-- Se corrige en dos partes:
-- 1. SET (security_invoker = on): la vista pasa a ejecutarse con los
--    permisos y RLS del usuario que consulta, no del dueño.
-- 2. REVOKE de "anon": estas vistas son datos internos de negocio, nunca
--    debieron ser legibles sin autenticacion. El rol "authenticated"
--    mantiene acceso, ya filtrado correctamente por las politicas RLS de
--    las tablas base (confirmado: clients, service_executions,
--    inventory_products, client_location_devices, user_profiles, etc.
--    tienen RLS habilitado con politicas por empresa/rol).

ALTER VIEW public.v_devices_complete SET (security_invoker = on);
ALTER VIEW public.service_verification_summary SET (security_invoker = on);
ALTER VIEW public.v_stock_deficit_services SET (security_invoker = on);
ALTER VIEW public.v_technician_spending_30d SET (security_invoker = on);
ALTER VIEW public.v_top_consumed_products SET (security_invoker = on);
ALTER VIEW public.v_recent_inventory_movements SET (security_invoker = on);

REVOKE ALL ON public.v_devices_complete FROM anon;
REVOKE ALL ON public.service_verification_summary FROM anon;
REVOKE ALL ON public.v_stock_deficit_services FROM anon;
REVOKE ALL ON public.v_technician_spending_30d FROM anon;
REVOKE ALL ON public.v_top_consumed_products FROM anon;
REVOKE ALL ON public.v_recent_inventory_movements FROM anon;
