# Inventario de módulos de VeriPest

Este documento describe **lo que el código hace hoy**, leído del repositorio y
contrastado contra la base real. No describe lo que *debería* hacer: eso lo
sabes tú.

**Cómo usarlo:** lee cada módulo y corrige donde me equivoqué. Al final de cada
sección hay preguntas concretas. No hace falta que escribas de cero — basta con
marcar lo que está mal y responder lo que puedas.

Leyenda: ✅ funciona · ⚠️ funciona a medias · 🔴 consulta tablas que no existen · 💀 sin pantalla que lo use

---

## Hallazgo transversal: 7 tablas fantasma

Revisé las 77 tablas que el código consulta contra el esquema real. **Siete no
existen**, y seis de ellas están conectadas a pantallas en uso:

| Tabla inexistente | Archivo | Pantalla afectada |
|---|---|---|
| `services` | `company-details.ts`, `company-metrics.ts`, `services-metrics.ts` | Portada admin, analíticas, ficha de empresa |
| `service_payments` | `services-metrics.ts` | Portada admin |
| `service_reports` | `services-metrics.ts` | Portada admin |
| `service_execution` (singular) | `technician-analytics.ts` | Analíticas de técnicos |
| `devices` | `technician-stock.ts` | Portada del técnico, inventario |
| `documents` | `income.ts` | Diálogos de ingresos |
| `audit_log` | `lib/audit.ts` | Ninguna (💀) |

La tabla real se llama **`scheduled_services`**, no `services`. Y
**`service_executions`** en plural.

**Lo grave es cómo fallan: en silencio.** `services-metrics.ts` captura el error,
lo escribe en consola y devuelve ceros. Es decir, **la portada de tu portal
super admin muestra cero servicios, cero ingresos y cero satisfacción** — no un
mensaje de error. Un dashboard en cero se lee como "no hay actividad", no como
"esto está roto".

---

## Portal Super Admin (`/admin`, rol `global_admin`)

| Módulo | Estado | Qué hace hoy |
|---|---|---|
| **Portada** | 🔴 | Métricas globales. Consulta `services`, `service_payments`, `service_reports` — las tres inexistentes. Muestra ceros |
| **Analíticas** | 🔴 | Tendencias a 12 meses. Mismo problema |
| **Empresas** | ⚠️ | Listado y ficha por empresa. El listado y el detalle consultan `services`; el resto (suscripción, plan, facturas) sí funciona |
| **Facturación** | ✅ | 12 funciones sobre `invoices`, `company_subscriptions`, `plans`. Facturación **de tus clientes SaaS**, distinta de la facturación de servicios |
| **Planes** | ✅ | CRUD de planes con `limits` en JSON. Es lo que alimenta el gating por suscripción |
| **Usuarios** | ✅ | Alta y baja de usuarios. Único módulo que usa el cliente service role |
| **Asistencia** | ✅ | Marcajes, horarios, permisos, correcciones, feriados chilenos |
| **RR.HH.** | ⚠️ | Solo pestaña de personal. Parece un contenedor a medio construir |
| **Reportes** | ⚠️ | Reportes personalizados. Tenía dos bugs que ya corregí (columna `status` inexistente y `ReferenceError` en `ejecutarReporte`) |
| **Soporte** | ✅ | Tickets, respuestas, adjuntos |
| **Configuración** | ✅ | Ajustes globales y plantillas de notificación |
| **Tipos de dispositivo** | ✅ | Tipos y sus campos personalizados (97 configurados) |
| **Estadísticas** | ⚠️ | Convive con Analíticas. No me queda claro en qué se diferencian |

**Preguntas**

1. La portada y las analíticas fueron escritas contra un esquema anterior
   (`services`, `service_payments`, `service_reports`). ¿Las reescribo contra las
   tablas actuales, o ese dashboard ya no refleja lo que quieres medir?
2. ¿`/admin/stats` y `/admin/analytics` deberían ser lo mismo?
3. `/admin/hr` solo tiene personal. ¿Qué más iba ahí?

---

## Portal Empresa (`/dashboard`, rol `company_admin`)

Es el portal más completo y mejor construido. El layout valida rol, empresa
existente y empresa activa — el único que hace las tres cosas.

| Módulo | Estado | Qué hace hoy |
|---|---|---|
| **Clientes** | ✅ | Clientes, sedes, dispositivos, zonas, contactos, documentos, acuerdos. 13 funciones solo de sedes |
| **Servicios** | ✅ | Agenda, recurrencias, asignación de técnicos, ejecución, validación. El núcleo del sistema |
| **Técnicos** | ⚠️ | Especialidades, certificaciones, disponibilidad, ausencias, rendimiento. La pestaña de **analíticas está rota** (`service_execution` en singular) |
| **Inventario** | ⚠️ | Productos, bodegas por técnico, transferencias, alertas, solicitudes de stock. El panel de **stock por técnico está roto** (`devices`) |
| **Gastos** | ✅ | 20 funciones: gastos, ítems, categorías, proveedores, con descarga a inventario |
| **Ingresos** | ⚠️ | Facturación de servicios. **Las tablas se instalaron recién**; los diálogos de pago y recordatorio consultan `documents`, que no existe |
| **Finanzas** | ⚠️ | Resumen de ingresos vs. gastos. Depende de `financial_incomes`, que hoy nunca se llena |
| **Rutas** | ✅ | 17 funciones: rutas, orden de visitas, optimización, tiempos estimados |
| **Reportes** | ⚠️ | Mismo módulo que el del admin |
| **Asistencia / RR.HH.** | ✅ | Marcajes y horarios del personal de la empresa |
| **Soporte** | ✅ | Tickets hacia ti como proveedor del SaaS |
| **Configuración** | ✅ | Datos de la empresa |
| **Órdenes** | ❓ | Existe `/dashboard/orders`. No logré determinar si está en uso o quedó de la época de `work_orders` |

**Preguntas**

4. `/dashboard/orders` — ¿qué es? Sospecho que quedó de cuando existía la tabla
   `work_orders`, que hoy está vacía y sin código que la use.
5. **Finanzas vs. Ingresos**: hoy son dos módulos con dos mecanismos distintos
   (`financial_incomes` por un lado, `service_invoices` por otro). ¿Deberían ser
   uno solo? Mi impresión es que `financial_incomes` quedó obsoleto ahora que
   existe facturación real, pero prefiero preguntarte.
6. El módulo de gastos tiene 20 funciones y descarga a inventario. ¿Está en uso
   real o fue construido a futuro?

---

## Portal Técnico (`/tecnico`, rol `technician`)

Es una PWA con soporte offline (service worker, IndexedDB, cola de sincronización).

| Módulo | Estado | Qué hace hoy |
|---|---|---|
| **Portada** | ⚠️ | Servicios del día. Consulta `devices` para predecir stock necesario — **esa parte está rota** |
| **Ejecución de servicio** | ✅ | El flujo central: inicio con GPS, inspección por dispositivo con QR y fotos, formularios dinámicos por tipo, aplicación de productos, resumen y firma del cliente |
| **Stock** | ⚠️ | Bodega propia y solicitudes al administrador. Comparte el problema de `devices` |
| **Perfil** | ✅ | Datos y firma del técnico |

Este portal es el que más cuidado tiene puesto: verificación GPS por dispositivo,
logs de presencia física, detección de anomalías, ruta completa del servicio.

**Preguntas**

7. La predicción de stock (qué productos necesitará el técnico según los
   dispositivos de la sede) está rota por la tabla `devices`. La tabla correcta
   es `client_location_devices`. ¿Es una función que usas o quedó a medias?
8. ¿Los técnicos ven precios en algún momento? Hoy RLS se los bloquea por
   completo, según lo que definiste.

---

## Lo que no pude determinar leyendo el código

- **Qué módulos usas de verdad hoy** y cuáles construiste pensando en el futuro.
  Con 1 empresa y 7 usuarios, los datos no me lo dicen.
- **Qué debería ver cada rol.** Deduje los permisos de las políticas RLS y los
  layouts, pero eso es lo implementado, no necesariamente lo que quieres.
- **Qué falta.** Solo veo lo que existe.

**Pregunta final, la más importante:** si tuvieras que vender VeriPest mañana a
una empresa de control de plagas, **¿qué tres módulos le mostrarías primero?**
Eso me dice dónde vale la pena invertir el esfuerzo, y qué puede esperar.
