# VeriPest · Perfil y documentos privados

## Estado y alcance

Rama de trabajo: `codex/security-profile-and-document-access`. La migración de perfiles y su reversa se probaron en una instancia descartable de PostgreSQL mediante PGlite. La instancia de prueba tiene dos empresas, perfiles de administrador y técnico, y políticas que representan el límite por empresa. Sirve para verificar el trigger y el comportamiento de las políticas del fixture. La validación con las políticas, datos de prueba y credenciales reales de Supabase demo queda pendiente.

### Perfil

- `supabase/migrations/20261215230658_guard_user_profile_writes.sql` agrega un trigger antes de insertar o actualizar. Lee el perfil del actor desde la sesión autenticada y comprueba que esté activo. Un técnico puede editar sus datos personales. Cambiar el rol, la empresa o el estado de su propia cuenta requiere otra identidad autorizada. Un administrador de empresa puede dar de alta o gestionar técnicos de su empresa y cambiar su estado. El súper admin puede gestionar otras cuentas. Los roles internos de SQL y del servidor conservan el aprovisionamiento autorizado.
- `supabase/rollbacks/20261215230658_guard_user_profile_writes.sql` retira únicamente el trigger y la función nuevos.
- `supabase/tests/profile_write_access.sql` cubre operaciones permitidas y rechazadas después de aplicar la migración, con dos empresas y dos roles, y comprueba la reversa. Para reproducirlo con PostgreSQL, usar una base descartable vacía y un servidor descartable, ejecutar `psql -X -f supabase/tests/profile_write_access.sql` con sesión de base como postgres. La prueba crea sus propias tablas y roles de fixture dentro de una transacción que revierte.

### Otras políticas detectadas

- Clientes. Producción tiene una política amplia para usuarios autenticados de la misma empresa. Conviene restringir escritura por rol antes del piloto, en una migración separada para poder validar las fichas administrativas y las lecturas requeridas en terreno.
- Tickets. Conviene revisar juntos el acceso a los tickets sin empresa y el alta por usuarios autenticados. Definir si los tickets sin empresa pertenecen al soporte global y derivar la empresa de la sesión al crear. Es otro cambio de políticas, con prueba de regresión por separado. La tabla falta en demo.
- La protección de perfiles es una condición previa para confiar en políticas de Storage que lean el rol y la empresa del perfil.

## Documentos públicos inventariados en producción

Los conteos reflejan el momento de la consulta. El inventario de nombres por objeto, la exportación y la verificación de archivos forman parte del respaldo previo al cambio en producción.

| Bucket público | Objetos | Código que construye URLs públicas |
|---|---:|---|
| certificates | 31 | `lib/upload-certificate.ts` |
| technician-signatures | 16 | `actions/users.ts` |
| invoices | 1 | `actions/billing.ts`, `actions/upload.ts`, `actions/financial-incomes.ts` |
| service-photos | 4 | `lib/upload-service-photo.ts` |
| company-documents | 1 | `lib/upload-company-document.ts` |
| support-attachments | 0 | `actions/support.ts` |
| company-logos | 0 | `lib/upload-company-logo.ts`. Revisar su carácter de imagen de marca antes de incluirlo en el alcance de documentos sensibles. |

En ejecuciones de producción existen 3 referencias actuales de certificado a Storage público. La consulta encontró 0 ejecuciones con fecha de envío y 1 con el campo destinatario registrado. Ese campo también se usa para capturar el correo en terreno, por lo que no demuestra entrega. La plantilla antigua del repositorio admite un enlace al certificado. El flujo de demo probado envía archivos adjuntos. La evidencia disponible deja sin confirmar qué enlaces antiguos llegaron efectivamente a clientes.

## Transición de documentos

El orden propuesto es crear rutas privadas y probar descargas antes de activar la restricción de buckets antiguos. Los datos de la aplicación deben guardar una referencia estable al objeto. El servidor verifica sesión, rol, empresa y vínculo con el documento antes de firmar una URL por un plazo corto. Para fotos de terreno, se debe verificar también la asignación del servicio. El mecanismo actual de PDFs privados en demo y el envío de adjuntos dan una base para ese flujo.

La ruta `app/api/service-documents/[executionId]/[kind]/route.ts` ya prepara el acceso de 60 segundos para PDFs guardados en `service-documents`. Verifica empresa y ejecución antes de firmar. `node scripts/tests/service-document-download.cjs` cubre solicitudes sin autorización, referencia de otra empresa, duración solicitada, error de Storage y lectura heredada. La prueba usa un firmador simulado. Falta verificar en demo el vencimiento real y los recorridos de documentos, firmas y fotos. Los buckets públicos siguen abiertos.

| Alternativa para destinatarios históricos | Ventaja | Coste |
|---|---|---|
| Reenviar el PDF por canal aprobado tras validar destinatarios y avisar fecha de corte | El cliente conserva una copia sin depender de un enlace vigente. | Requiere recuperar destinatarios y coordinar reenvíos. El contenido recibido ya está en manos del destinatario. |
| Portal o enlaces nuevos, con acceso verificado y vencimiento | Permite controlar acceso futuro y reemplazar enlaces a pedido. | Requiere implementar y operar la entrega externa. Los enlaces antiguos cambian. |

Los enlaces directos de Storage que ya salieron por correo no pueden transformarse en enlaces con autorización dentro de la aplicación. Tras el corte dependen de un reemplazo enviado al destinatario o del canal de recuperación acordado. **Antes de cualquier reenvío se requiere autorización para contactar destinatarios.**

## Plan habilitado por respaldo y OK PROD

1. Crear respaldo de la base e inventario por objeto de cada bucket afectado. Registrar nombre de objeto, tamaño y, cuando esté disponible, hash calculado sobre la copia. Guardar en destino privado con acceso limitado.
2. Verificar que la copia existe, que el manifiesto concuerda con el original y que se puede restaurar en una base aislada con objetos de muestra. El respaldo de PostgreSQL y el de los archivos son entregables separados.
3. Para perfiles, desplegar la migración versionada, verificar el trigger, repetir comprobaciones acotadas de los flujos autorizados y observar rechazos anómalos. Ante regresión, evaluar primero un ajuste. Aplicar la reversa requiere reconocer que quita la protección nueva.
4. Para documentos, aprobar el canal de sustitución, copiar los objetos y comprobar integridad. Actualizar referencias de forma controlada y verificar lecturas por empresa, descargas de certificados y facturas, expiración, firmas y fotos. Cerrar el acceso antiguo solo tras aprobar el corte.
5. Si falla la transición de Storage, restaurar referencias o recuperar desde copia privada según el paso ejecutado. Reabrir temporalmente un bucket público implicaría reexponer documentos y requeriría una decisión explícita.
