-- =====================================================
-- FIX ALL RLS POLICIES (CRIT #5-8)
-- Run this migration to fix security issues
-- =====================================================

-- Helper function to get current user's company_id
CREATE OR REPLACE FUNCTION get_user_company_id()
RETURNS UUID AS $$
  SELECT company_id FROM user_profiles WHERE id = auth.uid() LIMIT 1;
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- Helper function to get current user's role
CREATE OR REPLACE FUNCTION get_user_role()
RETURNS TEXT AS $$
  SELECT role FROM user_profiles WHERE id = auth.uid() LIMIT 1;
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- =====================================================
-- CRIT #5: Fix support_tickets RLS (data leak)
-- =====================================================

-- Drop ALL existing policies on support_tickets
DO $$ BEGIN
  DROP POLICY IF EXISTS "Allow all access to support_tickets" ON support_tickets;
  DROP POLICY IF EXISTS "support_tickets_all" ON support_tickets;
  DROP POLICY IF EXISTS "Allow authenticated full access" ON support_tickets;
  DROP POLICY IF EXISTS "Global admin can manage all support tickets" ON support_tickets;
  DROP POLICY IF EXISTS "Company admin can manage company support tickets" ON support_tickets;
  DROP POLICY IF EXISTS "support_tickets_technician_own" ON support_tickets;
  DROP POLICY IF EXISTS "support_tickets_admin_company" ON support_tickets;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

ALTER TABLE support_tickets ENABLE ROW LEVEL SECURITY;

-- Users can see/insert tickets they created or are assigned to
CREATE POLICY "support_tickets_user_own"
  ON support_tickets FOR ALL
  USING (
    auth.uid() = created_by
    OR auth.uid() = assigned_to
  )
  WITH CHECK (
    auth.uid() = created_by
  );

-- Admins: can see all tickets for their company
CREATE POLICY "support_tickets_admin_company"
  ON support_tickets FOR ALL
  USING (
    get_user_role() IN ('company_admin', 'admin', 'global_admin')
    AND (company_id = get_user_company_id() OR company_id IS NULL)
  )
  WITH CHECK (
    get_user_role() IN ('company_admin', 'admin', 'global_admin')
  );

-- =====================================================
-- CRIT #6: Fix routes RLS (no RLS at all)
-- =====================================================

DO $$ BEGIN
  ALTER TABLE routes ENABLE ROW LEVEL SECURITY;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

DO $$ BEGIN
  DROP POLICY IF EXISTS "routes_all" ON routes;
  DROP POLICY IF EXISTS "Allow all access to routes" ON routes;
  DROP POLICY IF EXISTS "routes_company_read" ON routes;
  DROP POLICY IF EXISTS "routes_admin_manage" ON routes;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

-- Users can only see routes for their company
CREATE POLICY "routes_company_read"
  ON routes FOR SELECT
  USING (company_id = get_user_company_id());

-- Admins can manage routes
CREATE POLICY "routes_admin_manage"
  ON routes FOR ALL
  USING (
    get_user_role() IN ('company_admin', 'admin', 'global_admin')
    AND company_id = get_user_company_id()
  )
  WITH CHECK (
    get_user_role() IN ('company_admin', 'admin', 'global_admin')
    AND company_id = get_user_company_id()
  );

-- =====================================================
-- CRIT #7: Fix service_invoices RLS
-- =====================================================

DO $$ BEGIN
  ALTER TABLE service_invoices ENABLE ROW LEVEL SECURITY;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

DO $$ BEGIN
  DROP POLICY IF EXISTS "service_invoices_all" ON service_invoices;
  DROP POLICY IF EXISTS "Allow all access to service_invoices" ON service_invoices;
  DROP POLICY IF EXISTS "service_invoices_company_read" ON service_invoices;
  DROP POLICY IF EXISTS "service_invoices_admin_manage" ON service_invoices;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

-- Users can see invoices for their company
CREATE POLICY "service_invoices_company_read"
  ON service_invoices FOR SELECT
  USING (
    company_id = get_user_company_id()
  );

-- Admins can manage invoices
CREATE POLICY "service_invoices_admin_manage"
  ON service_invoices FOR ALL
  USING (
    get_user_role() IN ('company_admin', 'admin', 'global_admin')
    AND company_id = get_user_company_id()
  )
  WITH CHECK (
    get_user_role() IN ('company_admin', 'admin', 'global_admin')
    AND company_id = get_user_company_id()
  );

-- =====================================================
-- CRIT #8: Restrict technician permissions
-- =====================================================

-- Fix clients: technicians should NOT have full access
DO $$ BEGIN
  DROP POLICY IF EXISTS "clients_all_authenticated" ON clients;
  DROP POLICY IF EXISTS "Allow all access to clients" ON clients;
  DROP POLICY IF EXISTS "clients_admin_manage" ON clients;
  DROP POLICY IF EXISTS "clients_technician_read" ON clients;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

CREATE POLICY "clients_admin_manage"
  ON clients FOR ALL
  USING (
    get_user_role() IN ('company_admin', 'admin', 'global_admin')
    AND company_id = get_user_company_id()
  )
  WITH CHECK (
    get_user_role() IN ('company_admin', 'admin', 'global_admin')
    AND company_id = get_user_company_id()
  );

CREATE POLICY "clients_technician_read"
  ON clients FOR SELECT
  USING (
    company_id = get_user_company_id()
  );

-- Fix expenses: technicians should NOT have full access
DO $$ BEGIN
  DROP POLICY IF EXISTS "expenses_all_authenticated" ON expenses;
  DROP POLICY IF EXISTS "Allow all access to expenses" ON expenses;
  DROP POLICY IF EXISTS "expenses_admin_manage" ON expenses;
  DROP POLICY IF EXISTS "expenses_technician_read" ON expenses;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

CREATE POLICY "expenses_admin_manage"
  ON expenses FOR ALL
  USING (
    get_user_role() IN ('company_admin', 'admin', 'global_admin')
    AND company_id = get_user_company_id()
  )
  WITH CHECK (
    get_user_role() IN ('company_admin', 'admin', 'global_admin')
    AND company_id = get_user_company_id()
  );

CREATE POLICY "expenses_technician_read"
  ON expenses FOR SELECT
  USING (
    company_id = get_user_company_id()
  );

-- Fix inventory_products: technicians should read only
DO $$ BEGIN
  DROP POLICY IF EXISTS "inventory_products_all_authenticated" ON inventory_products;
  DROP POLICY IF EXISTS "Allow all access to inventory_products" ON inventory_products;
  DROP POLICY IF EXISTS "inventory_products_admin_manage" ON inventory_products;
  DROP POLICY IF EXISTS "inventory_products_technician_read" ON inventory_products;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

CREATE POLICY "inventory_products_admin_manage"
  ON inventory_products FOR ALL
  USING (
    get_user_role() IN ('company_admin', 'admin', 'global_admin')
    AND company_id = get_user_company_id()
  )
  WITH CHECK (
    get_user_role() IN ('company_admin', 'admin', 'global_admin')
    AND company_id = get_user_company_id()
  );

CREATE POLICY "inventory_products_technician_read"
  ON inventory_products FOR SELECT
  USING (
    company_id = get_user_company_id()
  );
