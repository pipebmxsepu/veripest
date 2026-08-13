-- support_tickets_select_policy / update_policy / delete_policy solo exigian
-- auth.role() = 'authenticated', sin ningun filtro de empresa. Al ser
-- policies PERMISSIVE adicionales, se combinan con OR junto a las policies
-- correctamente acotadas (support_tickets_company_read, support_tickets_admin_manage),
-- por lo que cualquier usuario autenticado -- tecnico o company_admin --
-- podia leer, editar o eliminar los tickets de TODAS las empresas.
drop policy if exists support_tickets_select_policy on support_tickets;
drop policy if exists support_tickets_update_policy on support_tickets;
drop policy if exists support_tickets_delete_policy on support_tickets;

-- support_tickets_admin_manage tampoco acotaba por empresa: un company_admin
-- podia gestionar (editar/eliminar) tickets de otras empresas con tal de
-- tener ese rol. Los flujos que dependen de esta policy (updateSupportTicket,
-- deleteSupportTicket, updateTicketStatus) son del panel de administracion
-- global (/admin/support) y deben seguir permitiendo a global_admin/admin
-- gestionar cualquier ticket; un company_admin solo debe poder gestionar los
-- de su propia empresa.
drop policy if exists support_tickets_admin_manage on support_tickets;
create policy support_tickets_admin_manage on support_tickets
  for all
  using (
    get_user_role() = any (array['admin', 'global_admin'])
    or (get_user_role() = 'company_admin' and company_id = get_user_company_id())
  )
  with check (
    get_user_role() = any (array['admin', 'global_admin'])
    or (get_user_role() = 'company_admin' and company_id = get_user_company_id())
  );
