# Scripts históricos

Estos 207 archivos son el registro de **cómo se llegó al esquema actual**, no la
fuente de verdad de la base de datos.

## No los ejecutes

La fuente de verdad es [`supabase/migrations/`](../../supabase/migrations/). Estos
scripts se acumularon antes de que existiera control de versiones del esquema, y
correr uno hoy puede romper la base.

Razones concretas, todas verificadas contra la base real (ver
[`docs/auditoria-scripts-sql.md`](../../docs/auditoria-scripts-sql.md)):

- **24 objetos declarados acá nunca se ejecutaron** (10 tablas, 2 vistas, 12
  funciones). Fueron reemplazados por generaciones posteriores del esquema.
- **Hay varias versiones del mismo módulo**: `create-operational-system.sql`,
  `-v2`, `-fixed`, `-complete`. No hay forma de saber cuál corrió.
- **Algunos usan patrones incompatibles con Supabase.** Por ejemplo, las
  políticas RLS de `create-service-invoices-system.sql` usaban
  `current_setting('app.current_company_id')`, una variable que PostgREST nunca
  define: habrían fallado al ejecutarse.
- **Otros incluyen correcciones de datos automáticas** que inventan valores
  comerciales. `prevent-orphaned-active-companies.sql` creaba suscripciones con
  precio y plazo fijos para cualquier empresa inconsistente.

## Para qué sirven

Como referencia arqueológica. Si alguna vez te preguntas por qué una tabla tiene
una columna con nombre raro (`financial_incomes.work_order_id` apuntando a
`scheduled_services`, por ejemplo), la respuesta suele estar acá.

## Cambios de esquema nuevos

Van en `supabase/migrations/` con el formato `YYYYMMDDHHMMSS_descripcion.sql`.
