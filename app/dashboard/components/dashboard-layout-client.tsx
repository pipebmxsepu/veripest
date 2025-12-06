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
}

export function DashboardLayoutClient({ children, user, profile, company }: DashboardLayoutClientProps) {
  const pathname = usePathname()
  const router = useRouter()
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false)
  const { theme, setTheme } = useTheme()

  const navigation = [
    {
      name: "Dashboard",
      href: "/dashboard",
      icon: LayoutDashboard,
    },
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
      name: "Técnicos",
      href: "/dashboard/technicians",
      icon: Wrench,
    },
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
    {
      name: "Inventario",
      href: "/dashboard/inventory",
      icon: Package,
    },
    {
      name: "Reportes",
      href: "/dashboard/reports",
      icon: FileText,
    },
    {
      name: "Configuración",
      href: "/dashboard/settings",
      icon: Settings,
    },
  ]

  const handleSignOut = async () => {
    const supabase = createClient()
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
      <div className="border-b border-sidebar-border p-6">
        <div className={`flex items-center gap-3 mb-4 ${collapsed ? "justify-center" : ""}`}>
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary shrink-0">
            <Image src="/images/3.png" alt="VeriPest Logo" width={24} height={24} className="object-contain" />
          </div>
          {!collapsed && (
            <div>
              <h1 className="text-lg font-bold text-sidebar-foreground">VeriPest</h1>
              <p className="text-xs text-sidebar-foreground/60">Control Inteligente</p>
            </div>
          )}
        </div>
        {company && !collapsed && (
          <div className="flex items-center gap-2 rounded-lg bg-sidebar-accent p-3">
            <Building2 className="h-4 w-4 text-sidebar-accent-foreground/70 shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate text-sidebar-accent-foreground">{company.name}</p>
              <p className="text-xs text-sidebar-accent-foreground/60">Portal Operativo</p>
            </div>
          </div>
        )}
        {company && collapsed && (
          <div className="flex items-center justify-center rounded-lg bg-sidebar-accent p-3">
            <Building2 className="h-4 w-4 text-sidebar-accent-foreground/70" />
          </div>
        )}
      </div>

      {/* Navegación */}
      <nav className="flex-1 space-y-1 p-4">
        {navigation.map((item) => {
          const isActive = pathname === item.href
          return (
            <Link
              key={item.name}
              href={item.href}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all duration-200 ${
                isActive
                  ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-sm"
                  : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              } ${collapsed ? "justify-center" : ""}`}
              onClick={() => setIsMobileMenuOpen(false)}
              title={collapsed ? item.name : undefined}
            >
              <item.icon className="h-5 w-5 shrink-0" />
              {!collapsed && <span>{item.name}</span>}
            </Link>
          )
        })}
      </nav>

      <div className="border-t border-sidebar-border p-4">
        <Button
          variant="ghost"
          size={collapsed ? "icon" : "default"}
          className={`w-full gap-3 ${collapsed ? "justify-center" : "justify-start"} text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent`}
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          title={collapsed ? "Cambiar tema" : undefined}
        >
          {theme === "dark" ? <Sun className="h-5 w-5 shrink-0" /> : <Moon className="h-5 w-5 shrink-0" />}
          {!collapsed && <span className="text-sm">{theme === "dark" ? "Modo Claro" : "Modo Oscuro"}</span>}
        </Button>
      </div>

      {/* Usuario */}
      <div className="border-t border-sidebar-border p-4">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              className={`w-full gap-3 px-3 hover:bg-sidebar-accent ${collapsed ? "justify-center" : "justify-start"}`}
            >
              <Avatar className="h-8 w-8 shrink-0 ring-2 ring-sidebar-ring">
                <AvatarImage src={profile.avatar_url || "/placeholder.svg"} />
                <AvatarFallback className="bg-sidebar-primary text-sidebar-primary-foreground">
                  {getInitials(profile.full_name)}
                </AvatarFallback>
              </Avatar>
              {!collapsed && (
                <div className="flex flex-col items-start text-left">
                  <span className="text-sm font-medium text-sidebar-foreground">{profile.full_name}</span>
                  <span className="text-xs text-sidebar-foreground/60">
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
