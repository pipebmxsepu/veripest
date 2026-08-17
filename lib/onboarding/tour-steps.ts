import type { TourStep } from "@/components/onboarding/tour-types"

export const dashboardTourSteps: TourStep[] = [
  {
    id: "welcome",
    title: "Te damos la bienvenida a VeriPest",
    content:
      "Este panel te acompaña en la gestión completa de tu empresa de control de plagas: clientes, servicios, finanzas e inventario, todo en un solo lugar. Son 8 pasos, menos de un minuto.",
  },
  {
    id: "nav-dashboard",
    title: "Tu Dashboard",
    content: "El punto de partida: aquí ves el resumen de tu operación, los servicios del día y las alertas más importantes.",
    target: "/dashboard",
    placement: "right",
  },
  {
    id: "nav-clients",
    title: "Clientes",
    content: "Administra tus clientes, sus sedes y los dispositivos de control de plagas instalados en cada una.",
    target: "/dashboard/clients",
    placement: "right",
  },
  {
    id: "nav-services",
    title: "Servicios",
    content: "Programa, ejecuta y da seguimiento a cada visita técnica, desde la agenda hasta el certificado final.",
    target: "/dashboard/services",
    placement: "right",
  },
  {
    id: "nav-income",
    title: "Finanzas",
    content: "Ingresos, gastos y cobranza: controla todo el dinero que entra y sale de tu operación.",
    target: "/dashboard/income",
    placement: "right",
  },
  {
    id: "nav-inventory",
    title: "Inventario",
    content: "Controla el stock de productos, tus bodegas y las solicitudes de reposición de tus técnicos en terreno.",
    target: "/dashboard/inventory",
    placement: "right",
  },
  {
    id: "notifications",
    title: "Notificaciones",
    content: "Aquí recibes alertas de vencimientos, solicitudes pendientes de tus técnicos y más novedades importantes.",
    target: "notifications",
    placement: "left",
  },
  {
    id: "help-button",
    title: "¿Necesitas repasar esto?",
    content: "Vuelve a ver esta guía cuando quieras haciendo clic en este botón.",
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
    target: "/tecnico",
    placement: "top",
  },
  {
    id: "nav-stock",
    title: "Bodega",
    content: "Revisa tu stock de productos y solicita más cuando lo necesites.",
    target: "/tecnico/stock",
    placement: "top",
  },
  {
    id: "nav-profile",
    title: "Perfil",
    content: "Tu información personal y accesos desde aquí.",
    target: "/tecnico/profile",
    placement: "top",
  },
  {
    id: "help-button",
    title: "¿Necesitas repasar esto?",
    content: "Vuelve a ver esta guía cuando quieras tocando este botón.",
    target: "tour-help-button",
    placement: "top",
  },
]
