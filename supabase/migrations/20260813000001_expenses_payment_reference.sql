-- El dialogo de registrar pago recolecta la referencia de pago (n° de
-- transferencia/cheque), obligatoria para metodos no-efectivo, pero nunca
-- se guardaba: no existia columna para eso y registerExpensePayment no la
-- reenviaba a updateExpensePayment.
alter table expenses add column if not exists payment_reference text;
