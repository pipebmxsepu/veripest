-- Hacer que payment_method sea opcional (permitir NULL)
-- y agregar valores por defecto apropiados

-- Primero, eliminar el constraint existente
ALTER TABLE clients DROP CONSTRAINT IF EXISTS clients_payment_method_check;

-- Recrear el constraint permitiendo NULL
ALTER TABLE clients ADD CONSTRAINT clients_payment_method_check 
  CHECK (payment_method IS NULL OR payment_method IN ('transfer', 'check', 'cash', 'invoice'));

-- Hacer lo mismo con billing_currency
ALTER TABLE clients DROP CONSTRAINT IF EXISTS clients_billing_currency_check;
ALTER TABLE clients ADD CONSTRAINT clients_billing_currency_check 
  CHECK (billing_currency IS NULL OR billing_currency IN ('UF', 'CLP'));

-- Hacer lo mismo con service_frequency
ALTER TABLE clients DROP CONSTRAINT IF EXISTS clients_service_frequency_check;
ALTER TABLE clients ADD CONSTRAINT clients_service_frequency_check 
  CHECK (service_frequency IS NULL OR service_frequency IN ('monthly', 'bimonthly', 'quarterly', 'four_monthly', 'semiannual', 'annual', 'on_demand', 'not_defined'));
