-- Add billing fields to client_locations table
ALTER TABLE client_locations 
ADD COLUMN IF NOT EXISTS billing_currency VARCHAR(10),
ADD COLUMN IF NOT EXISTS billing_amount DECIMAL(15, 2),
ADD COLUMN IF NOT EXISTS payment_method VARCHAR(50),
ADD COLUMN IF NOT EXISTS uf_to_clp_rate DECIMAL(15, 2),
ADD COLUMN IF NOT EXISTS billing_amount_clp DECIMAL(15, 2);

-- Add computed column comment
COMMENT ON COLUMN client_locations.billing_amount_clp IS 'Monto en CLP (calculado automáticamente si billing_currency es UF)';
COMMENT ON COLUMN client_locations.uf_to_clp_rate IS 'Tasa de conversión UF a CLP utilizada';

-- Create function to update CLP amount when UF amount changes
CREATE OR REPLACE FUNCTION update_billing_clp()
RETURNS TRIGGER AS $$
BEGIN
    -- If currency is UF and amount is set, we'll calculate CLP (app will provide the rate)
    IF NEW.billing_currency = 'UF' AND NEW.billing_amount IS NOT NULL AND NEW.uf_to_clp_rate IS NOT NULL THEN
        NEW.billing_amount_clp := NEW.billing_amount * NEW.uf_to_clp_rate;
    ELSIF NEW.billing_currency = 'CLP' THEN
        NEW.billing_amount_clp := NEW.billing_amount;
        NEW.uf_to_clp_rate := NULL;
    ELSE
        NEW.billing_amount_clp := NULL;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger
DROP TRIGGER IF EXISTS trigger_update_billing_clp ON client_locations;
CREATE TRIGGER trigger_update_billing_clp
    BEFORE INSERT OR UPDATE OF billing_amount, billing_currency, uf_to_clp_rate
    ON client_locations
    FOR EACH ROW
    EXECUTE FUNCTION update_billing_clp();
