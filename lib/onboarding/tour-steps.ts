import type { TourStep } from "@/components/onboarding/tour-types"

// El tour de dashboard navega de verdad a cada modulo (via el campo `route`)
// y resalta ahi sus funciones principales -- no es solo un recorrido del
// menu lateral. TourProvider se encarga de la navegacion real cuando el
// paso activo pide una ruta distinta a la actual.
export const dashboardTourSteps: TourStep[] = [
  {
    id: "welcome",
    title: "Conoce VeriPest en seis pasos",
    content: "Sigue una visita desde el cliente y su sede hasta el cobro. Puedes cerrar la guía y volver a abrirla desde el botón de ayuda.",
  },
  {
    id: "clients",
    title: "Encuentra un cliente y sus sedes",
    content: "Desde Clientes puedes abrir una ficha y revisar sus sedes, zonas y dispositivos. Por ejemplo, una bodega puede tener estaciones de monitoreo numeradas por zona.",
    route: "/dashboard/clients",
    target: "clients-table",
    placement: "top",
  },
  {
    id: "services",
    title: "Organiza la próxima visita",
    content: "En Servicios ves la agenda del equipo. Al programar una visita, puedes elegir el cliente, la sede y los técnicos que irán a terreno.",
    route: "/dashboard/services",
    target: "services-calendar",
    placement: "top",
  },
  {
    id: "income",
    title: "Revisa qué queda por cobrar",
    content: "Consulta las facturas y sus abonos en Ingresos. Por ejemplo, si una factura de $80.000 recibe un abono de $50.000, quedan $30.000 pendientes.",
    route: "/dashboard/income",
    target: "income-table",
    placement: "top",
  },
  {
    id: "expenses",
    title: "Consulta los costos de la operación",
    content: "En Gastos puedes revisar pagos a proveedores y otros costos. Usa esa información junto con Ingresos para entender cómo va el negocio.",
    route: "/dashboard/expenses",
    target: "expenses-table",
    placement: "top",
  },
  {
    id: "inventory",
    title: "Comprueba el stock antes de salir",
    content: "En Inventario puedes consultar las existencias de la bodega y detectar qué productos conviene reponer antes de una visita.",
    route: "/dashboard/inventory",
    target: "inventory-table",
    placement: "top",
  },
]

export const tecnicoTourSteps: TourStep[] = [
  {
    id: "welcome",
    title: "Te damos la bienvenida a VeriPest Técnico",
    content: "Esta es tu vista simplificada para ejecutar servicios en terreno. Te mostramos lo esencial en unos segundos.",
  },
  {
    id: "nav-inicio",
    title: "Inicio",
    content: "Aquí ves tus servicios asignados para hoy y puedes iniciar cada visita.",
    route: "/tecnico",
    target: "/tecnico",
    placement: "top",
  },
  {
    id: "nav-stock",
    title: "Bodega",
    content: "Revisa tu stock de productos y solicita más cuando lo necesites.",
    route: "/tecnico/stock",
    target: "/tecnico/stock",
    placement: "top",
  },
  {
    id: "nav-profile",
    title: "Perfil",
    content: "Tu información personal y accesos desde aquí.",
    route: "/tecnico/profile",
    target: "/tecnico/profile",
    placement: "top",
  },
  {
    id: "help-button",
    title: "¿Necesitas repasar esto?",
    content: "Vuelve a ver esta guía cuando quieras tocando este botón.",
    route: "/tecnico",
    target: "tour-help-button",
    placement: "top",
  },
]
