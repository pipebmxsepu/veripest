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
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  LayoutDashboard,
  Users,
  Package,
  Calendar,
  FileText,
  Settings,
  LogOut,
  Building2,
  Wrench,
  ChevronUp,
  Sun,
  Moon,
  DollarSign,
  Receipt,
  Warehouse,
  BarChart3,
  ClipboardList,
  Boxes,
  LifeBuoy,
} from "lucide-react"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarSeparator,
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar"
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

const navSections = [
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
      { name: "Órdenes de Trabajo", href: "/dashboard/orders", icon: ClipboardList },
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
      { name: "Inventario", href: "/dashboard/inventory", icon: Package },
    ],
  },
  {
    title: "Análisis",
    items: [
      { name: "Reportes", href: "/dashboard/reports", icon: FileText },
    ],
  },
  {
    title: "Sistema",
    items: [
      { name: "Configuración", href: "/dashboard/settings", icon: Settings },
      { name: "Soporte", href: "/dashboard/support", icon: LifeBuoy },
    ],
  },
]

export function DashboardLayoutClient({
  children,
  user,
  profile,
  company,
  pendingStockRequests = 0,
}: DashboardLayoutClientProps) {
  return (
    <SidebarProvider>
      <DashboardLayoutInner user={user} profile={profile} company={company} pendingStockRequests={pendingStockRequests}>
        {children}
      </DashboardLayoutInner>
    </SidebarProvider>
  )
}

function DashboardLayoutInner({
  children,
  user,
  profile,
  company,
  pendingStockRequests = 0,
}: DashboardLayoutClientProps) {
  const pathname = usePathname()
  const router = useRouter()
  const { theme, setTheme } = useTheme()
  const { state } = useSidebar()

  const userName = profile?.full_name || user?.email?.split("@")[0] || "Usuario"
  const userEmail = user?.email || ""
  const userInitials = userName.split(" ").map((n: string) => n[0]).join("").toUpperCase().slice(0, 2)
  const roleLabel = profile?.role === "company_admin" ? "Administrador" : "Técnico"

  const isActive = (href: string) => {
    if (href === "/dashboard") return pathname === "/dashboard"
    return pathname.startsWith(href)
  }

  const handleSignOut = async () => {
    const supabase = await createClient()
    await supabase.auth.signOut()
    router.push("/login")
  }

  return (
    <>
    <Sidebar variant="inset" collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <Link href="/dashboard">
                <div className="flex aspect-square size-8 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-600 shadow-lg">
                  <Image src="/images/3.png" alt="VeriPest" width={20} height={20} className="object-contain" />
                </div>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-bold">VeriPest</span>
                  <span className="truncate text-xs text-muted-foreground">Portal Operativo</span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        {company && (
          <div className="mx-2 mb-2 flex items-center gap-2 rounded-xl bg-muted/50 px-3 py-2">
            <Building2 className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium truncate">{company.name}</p>
              <p className="text-[10px] text-muted-foreground">Empresa</p>
            </div>
          </div>
        )}
      </SidebarHeader>

      <SidebarContent>
        {navSections.map((section, groupIndex) => (
          <SidebarGroup key={section.title}>
            {groupIndex > 0 && <SidebarSeparator />}
            <SidebarGroupLabel className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              {section.title}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {section.items.map((item) => {
                  const active = isActive(item.href)
                  const badge = item.name === "Inventario" ? pendingStockRequests : 0
                  return (
                    <SidebarMenuItem key={item.name}>
                      <SidebarMenuButton
                        asChild
                        isActive={active}
                        tooltip={state === "collapsed" ? item.name : undefined}
                        className={`transition-all duration-200 ${
                          active
                            ? "bg-primary/10 text-primary font-medium"
                            : "hover:bg-muted/50"
                        }`}
                      >
                        <Link href={item.href}>
                          <item.icon className={`size-4 ${active ? "text-primary" : ""}`} />
                          <span className="truncate">{item.name}</span>
                          {badge > 0 && (
                            <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1.5 text-[10px] font-bold text-destructive-foreground">
                              {badge > 99 ? "99+" : badge}
                            </span>
                          )}
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  )
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}

        <SidebarSeparator />

        <SidebarGroup>
          <SidebarGroupLabel className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            Preferencias
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
                  tooltip={state === "collapsed" ? "Cambiar tema" : undefined}
                  className="transition-all duration-200 hover:bg-muted/50"
                >
                  {theme === "dark" ? (
                    <>
                      <Sun className="size-4" />
                      <span className="truncate">Modo Claro</span>
                    </>
                  ) : (
                    <>
                      <Moon className="size-4" />
                      <span className="truncate">Modo Oscuro</span>
                    </>
                  )}
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton
                  size="lg"
                  className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground transition-all duration-200"
                >
                  <Avatar className="h-8 w-8 rounded-lg">
                    <AvatarImage src={profile?.avatar_url || "/placeholder-user.jpg"} alt={userName} />
                    <AvatarFallback className="rounded-lg text-xs bg-gradient-to-br from-emerald-500 to-emerald-600 text-white font-bold">
                      {userInitials}
                    </AvatarFallback>
                  </Avatar>
                  <div className="grid flex-1 text-left text-sm leading-tight">
                    <span className="truncate font-semibold">{userName}</span>
                    <span className="truncate text-xs text-muted-foreground">{roleLabel}</span>
                  </div>
                  <ChevronUp className="ml-auto size-4" />
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                className="w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-xl"
                side="bottom"
                align="end"
                sideOffset={4}
              >
                <div className="px-2 py-1.5">
                  <p className="text-sm font-semibold">{userName}</p>
                  <p className="text-xs text-muted-foreground">{userEmail}</p>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild className="rounded-lg cursor-pointer">
                  <Link href="/dashboard/settings">
                    <Settings className="mr-2 size-4" />
                    Configuración
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleSignOut} className="rounded-lg cursor-pointer text-destructive focus:text-destructive">
                  <LogOut className="mr-2 size-4" />
                  Cerrar Sesión
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>

    <SidebarInset>
      <header className="flex h-12 shrink-0 items-center gap-2 border-b px-4">
        <SidebarTrigger className="-ml-1" />
        <div className="flex-1" />
        <Button
          onClick={handleSignOut}
          variant="ghost"
          size="sm"
          className="text-muted-foreground hover:text-foreground"
        >
          <LogOut className="h-4 w-4 mr-1" />
          <span className="hidden sm:inline">Cerrar Sesión</span>
        </Button>
      </header>
      <div className="flex flex-1 flex-col">
        {children}
      </div>
    </SidebarInset>
    </>
  )
}
