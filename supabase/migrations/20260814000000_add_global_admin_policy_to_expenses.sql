-- expenses solo tenia policies scopeadas a company_id = get_user_company_id(),
-- por lo que un global_admin (sin company_id propio) nunca podia ver gastos
-- de ninguna empresa. financial_incomes ya tenia el patron correcto
-- (financial_incomes_global via is_global_admin()); se replica aqui.
CREATE POLICY "expenses_global_admin" ON expenses
  FOR ALL
  USING (is_global_admin())
  WITH CHECK (is_global_admin());
