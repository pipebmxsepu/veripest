-- Guarda una copia inmutable de la firma original del cliente, separada de
-- client_signature_url (que el admin ahora puede editar/reemplazar desde el
-- portal). Permite "revertir a la firma original" si el admin se equivoca.
alter table service_executions
  add column if not exists original_signature_url text;

-- Backfill: para ejecuciones ya firmadas, la firma actual es la original.
update service_executions
set original_signature_url = client_signature_url
where client_signature_url is not null
  and original_signature_url is null;
