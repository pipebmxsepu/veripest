"use client"

import type * as React from "react"
import {
  BarChart3,
  Building2,
  Users,
  CreditCard,
  FileText,
  MessageSquare,
  Settings,
  User,
  LayoutDashboard,
  ChevronUp,
  LogOut,
  Package,
  Boxes,
  Sun,
  Moon,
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
  useSidebar,
} from "@/components/ui/sidebar"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import Link from "next/link"
import { usePathname } from "next/navigation"
import Image from "next/image"
import { useTheme } from "next-themes"

// Datos del menú optimizados para responsividad
const data = {
  user: {
    name: "Administrador",
    email: "admin@veripest.com",
    avatar: "/placeholder-user.jpg",
  },
  navMain: [
    {
      title: "Panel Principal",
      items: [
        {
          title: "Dashboard",
          url: "/admin",
          icon: LayoutDashboard,
        },
        {
          title: "Analytics",
          url: "/admin/analytics",
          icon: BarChart3,
        },
      ],
    },
    {
      title: "Gestión",
      items: [
        {
          title: "Empresas",
          url: "/admin/companies",
          icon: Building2,
        },
        {
          title: "Usuarios",
          url: "/admin/users",
          icon: Users,
        },
        {
          title: "Planes",
          url: "/admin/plans",
          icon: Package,
        },
        {
          title: "Tipos de Dispositivos",
          url: "/admin/device-types",
          icon: Boxes,
        },
        {
          title: "Facturación",
          url: "/admin/billing",
          icon: CreditCard,
        },
      ],
    },
    {
      title: "Sistema",
      items: [
        {
          title: "Reportes",
          url: "/admin/reports",
          icon: FileText,
        },
        {
          title: "Soporte",
          url: "/admin/support",
          icon: MessageSquare,
        },
        {
          title: "Configuración",
          url: "/admin/settings",
          icon: Settings,
        },
      ],
    },
  ],
}

export function AdminSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const pathname = usePathname()
  const { state } = useSidebar()
  const { theme, setTheme } = useTheme()

  return (
    <Sidebar variant="inset" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <Link href="/admin">
                  <div className="flex aspect-square size-9 items-center justify-center overflow-hidden rounded-lg bg-primary text-primary-foreground">
                    <Image
                      src="/images/3.png"
                      alt="VeriPest Logo"
                      width={40}
                      height={40}
                      className="h-full w-full object-contain p-1"
                    />
                  </div>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-semibold">VeriPest</span>
                  <span className="truncate text-xs">Admin Panel</span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        {data.navMain.map((group) => (
          <SidebarGroup key={group.title}>
            <SidebarGroupLabel className="text-xs font-medium text-sidebar-foreground/70">
              {group.title}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      asChild
                      isActive={pathname === item.url}
                      tooltip={state === "collapsed" ? item.title : undefined}
                      className="transition-colors duration-200"
                    >
                      <Link href={item.url}>
                        <item.icon className="size-4" />
                        <span className="truncate">{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
        <SidebarGroup>
          <SidebarGroupLabel className="text-xs font-medium text-sidebar-foreground/70">Preferencias</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
                  tooltip={state === "collapsed" ? "Cambiar tema" : undefined}
                  className="transition-colors duration-200"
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
                  className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
                >
                  <Avatar className="h-8 w-8 rounded-lg">
                    <AvatarImage src={data.user.avatar || "/placeholder.svg"} alt={data.user.name} />
                    <AvatarFallback className="rounded-lg text-xs">AD</AvatarFallback>
                  </Avatar>
                  <div className="grid flex-1 text-left text-sm leading-tight">
                    <span className="truncate font-semibold">{data.user.name}</span>
                    <span className="truncate text-xs">{data.user.email}</span>
                  </div>
                  <ChevronUp className="ml-auto size-4" />
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                className="w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-lg"
                side="bottom"
                align="end"
                sideOffset={4}
              >
                <DropdownMenuItem asChild>
                  <Link href="/admin/profile" className="cursor-pointer">
                    <User className="mr-2 size-4" />
                    Perfil
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/auth/signout" className="cursor-pointer">
                    <LogOut className="mr-2 size-4" />
                    Cerrar Sesión
                  </Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  )
}
