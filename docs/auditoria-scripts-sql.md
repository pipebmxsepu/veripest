# Auditoría de los 207 scripts SQL contra la base real

Fecha: 2026-08-06 · Proyecto Supabase `bamvucugcbncdibimbqv` (VeriPest)

Se compararon los 207 archivos de `scripts/` contra el esquema real de `public`,
en ambas direcciones: lo declarado que no existe, y lo que existe sin haber sido
declarado.

## Resumen

| | Declarado en scripts | Existe en la base |
|---|---|---|
| Tablas | 87 | 83 |
| Vistas | 10 | 7 |
| Funciones | 41 | 30 |

## A. Declarado en scripts pero ausente de la base

Objetos que alguien escribió y nunca se ejecutaron.

### Tablas (10)

| Tabla | Script de origen |
|---|---|
| `client_statuses` | `create-system-configuration-tables.sql` |
| `document_types` | `create-system-configuration-tables.sql` |
| `pest_conditions` | `create-system-configuration-tables.sql` |
| `week_days` | `create-system-configuration-tables.sql` |
| `company_clients` | `create-services-system-tables.sql` |
| `service_units` | `create-services-system-tables.sql` |
| `service_product_applications` | `create-services-system-tables.sql` |
| `company_expenses` | `create-operational-system-tables.sql` |
| `service_income` | `create-operational-system-tables.sql` |
| `service_unit_details` | `create-operational-system-tables.sql` |

Se concentran en tres scripts. Los dos últimos (`create-services-system-tables`,
`create-operational-system-tables`) fueron reemplazados por generaciones
posteriores: `scheduled_services`, `service_executions`, `expenses` y
`financial_incomes` ocupan hoy ese lugar.

### Vistas (2)

- `v_collection_summary` — de `create-service-invoices-system.sql`. Sin impacto:
  `getCollectionSummary()` calcula el resumen consultando `service_invoices`
  directamente, no la vista.
- `v_services_without_devices` — de `migrate-service-based-devices.sql`.

### Funciones (12)

`create_low_stock_alert`, `create_service_income`, `update_average_cost`,
`update_billing_clp`, `update_client_next_service`, `update_inventory_stock`,
`update_main_warehouse_stock_on_purchase`, `update_product_stock`,
`update_support_ticket_timestamps`, `validate_device_zone`,
`validate_company_billing_status`, `prevent_inconsistent_company_status`.

Las dos últimas vienen de `prevent-orphaned-active-companies.sql`, que buscaba
impedir empresas activas sin suscripción válida. Esa validación **no existe** en
la base: hoy nada impide ese estado inconsistente.

## B. ¿Cuánto de eso rompe el sistema?

De los 24 objetos ausentes, el código referencia **4**, todos en el mismo archivo:

```
actions/system-config.ts:52   .from("client_statuses")
actions/system-config.ts:112  .from("pest_conditions")
actions/system-config.ts:132  .from("document_types")
actions/system-config.ts:151  .from("week_days")
```

**Ningún componente importa `system-config.ts`.** Es código muerto, no un módulo
roto en producción. Sus otras cuatro funciones (`getServiceFrequencies`,
`getServiceStatuses`, `getUnitsOfMeasure`, `getPaymentMethods`) sí apuntan a
tablas que existen, pero tampoco se usan.

Conclusión: **el módulo de facturación era la excepción, no la regla.** Era el
único caso de UI + actions + tablas faltantes. El resto de lo no ejecutado es
esquema abandonado que no afecta el funcionamiento.

## C. El hallazgo inverso, y el más serio

Seis tablas existen en la base y **ningún script las crea**:

- `companies`
- `client_services`
- `financial_expenses`
- `financial_incomes`
- `service_assigned_technicians`
- `service_photos`

Entre ellas está **`companies`**, la raíz del modelo multi-tenant: de ella
dependen `clients`, `user_profiles`, `scheduled_services` y prácticamente todo
lo demás.

Se crearon a mano en el editor SQL de Supabase, sin dejar rastro en el
repositorio. La consecuencia concreta: **hoy el repositorio no puede reconstruir
la base de datos.** Si el proyecto se pierde o hay que levantar un entorno de
pruebas, no existe forma determinista de recrearlo.

## Recomendaciones

1. **Generar un esquema base versionado** con `pg_dump --schema-only` del estado
   actual, como migración inicial. Resuelve el punto C: a partir de ahí el
   repositorio sí describe la base completa.
2. **Archivar `scripts/`** en `scripts/historico/` con un README que explique que
   son el registro de cómo se llegó acá, no la fuente de verdad. Evita que
   alguien vuelva a ejecutar un script obsoleto.
3. **Borrar `actions/system-config.ts`** o crear sus 4 tablas faltantes, según si
   el módulo de configuración del sistema se va a construir o no.
4. **Decidir sobre `prevent-orphaned-active-companies.sql`**: la validación que
   impedía empresas activas sin suscripción nunca se aplicó. Para un SaaS que
   cobra por suscripción, vale la pena revisarlo.
