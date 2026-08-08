-- Las politicas INSERT/UPDATE del bucket "certificates" (creadas en
-- 20260808000003) quedaron sin restriccion de autenticacion -- a
-- diferencia del resto de los buckets (service-photos exige
-- auth.role() = 'authenticated', support-attachments exige
-- auth.uid() IS NOT NULL), estas dos usaban with_check = bucket_id = 'certificates'
-- sin ninguna condicion sobre el usuario, permitiendo que cualquiera
-- con la clave anon publica subiera o sobrescribiera certificados sin
-- iniciar sesion.

DROP POLICY "Authenticated users can upload certificates" ON storage.objects;
DROP POLICY "Authenticated users can update certificates" ON storage.objects;

CREATE POLICY "Authenticated users can upload certificates"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'certificates' AND auth.role() = 'authenticated');

CREATE POLICY "Authenticated users can update certificates"
  ON storage.objects FOR UPDATE
  USING (bucket_id = 'certificates' AND auth.role() = 'authenticated');
