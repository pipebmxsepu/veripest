"use client"

import type React from "react"

import { useState, useEffect, useRef } from "react"
import { usePathname, useRouter } from "next/navigation"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import {
  LayoutDashboard,
  Users,
  Package,
  Calendar,
  FileText,
  Settings,
  Menu,
  LogOut,
  Building2,
  Wrench,
  ChevronLeft,
  ChevronRight,
  Sun,
  Moon,
  DollarSign,
  Receipt,
  LifeBuoy,
} from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import Image from "next/image"
import { useTheme } from "next-themes"
import { NotificationBell } from "./notification-bell"
import { TourProvider, useTour } from "@/components/onboarding/tour-provider"
import { TourHelpButton } from "@/components/onboarding/tour-help-button"
import { dashboardTourSteps } from "@/lib/onboarding/tour-steps"

interface DashboardLayoutClientProps {
  children: React.ReactNode
  user: any
  profile: any
  company: any
  pendingStockRequests?: number
  pendingSupportTickets?: number
  pendingPermissionRequests?: number
  attendanceEnabled?: boolean
}

interface NavItem {
  name: string
  href: string
  icon: React.ElementType
  badge?: number
}

interface NavSection {
  title: string
  items: NavItem[]
}

export function DashboardLayoutClient(props: DashboardLayoutClientProps) {
  return (
    <TourProvider>
      <DashboardLayoutInner {...props} />
    </TourProvider>
  )
}

function DashboardLayoutInner({
  children,
  user,
  profile,
  company,
  pendingStockRequests = 0,
  pendingSupportTickets = 0,
  pendingPermissionRequests = 0,
  attendanceEnabled = false,
}: DashboardLayoutClientProps) {
  const pathname = usePathname()
  const router = useRouter()
  const { startTour } = useTour()
  const autoStartedRef = useRef(false)

  useEffect(() => {
    if (autoStartedRef.current || profile?.has_seen_dashboard_tour) return
    autoStartedRef.current = true
    startTour("dashboard", dashboardTourSteps)
  }, [profile?.has_seen_dashboard_tour, startTour])
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false)
  const { theme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  const collapsed = isSidebarCollapsed
  // Antes del mount, next-themes ya resolvio el tema real desde localStorage
  // pero el HTML del servidor se genero sin saberlo -- usar ese valor aqui
  // hace que el primer render del cliente no coincida con el del servidor
  // (hydration mismatch). Se fuerza "no oscuro" hasta que el componente
  // este montado, igual que hace el propio next-themes internamente.
  const isDark = mounted && theme === "dark"

  const navigationSections: NavSection[] = [
    {
      title: "Operaciones",
      items: [
        { name: "Panel de operación", href: "/dashboard", icon: LayoutDashboard },
        { name: "Clientes", href: "/dashboard/clients", icon: Users },
        { name: "Servicios", href: "/dashboard/services", icon: Calendar },
      ],
    },
    {
      title: "Finanzas",
      items: [
        { name: "Ingresos", href: "/dashboard/income", icon: DollarSign },
        { name: "Gastos", href: "/dashboard/expenses", icon: Receipt },
      ],
    },
    {
      title: "Almacén",
      items: [
        { name: "Inventario", href: "/dashboard/inventory", icon: Package, badge: pendingStockRequests },
      ],
    },
    {
      title: "Sistema",
      items: [
        { name: "Recursos Humanos", href: "/dashboard/hr", icon: Wrench, badge: pendingPermissionRequests },
        { name: "Reportes", href: "/dashboard/reports", icon: FileText },
        { name: "Soporte", href: "/dashboard/support", icon: LifeBuoy, badge: pendingSupportTickets },
        { name: "Configuración", href: "/dashboard/settings", icon: Settings },
      ],
    },
  ]

  const handleSignOut = async () => {
    const supabase = await createClient()
    await supabase.auth.signOut()
    router.push("/login")
  }

  const getInitials = (name: string) => {
    return name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)
  }

  const SidebarInner = ({ isCollapsed = false }: { isCollapsed?: boolean }) => (
    <div className="flex h-full flex-col">
      {/* Logo */}
      <div className={`flex items-center shrink-0 ${isCollapsed ? "justify-center px-2 pt-4 pb-2" : "px-5 pt-4 pb-2"}`}>
        <Link href="/dashboard" className="flex items-center gap-2.5">
          <div className="w-8 h-8 overflow-hidden rounded-lg shrink-0">
            <Image
              src="/images/logo-icon.png"
              alt="VeriPest"
              width={32}
              height={32}
              className="w-8 h-8 object-cover object-center"
              priority
            />
          </div>
          {!isCollapsed && (
            <Image
              src={isDark ? "/images/veripest-wordmark-navy.png" : "/images/veripest-wordmark-white.png"}
              alt="VeriPest"
              width={456}
              height={169}
              className="h-4 w-auto object-contain"
              priority
            />
          )}
        </Link>
      </div>

      {/* Company */}
      {company && (
        <div className={`shrink-0 ${isCollapsed ? "px-2 pb-3" : "px-4 pb-3"}`}>
          {isCollapsed ? (
            <div className={`flex items-center justify-center rounded-xl p-2 ${
              isDark ? "bg-gray-100" : "bg-white/[0.06]"
            }`} title={company.name}>
              <Building2 className={`h-4 w-4 ${isDark ? "text-gray-400" : "text-white/40"}`} />
            </div>
          ) : (
            <div className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 ${
              isDark ? "bg-gray-100" : "bg-white/[0.06]"
            }`}>
              <Building2 className={`h-4 w-4 shrink-0 ${isDark ? "text-gray-400" : "text-white/40"}`} />
              <div className="flex-1 min-w-0">
                <p className={`text-xs font-semibold truncate ${isDark ? "text-gray-800" : "text-white/90"}`}>{company.name}</p>
                <p className={`text-[10px] ${isDark ? "text-gray-400" : "text-white/30"}`}>Empresa</p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto scrollbar-none px-2 py-1 space-y-1">
        {navigationSections.map((section, sIdx) => (
          <div key={section.title}>
            {!isCollapsed && (
              <p className={`px-3 pt-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider ${
                isDark ? "text-gray-400" : "text-white/70"
              }`}>
                {section.title}
              </p>
            )}
            {isCollapsed && sIdx > 0 && (
              <div className="flex justify-center py-2">
                <div className={`h-px w-5 ${isDark ? "bg-gray-200" : "bg-white/10"}`} />
              </div>
            )}
            <div className="space-y-0.5">
              {section.items.map((item) => {
                const isActive = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href))
                return (
                  <Link
                    key={item.name}
                    href={item.href}
                    aria-current={isActive ? "page" : undefined}
                    aria-label={isCollapsed ? item.name : undefined}
                    data-tour={item.href}
                    className={`group relative flex items-center gap-2.5 text-[13px] font-medium transition-all duration-200 ease-out ${
                      isCollapsed ? "justify-center px-0 py-2.5 mx-1 rounded-xl" : "px-3 py-2"
                    } ${
                      isActive
                        ? isCollapsed
                          ? isDark
                            ? "bg-[#2c3e50] text-white shadow-sm"
                            : "bg-white text-gray-900 shadow-sm"
                          : isDark
                            ? "bg-[#2c3e50] text-white shadow-sm rounded-l-xl rounded-r-none -mr-2 pl-4"
                            : "bg-white text-gray-900 shadow-sm rounded-l-xl rounded-r-none -mr-2 pl-4"
                        : isCollapsed
                          ? isDark
                            ? "text-gray-500 hover:bg-gray-100 hover:text-gray-700 mx-1 rounded-xl"
                            : "text-white/80 hover:bg-white/[0.09] hover:text-white mx-1 rounded-xl"
                          : isDark
                            ? "text-gray-500 hover:bg-gray-100 hover:text-gray-700 mx-1 rounded-xl"
                            : "text-white/80 hover:bg-white/[0.09] hover:text-white mx-1 rounded-xl"
                    }`}
                    onClick={() => setIsMobileMenuOpen(false)}
                    title={isCollapsed ? item.name : undefined}
                  >
                    <item.icon className={`h-[18px] w-[18px] shrink-0 transition-colors duration-200 ${
                      isActive ? "text-emerald-500" : ""
                    }`} />
                    {!isCollapsed && <span className="flex-1">{item.name}</span>}
                    {!isCollapsed && item.badge ? (
                      <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1.5 text-[10px] font-bold text-white">
                        {item.badge > 99 ? "99+" : item.badge}
                      </span>
                    ) : null}
                    {isCollapsed && item.badge ? (
                      <span className="absolute top-1 right-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-red-500 px-1 text-[8px] font-bold text-white">
                        {item.badge > 9 ? "9+" : item.badge}
                      </span>
                    ) : null}
                  </Link>
                )
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom section */}
      <div className="shrink-0 px-2 py-2 space-y-0.5">
        <button
          onClick={() => setTheme(isDark ? "light" : "dark")}
          className={`flex w-full items-center gap-2.5 rounded-xl text-[13px] font-medium transition-all duration-200 ease-out ${
            isCollapsed ? "justify-center px-0 py-2.5" : "px-3 py-2 mx-1"
          } ${
            isDark
              ? "text-gray-500 hover:bg-gray-100 hover:text-gray-700"
              : "text-white/80 hover:bg-white/[0.09] hover:text-white"
          }`}
          title={isCollapsed ? (isDark ? "Modo Claro" : "Modo Oscuro") : undefined}
        >
          {isDark ? (
            <Sun className="h-[18px] w-[18px] shrink-0" />
          ) : (
            <Moon className="h-[18px] w-[18px] shrink-0" />
          )}
          {!isCollapsed && <span>{isDark ? "Modo Claro" : "Modo Oscuro"}</span>}
        </button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              className={`flex w-full items-center gap-2.5 rounded-xl text-[13px] font-medium transition-all duration-200 ease-out ${
                isCollapsed ? "justify-center px-0 py-2" : "px-3 py-2 mx-1"
              } ${
                isDark
                  ? "text-gray-500 hover:bg-gray-100 hover:text-gray-700"
                  : "text-white/80 hover:bg-white/[0.09] hover:text-white"
              }`}
            >
              <Avatar className="h-8 w-8 shrink-0">
                <AvatarImage src={profile?.avatar_url || "/placeholder.svg"} />
                <AvatarFallback className={`text-[10px] font-bold ${
                  isDark ? "bg-gray-200 text-gray-600" : "bg-white/10 text-white/70"
                }`}>
                  {getInitials(profile?.full_name || "U")}
                </AvatarFallback>
              </Avatar>
              {!isCollapsed && (
                <div className="flex flex-col items-start text-left min-w-0">
                  <span className={`text-xs font-semibold truncate w-full ${
                    isDark ? "text-gray-800" : "text-white/80"
                  }`}>{profile?.full_name}</span>
                  <span className={`text-[10px] ${
                    isDark ? "text-gray-400" : "text-white/30"
                  }`}>
                    {profile?.role === "company_admin" ? "Administrador" : "Técnico"}
                  </span>
                </div>
              )}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56 rounded-xl z-[100]">
            <DropdownMenuLabel className="text-xs">Mi Cuenta</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild className="rounded-lg text-xs cursor-pointer">
              <Link href="/dashboard/settings">
                <Settings className="mr-2 h-4 w-4" />
                Configuración
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleSignOut} className="rounded-lg text-xs cursor-pointer text-red-600 focus:text-red-600">
              <LogOut className="mr-2 h-4 w-4" />
              Cerrar Sesión
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  )

  return (
    <div className={`flex h-dvh gap-2 overflow-hidden p-2 ${
      isDark ? "bg-[#0f0f17]" : "bg-gray-100"
    }`}>
      {/* Sidebar Desktop — floating panel */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 rounded-2xl transition-all duration-300 ease-in-out relative overflow-visible ${
          isDark ? "bg-white" : "bg-[#2c3e50]"
        } ${collapsed ? "w-[68px]" : "w-[240px]"}`}
      >
        <SidebarInner isCollapsed={collapsed} />

        {/* Collapse toggle */}
        <button
          aria-label={collapsed ? "Expandir navegación" : "Contraer navegación"}
          aria-expanded={!collapsed}
          onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
          className={`absolute -right-3.5 top-20 z-50 flex h-7 w-7 items-center justify-center rounded-full shadow-md transition-all duration-200 ease-out hover:scale-110 ${
            isDark
              ? "bg-[#2c3e50] border border-gray-200"
              : "bg-white border border-gray-200"
          }`}
        >
          {collapsed ? (
            <ChevronRight className={`h-4 w-4 ${isDark ? "text-gray-400" : "text-gray-600"}`} />
          ) : (
            <ChevronLeft className={`h-4 w-4 ${isDark ? "text-gray-400" : "text-gray-600"}`} />
          )}
        </button>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border bg-card">
        <header className="relative z-30 flex shrink-0 items-center gap-3 border-b px-3 py-2 lg:justify-end lg:px-5">
          <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
            <SheetTrigger asChild>
              <Button type="button" variant="outline" size="icon" aria-label="Abrir menú" className="size-11 shrink-0 rounded-xl lg:hidden">
                <Menu className="size-5" aria-hidden="true" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className={`w-[240px] p-0 border-0 rounded-r-2xl ${
              isDark ? "bg-white" : "bg-[#2c3e50]"
            }`}>
              <SheetTitle className="sr-only">Menú de VeriPest</SheetTitle>
              <SidebarInner />
            </SheetContent>
          </Sheet>

          <Link href="/dashboard" className="inline-flex min-h-11 w-24 shrink-0 items-center rounded-lg px-1 dark:bg-white sm:w-32 lg:hidden">
            <Image src="/images/veripest-horizontal.svg" alt="VeriPest, inicio" width={124} height={34} priority />
          </Link>

          {company?.name && (
            <div className="min-w-0 flex-1 leading-tight" title={company.name}>
              <span className="block text-[11px] text-muted-foreground">Empresa activa</span>
              <span className="block truncate text-xs font-semibold sm:text-sm">{company.name}</span>
            </div>
          )}
          <div className="ml-auto flex shrink-0 items-center" data-tour="notifications">
            <NotificationBell userId={user.id} />
          </div>
        </header>

        <main className="min-h-0 flex-1 overflow-y-auto">
          <div className="p-4 pb-20 sm:p-6 sm:pb-20">{children}</div>
        </main>
      </div>

      <div className="fixed right-4 bottom-4 z-40">
        <TourHelpButton tourId="dashboard" steps={dashboardTourSteps} />
      </div>
    </div>
  )
}
