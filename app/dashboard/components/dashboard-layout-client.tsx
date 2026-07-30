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
  Warehouse,
  ClipboardList,
  LifeBuoy,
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
  const [isHoveringSidebar, setIsHoveringSidebar] = useState(false)
  const { theme, setTheme } = useTheme()

  const collapsed = isSidebarCollapsed
  const showCollapseButton = collapsed && isHoveringSidebar

  const navigationSections: NavSection[] = [
    {
      title: "Principal",
      items: [
        { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
      ],
    },
    {
      title: "Operaciones",
      items: [
        { name: "Clientes", href: "/dashboard/clients", icon: Users },
        { name: "Servicios", href: "/dashboard/services", icon: Calendar },
        { name: "Técnicos", href: "/dashboard/technicians", icon: Wrench },
        { name: "Órdenes", href: "/dashboard/orders", icon: ClipboardList },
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
        { name: "Reportes", href: "/dashboard/reports", icon: FileText },
        { name: "Configuración", href: "/dashboard/settings", icon: Settings },
        { name: "Soporte", href: "/dashboard/support", icon: LifeBuoy },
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
              width={100}
              height={100}
              className="w-[100px] h-[100px] object-cover object-center"
              priority
            />
          </div>
          {!isCollapsed && (
            <span className="text-[15px] font-bold text-white tracking-tight whitespace-nowrap">
              Veri<span className="font-extrabold">Pest</span>
            </span>
          )}
        </Link>
      </div>

      {/* Company */}
      {company && (
        <div className={`shrink-0 ${isCollapsed ? "px-2 pb-3" : "px-4 pb-3"}`}>
          {isCollapsed ? (
            <div className="flex items-center justify-center rounded-xl bg-white/[0.06] p-2" title={company.name}>
              <Building2 className="h-4 w-4 text-white/40" />
            </div>
          ) : (
            <div className="flex items-center gap-2.5 rounded-xl bg-white/[0.06] px-3 py-2.5">
              <Building2 className="h-4 w-4 text-white/40 shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold truncate text-white/90">{company.name}</p>
                <p className="text-[10px] text-white/30">Empresa</p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-2 py-1 space-y-1 scrollbar-none">
        {navigationSections.map((section, sIdx) => (
          <div key={section.title}>
            {!isCollapsed && (
              <p className="px-3 pt-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-white/20">
                {section.title}
              </p>
            )}
            {isCollapsed && sIdx > 0 && (
              <div className="flex justify-center py-2">
                <div className="h-px w-5 bg-white/10" />
              </div>
            )}
            <div className="space-y-0.5">
              {section.items.map((item) => {
                const isActive = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href))
                return (
                  <Link
                    key={item.name}
                    href={item.href}
                    className={`group relative flex items-center gap-2.5 text-[13px] font-medium transition-all duration-200 ease-out ${
                      isCollapsed ? "justify-center px-0 py-2.5 mx-1 rounded-xl" : "px-3 py-2"
                    } ${
                      isActive
                        ? isCollapsed
                          ? "bg-white text-gray-900 shadow-sm"
                          : "bg-white text-gray-900 shadow-sm rounded-l-xl rounded-r-none -mr-2 pl-4"
                        : isCollapsed
                          ? "text-white/50 hover:bg-white/[0.07] hover:text-white/80 mx-1 rounded-xl"
                          : "text-white/50 hover:bg-white/[0.07] hover:text-white/80 mx-1 rounded-xl"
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
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          className={`flex w-full items-center gap-2.5 rounded-xl text-[13px] font-medium text-white/50 hover:bg-white/[0.07] hover:text-white/80 transition-all duration-200 ease-out ${
            isCollapsed ? "justify-center px-0 py-2.5" : "px-3 py-2 mx-1"
          }`}
          title={isCollapsed ? (theme === "dark" ? "Modo Claro" : "Modo Oscuro") : undefined}
        >
          {theme === "dark" ? (
            <Sun className="h-[18px] w-[18px] shrink-0" />
          ) : (
            <Moon className="h-[18px] w-[18px] shrink-0" />
          )}
          {!isCollapsed && <span>{theme === "dark" ? "Modo Claro" : "Modo Oscuro"}</span>}
        </button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              className={`flex w-full items-center gap-2.5 rounded-xl text-[13px] font-medium text-white/50 hover:bg-white/[0.07] hover:text-white/80 transition-all duration-200 ease-out ${
                isCollapsed ? "justify-center px-0 py-2" : "px-3 py-2 mx-1"
              }`}
            >
              <Avatar className="h-8 w-8 shrink-0">
                <AvatarImage src={profile?.avatar_url || "/placeholder.svg"} />
                <AvatarFallback className="bg-white/10 text-white/70 text-[10px] font-bold">
                  {getInitials(profile?.full_name || "U")}
                </AvatarFallback>
              </Avatar>
              {!isCollapsed && (
                <div className="flex flex-col items-start text-left min-w-0">
                  <span className="text-xs font-semibold text-white/80 truncate w-full">{profile?.full_name}</span>
                  <span className="text-[10px] text-white/30">
                    {profile?.role === "company_admin" ? "Administrador" : "Técnico"}
                  </span>
                </div>
              )}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56 rounded-xl">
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
    <div className="flex h-screen overflow-hidden bg-gray-100 dark:bg-[#0f0f17] p-2">
      {/* Sidebar Desktop — floating dark panel */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 rounded-2xl bg-[#1a1a2e] transition-all duration-300 ease-in-out relative ${
          collapsed ? "w-[68px]" : "w-[240px]"
        }`}
        onMouseEnter={() => setIsHoveringSidebar(true)}
        onMouseLeave={() => setIsHoveringSidebar(false)}
      >
        <SidebarInner isCollapsed={collapsed} />

        {/* Collapse toggle */}
        <button
          onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
          className={`absolute -right-3.5 top-20 z-50 flex h-7 w-7 items-center justify-center rounded-full bg-white dark:bg-[#1a1a2e] shadow-md border border-gray-200 dark:border-white/10 transition-all duration-200 ease-out hover:scale-110 ${
            collapsed
              ? showCollapseButton
                ? "opacity-100 translate-x-0"
                : "opacity-0 translate-x-1 pointer-events-none"
              : "opacity-100"
          }`}
        >
          {collapsed ? (
            <ChevronRight className="h-4 w-4 text-gray-600 dark:text-white/70" />
          ) : (
            <ChevronLeft className="h-4 w-4 text-gray-600 dark:text-white/70" />
          )}
        </button>
      </aside>

      {/* Mobile Menu */}
      <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
        <SheetTrigger asChild className="lg:hidden">
          <Button variant="ghost" size="icon" className="fixed left-4 top-4 z-40 h-9 w-9 rounded-xl bg-white dark:bg-[#1a1a2e] shadow-md">
            <Menu className="h-5 w-5 text-gray-700 dark:text-white" />
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="w-[240px] p-0 border-0 bg-[#1a1a2e] rounded-r-2xl">
          <SidebarInner />
        </SheetContent>
      </Sheet>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto bg-white dark:bg-[#141420] rounded-2xl">
        <div className="p-4 sm:p-6 lg:p-8">{children}</div>
      </main>
    </div>
  )
}
