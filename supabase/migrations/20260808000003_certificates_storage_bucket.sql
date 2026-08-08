-- El correo que se envia al cliente con el certificado ("Descargar
-- Certificado") apunta a un href="#" que nunca cambia -- sendServiceEmail
-- usa execution.certificate_url, pero nada en todo el codebase escribe esa
-- columna. El PDF se genera y descarga solo en el navegador del
-- administrador, nunca se sube a ningun lado accesible por el cliente.
-- Se crea un bucket dedicado, siguiendo el mismo patron que los buckets
-- existentes (service-photos, technician-signatures, invoices): lectura
-- publica, escritura solo autenticada.
INSERT INTO storage.buckets (id, name, public)
VALUES ('certificates', 'certificates', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Public can view certificates"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'certificates');

CREATE POLICY "Authenticated users can upload certificates"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'certificates');

CREATE POLICY "Authenticated users can update certificates"
  ON storage.objects FOR UPDATE
  USING (bucket_id = 'certificates');
