import type { TourStep } from "@/components/onboarding/tour-types"

// El tour de dashboard navega de verdad a cada modulo (via el campo `route`)
// y resalta ahi sus funciones principales -- no es solo un recorrido del
// menu lateral. TourProvider se encarga de la navegacion real cuando el
// paso activo pide una ruta distinta a la actual.
export const dashboardTourSteps: TourStep[] = [
  {
    id: "welcome",
    title: "Te damos la bienvenida a VeriPest",
    content:
      "Este panel te acompaña en la gestión completa de tu empresa de control de plagas: clientes, servicios, finanzas e inventario, todo en un solo lugar. Vamos a recorrer cada módulo.",
  },
  {
    id: "nav-dashboard",
    title: "Tu Dashboard",
    content: "El punto de partida: aquí ves el resumen de tu operación, los servicios del día y las alertas más importantes.",
    route: "/dashboard",
    target: "/dashboard",
    placement: "right",
  },
  {
    id: "clients-new",
    title: "Clientes",
    content: "Aquí administras tus clientes, sus sedes y los dispositivos de control de plagas instalados. Empieza registrando uno nuevo con este botón.",
    route: "/dashboard/clients",
    target: "clients-new-button",
    placement: "bottom",
  },
  {
    id: "clients-table",
    title: "Tu lista de clientes",
    content: "Todos tus clientes quedan aquí, con acceso rápido a sus sedes, contratos y dispositivos instalados.",
    route: "/dashboard/clients",
    target: "clients-table",
    placement: "top",
  },
  {
    id: "services-new",
    title: "Servicios",
    content: "Programa, ejecuta y da seguimiento a cada visita técnica, desde la agenda hasta el certificado final. Aquí creas un servicio nuevo.",
    route: "/dashboard/services",
    target: "services-new-button",
    placement: "bottom",
  },
  {
    id: "services-calendar",
    title: "Agenda de servicios",
    content: "El calendario muestra todas las visitas programadas. Haz clic en cualquier día para ver el detalle o reprogramar.",
    route: "/dashboard/services",
    target: "services-calendar",
    placement: "top",
  },
  {
    id: "income-stats",
    title: "Ingresos",
    content: "Aquí ves cuánto dinero entra a tu operación y el estado de la cobranza, con alertas de pagos pendientes.",
    route: "/dashboard/income",
    target: "income-stats",
    placement: "bottom",
  },
  {
    id: "income-table",
    title: "Detalle de ingresos",
    content: "Cada servicio realizado aparece aquí como ingreso, y puedes marcarlo como cobrado directamente desde la tabla.",
    route: "/dashboard/income",
    target: "income-table",
    placement: "top",
  },
  {
    id: "expenses-new",
    title: "Gastos",
    content: "Registra y controla los gastos de tu operación: proveedores, sueldos y más. Empieza registrando uno con este botón.",
    route: "/dashboard/expenses",
    target: "expenses-new-button",
    placement: "bottom",
  },
  {
    id: "expenses-table",
    title: "Tus gastos registrados",
    content: "Todos tus gastos quedan ordenados aquí, con alertas de pagos próximos a vencer.",
    route: "/dashboard/expenses",
    target: "expenses-table",
    placement: "top",
  },
  {
    id: "inventory-new",
    title: "Inventario",
    content: "Controla el stock de productos, tus bodegas y las solicitudes de reposición de tus técnicos en terreno. Aquí agregas un producto nuevo.",
    route: "/dashboard/inventory",
    target: "inventory-new-button",
    placement: "bottom",
  },
  {
    id: "inventory-table",
    title: "Tu stock de productos",
    content: "El detalle de cada producto, su stock disponible y el mínimo recomendado antes de reponer.",
    route: "/dashboard/inventory",
    target: "inventory-table",
    placement: "top",
  },
  {
    id: "notifications",
    title: "Notificaciones",
    content: "Aquí recibes alertas de vencimientos, solicitudes pendientes de tus técnicos y más novedades importantes.",
    route: "/dashboard",
    target: "notifications",
    placement: "left",
  },
  {
    id: "help-button",
    title: "¿Necesitas repasar esto?",
    content: "Vuelve a ver esta guía cuando quieras haciendo clic en este botón.",
    route: "/dashboard",
    target: "tour-help-button",
    placement: "left",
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
