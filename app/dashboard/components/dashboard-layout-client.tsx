"use client"

import type React from "react"

import { useState } from "react"
import { usePathname } from "next/navigation"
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
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet"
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
  TrendingUp,
  Warehouse,
  BarChart3,
  Cog,
  ClipboardList,
  MapPin,
} from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import { useRouter } from "next/navigation"
import Image from "next/image"
import { useTheme } from "next-themes"

interface DashboardLayoutClientProps {
  children: React.ReactNode
  user: any
  profile: any
  company: any
  pendingStockRequests?: number
}

interface NavSection {
  title: string
  icon: React.ElementType
  items: {
    name: string
    href: string
    icon: React.ElementType
    badge?: number
  }[]
}

export function DashboardLayoutClient({
  children,
  user,
  profile,
  company,
  pendingStockRequests = 0,
}: DashboardLayoutClientProps) {
  const pathname = usePathname()
  const router = useRouter()
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false)
  const { theme, setTheme } = useTheme()

  const navigationSections: NavSection[] = [
    {
      title: "Principal",
      icon: LayoutDashboard,
      items: [
        {
          name: "Dashboard",
          href: "/dashboard",
          icon: LayoutDashboard,
        },
      ],
    },
    {
      title: "Operaciones",
      icon: Calendar,
      items: [
        {
          name: "Clientes",
          href: "/dashboard/clients",
          icon: Users,
        },
        {
          name: "Servicios",
          href: "/dashboard/services",
          icon: Calendar,
        },
        {
          name: "Rutas",
          href: "/dashboard/services/routes",
          icon: MapPin,
        },
        {
          name: "Técnicos",
          href: "/dashboard/technicians",
          icon: Wrench,
        },
        {
          name: "Órdenes de Trabajo",
          href: "/dashboard/orders",
          icon: ClipboardList,
        },
      ],
    },
    {
      title: "Finanzas",
      icon: TrendingUp,
      items: [
        {
          name: "Ingresos",
          href: "/dashboard/income",
          icon: DollarSign,
        },
        {
          name: "Gastos",
          href: "/dashboard/expenses",
          icon: Receipt,
        },
      ],
    },
    {
      title: "Almacén",
      icon: Warehouse,
      items: [
        {
          name: "Inventario",
          href: "/dashboard/inventory",
          icon: Package,
          badge: pendingStockRequests,
        },
      ],
    },
    {
      title: "Análisis",
      icon: BarChart3,
      items: [
        {
          name: "Reportes",
          href: "/dashboard/reports",
          icon: FileText,
        },
      ],
    },
    {
      title: "Sistema",
      icon: Cog,
      items: [
        {
          name: "Configuración",
          href: "/dashboard/settings",
          icon: Settings,
        },
      ],
    },
  ]

  const handleSignOut = async () => {
    const supabase = await createClient()
    await supabase.auth.signOut()
    router.push("/login")
  }

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2)
  }

  const SidebarContent = ({ collapsed = false }: { collapsed?: boolean }) => (
    <div className="flex h-full flex-col">
      {/* Logo y Empresa */}
      <div className="border-b border-sidebar-border px-3 pt-4 pb-3">
          <div className={`flex items-center mb-3 ${collapsed ? "justify-center" : ""}`}>
            {collapsed ? (
              /* Colapsado: icono cuadrado. El PNG de Canva es 1:1 con padding interno,
                 usamos w y h fijos para que se vea correctamente */
              <Image
                src="/images/logo-icon.png"
                alt="VeriPest"
                width={32}
                height={32}
                className="w-8 h-8 object-contain"
                priority
              />
            ) : (
              <>
                {/* Modo claro: logo horizontal. El PNG es ~1000x1000 cuadrado pero
                    el contenido visible ocupa ~60% del ancho. Fijamos w-full con
                    max-w para que se vea grande sin desbordarse. */}
                <Image
                  src="/images/logo-horizontal.png"
                  alt="VeriPest"
                  width={160}
                  height={40}
                  className="h-8 w-auto object-contain dark:hidden"
                  priority
                />
                {/* Modo oscuro: icono cuadrado + texto blanco */}
                <div className="hidden dark:flex items-center gap-2">
                  <Image
                    src="/images/logo-icon.png"
                    alt="VeriPest"
                    width={32}
                    height={32}
                    className="w-8 h-8 object-contain"
                    priority
                  />
                  <span className="text-lg font-bold tracking-tight text-white">
                    Veri<span className="font-extrabold">Pest</span>
                  </span>
                </div>
              </>
            )}
          </div>
        {company && !collapsed && (
          <div className="flex items-center gap-2 rounded-md bg-sidebar-accent px-2.5 py-2">
            <Building2 className="h-3.5 w-3.5 text-sidebar-accent-foreground/70 shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium truncate text-sidebar-accent-foreground">{company.name}</p>
              <p className="text-[10px] text-sidebar-accent-foreground/60">Portal Operativo</p>
            </div>
          </div>
        )}
        {company && collapsed && (
          <div className="flex items-center justify-center rounded-md bg-sidebar-accent p-2">
            <Building2 className="h-3.5 w-3.5 text-sidebar-accent-foreground/70" />
          </div>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-2 space-y-2">
        {navigationSections.map((section) => (
          <div key={section.title}>
            {/* Section title - hidden when collapsed */}
            {!collapsed && (
              <div className="flex items-center gap-1.5 px-2 mb-1 mt-1">
                <span className="text-[9px] font-bold uppercase tracking-widest text-sidebar-foreground/35">
                  {section.title}
                </span>
              </div>
            )}
            {/* Collapsed separator */}
            {collapsed && (
              <div className="flex justify-center mb-1">
                <div className="h-px w-6 bg-sidebar-border" />
              </div>
            )}
            {/* Section items */}
            <div className="space-y-0.5">
              {section.items.map((item) => {
                const isActive = pathname === item.href
                return (
                  <Link
                    key={item.name}
                    href={item.href}
                    className={`flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-all duration-200 ${
                      isActive
                        ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-sm"
                        : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                    } ${collapsed ? "justify-center" : ""}`}
                    onClick={() => setIsMobileMenuOpen(false)}
                    title={collapsed ? item.name : undefined}
                  >
                    <div className="relative shrink-0">
                      <item.icon className="h-4 w-4" />
                      {collapsed && item.badge ? (
                        <span className="absolute -right-1.5 -top-1.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-destructive px-1 text-[9px] font-bold text-destructive-foreground">
                          {item.badge > 9 ? "9+" : item.badge}
                        </span>
                      ) : null}
                    </div>
                    {!collapsed && <span className="flex-1">{item.name}</span>}
                    {!collapsed && item.badge ? (
                      <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1.5 text-[10px] font-bold text-destructive-foreground">
                        {item.badge > 99 ? "99+" : item.badge}
                      </span>
                    ) : null}
                  </Link>
                )
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Theme toggle */}
      <div className="border-t border-sidebar-border px-3 py-2">
        <Button
          variant="ghost"
          size={collapsed ? "icon" : "sm"}
          className={`w-full gap-2 ${collapsed ? "justify-center" : "justify-start"} text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent text-xs`}
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          title={collapsed ? "Cambiar tema" : undefined}
        >
          {theme === "dark" ? <Sun className="h-4 w-4 shrink-0" /> : <Moon className="h-4 w-4 shrink-0" />}
          {!collapsed && <span>{theme === "dark" ? "Modo Claro" : "Modo Oscuro"}</span>}
        </Button>
      </div>

      {/* Usuario */}
      <div className="border-t border-sidebar-border px-3 py-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className={`w-full gap-2 px-2 hover:bg-sidebar-accent ${collapsed ? "justify-center" : "justify-start"}`}
            >
              <Avatar className="h-7 w-7 shrink-0 ring-1 ring-sidebar-ring">
                <AvatarImage src={profile.avatar_url || "/placeholder.svg"} />
                <AvatarFallback className="bg-sidebar-primary text-sidebar-primary-foreground text-[10px]">
                  {getInitials(profile.full_name)}
                </AvatarFallback>
              </Avatar>
              {!collapsed && (
                <div className="flex flex-col items-start text-left">
                  <span className="text-xs font-medium text-sidebar-foreground leading-tight">{profile.full_name}</span>
                  <span className="text-[10px] text-sidebar-foreground/60">
                    {profile.role === "company_admin" ? "Administrador" : "Técnico"}
                  </span>
                </div>
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel>Mi Cuenta</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem>
              <Settings className="mr-2 h-4 w-4" />
              Configuración
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleSignOut}>
              <LogOut className="mr-2 h-4 w-4" />
              Cerrar Sesión
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  )

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Sidebar Desktop */}
      <aside
        className={`hidden border-r border-sidebar-border bg-sidebar lg:block transition-all duration-300 relative ${
          isSidebarCollapsed ? "w-20" : "w-64"
        }`}
      >
        <SidebarContent collapsed={isSidebarCollapsed} />
        <Button
          variant="ghost"
          size="icon"
          className="absolute -right-3 top-20 z-50 h-7 w-7 rounded-full border-2 border-sidebar-border bg-sidebar shadow-lg hover:bg-sidebar-accent hover:border-sidebar-ring transition-all duration-200"
          onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
          title={isSidebarCollapsed ? "Expandir sidebar" : "Colapsar sidebar"}
        >
          {isSidebarCollapsed ? (
            <ChevronRight className="h-4 w-4 text-sidebar-foreground" />
          ) : (
            <ChevronLeft className="h-4 w-4 text-sidebar-foreground" />
          )}
        </Button>
      </aside>

      {/* Mobile Menu */}
      <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
        <SheetTrigger asChild className="lg:hidden">
          <Button variant="ghost" size="icon" className="fixed left-4 top-4 z-40 bg-card shadow-md">
            <Menu className="h-6 w-6" />
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="w-64 p-0 bg-sidebar border-sidebar-border">
          <SidebarContent />
        </SheetContent>
      </Sheet>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto bg-background">
        <div className="container mx-auto p-4 sm:p-6 lg:p-8">{children}</div>
      </main>
    </div>
  )
}
