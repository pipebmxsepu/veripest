-- =====================================================
-- Add billing fields to client_locations
-- =====================================================

-- Billing fields for service pricing per location
ALTER TABLE client_locations ADD COLUMN IF NOT EXISTS flat_rate_per_visit NUMERIC(12,2) DEFAULT 0;
ALTER TABLE client_locations ADD COLUMN IF NOT EXISTS billing_currency VARCHAR(3) DEFAULT 'CLP';
ALTER TABLE client_locations ADD COLUMN IF NOT EXISTS billing_frequency VARCHAR(20) DEFAULT 'per_visit';
ALTER TABLE client_locations ADD COLUMN IF NOT EXISTS payment_terms_days INTEGER DEFAULT 30;

COMMENT ON COLUMN client_locations.flat_rate_per_visit IS 'Price per service visit in the billing currency';
COMMENT ON COLUMN client_locations.billing_currency IS 'CLP or UF';
COMMENT ON COLUMN client_locations.billing_frequency IS 'per_visit, monthly, quarterly, yearly';
COMMENT ON COLUMN client_locations.payment_terms_days IS 'Payment terms in days';
