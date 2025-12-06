-- Agregar campos de facturación a la tabla clients
-- Ejecutar después de add-client-fields-for-wizard.sql

-- Agregar columnas de facturación
ALTER TABLE clients
ADD COLUMN IF NOT EXISTS billing_currency text CHECK (billing_currency IN ('UF', 'CLP')),
ADD COLUMN IF NOT EXISTS billing_amount numeric(10, 2);

-- Comentarios
COMMENT ON COLUMN clients.billing_currency IS 'Moneda de cobro: UF o CLP';
COMMENT ON COLUMN clients.billing_amount IS 'Monto a cobrar al cliente (opcional)';

-- Verificación
SELECT 
    'Campos de facturación agregados correctamente' as info,
    column_name,
    data_type,
    is_nullable
FROM information_schema.columns
WHERE table_name = 'clients'
AND column_name IN ('billing_currency', 'billing_amount')
ORDER BY column_name;
