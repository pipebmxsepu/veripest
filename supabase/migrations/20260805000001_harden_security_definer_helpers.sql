-- Fija search_path en las funciones SECURITY DEFINER que sostienen todas las
-- politicas RLS. Sin esto, un atacante capaz de crear objetos puede anteponer
-- un esquema con su propia tabla user_profiles y falsear la respuesta.
--
-- is_global_admin() ya tenia SET search_path; estas dos no.
-- Solo cambian los atributos: el cuerpo queda identico.

ALTER FUNCTION public.get_user_company_id()          SET search_path = public, pg_temp;
ALTER FUNCTION public.get_user_company_id(uuid)      SET search_path = public, pg_temp;
ALTER FUNCTION public.get_user_role()                SET search_path = public, pg_temp;
ALTER FUNCTION public.get_user_role(uuid)            SET search_path = public, pg_temp;
ALTER FUNCTION public.is_global_admin(uuid)          SET search_path = public, pg_temp;

-- Estas funciones deciden permisos; nadie sin sesion deberia poder invocarlas.
REVOKE EXECUTE ON FUNCTION public.get_user_company_id()     FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_user_company_id(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_user_role()           FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_user_role(uuid)       FROM anon;
REVOKE EXECUTE ON FUNCTION public.is_global_admin()         FROM anon;
REVOKE EXECUTE ON FUNCTION public.is_global_admin(uuid)     FROM anon;
