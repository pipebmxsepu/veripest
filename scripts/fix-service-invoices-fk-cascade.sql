-- Fix: Change service_invoices FK from ON DELETE RESTRICT to ON DELETE SET NULL
-- This allows deleting scheduled_services even if invoices exist (invoices keep financial data, lose service reference)
-- The application layer blocks deletion when invoices exist, this is just a safety net

-- 1. Drop the existing RESTRICT constraint
ALTER TABLE service_invoices
  DROP CONSTRAINT IF EXISTS service_invoices_scheduled_service_id_fkey;

-- 2. Add new SET NULL constraint
ALTER TABLE service_invoices
  ADD CONSTRAINT service_invoices_scheduled_service_id_fkey
    FOREIGN KEY (scheduled_service_id)
    REFERENCES scheduled_services(id)
    ON DELETE SET NULL;

-- 3. Also fix service_execution_id FK — change RESTRICT to CASCADE (execution should be deleted if service is deleted)
-- Note: service_executions already has its own CASCADE FK to scheduled_services,
-- but service_invoices also references service_executions — change that to SET NULL too
ALTER TABLE service_invoices
  DROP CONSTRAINT IF EXISTS service_invoices_service_execution_id_fkey;

ALTER TABLE service_invoices
  ADD CONSTRAINT service_invoices_service_execution_id_fkey
    FOREIGN KEY (service_execution_id)
    REFERENCES service_executions(id)
    ON DELETE SET NULL;
