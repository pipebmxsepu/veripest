-- Fija search_path en las funciones SECURITY DEFINER que sostienen todas las
-- politicas RLS. Sin esto, un atacante capaz de crear objetos puede anteponer
-- un esquema con su propia tabla user_profiles y falsear la respuesta.
--
-- is_global_admin() ya tenia SET search_path; las demas no.
-- Solo cambian los atributos: el cuerpo de cada funcion queda identico.

ALTER FUNCTION public.get_user_company_id()             SET search_path = public, pg_temp;
ALTER FUNCTION public.get_user_company_id(uuid)         SET search_path = public, pg_temp;
ALTER FUNCTION public.get_user_role()                   SET search_path = public, pg_temp;
ALTER FUNCTION public.get_user_role(uuid)               SET search_path = public, pg_temp;
ALTER FUNCTION public.is_global_admin(uuid)             SET search_path = public, pg_temp;
ALTER FUNCTION public.is_company_admin_for_user(uuid)   SET search_path = public, pg_temp;

-- Estas funciones deciden permisos y quedan expuestas como endpoints RPC en
-- /rest/v1/rpc/. Nadie sin sesion deberia poder invocarlas.
--
-- Ojo: hay que revocar a PUBLIC, no a anon. anon no tiene el permiso concedido
-- directamente, lo hereda de PUBLIC, al que Postgres le da EXECUTE por defecto
-- en toda funcion nueva. Un REVOKE ... FROM anon es un no-op silencioso.
--
-- Y despues hay que volver a conceder a authenticated de forma explicita: las
-- politicas RLS invocan estas funciones con el rol de quien consulta, asi que
-- sin este GRANT toda politica que las use falla.
REVOKE EXECUTE ON FUNCTION public.get_user_company_id()           FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_user_company_id(uuid)       FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_user_role()                 FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_user_role(uuid)             FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_global_admin()               FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_global_admin(uuid)           FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_company_admin_for_user(uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.get_user_company_id()           TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_user_company_id(uuid)       TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_user_role()                 TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_user_role(uuid)             TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_global_admin()               TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_global_admin(uuid)           TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_company_admin_for_user(uuid) TO authenticated, service_role;
