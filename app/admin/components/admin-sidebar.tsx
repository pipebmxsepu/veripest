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
  PieChart,
  Clock,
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
  useSidebar,
} from "@/components/ui/sidebar"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import Link from "next/link"
import { usePathname } from "next/navigation"
import Image from "next/image"
import { useTheme } from "next-themes"

interface AdminSidebarProps extends React.ComponentProps<typeof Sidebar> {
  user?: any
  profile?: any
}

const navMain = [
  {
    title: "Panel Principal",
    items: [
      { title: "Dashboard", url: "/admin", icon: LayoutDashboard },
      { title: "Analytics", url: "/admin/analytics", icon: BarChart3 },
      { title: "Estadísticas", url: "/admin/stats", icon: PieChart },
    ],
  },
  {
    title: "Gestión",
    items: [
      { title: "Empresas", url: "/admin/companies", icon: Building2 },
      { title: "Usuarios", url: "/admin/users", icon: Users },
      { title: "Planes", url: "/admin/plans", icon: Package },
      { title: "Dispositivos", url: "/admin/device-types", icon: Boxes },
      { title: "Facturación", url: "/admin/billing", icon: CreditCard },
      { title: "Asistencia", url: "/admin/attendance", icon: Clock },
    ],
  },
  {
    title: "Sistema",
    items: [
      { title: "Reportes", url: "/admin/reports", icon: FileText },
      { title: "Soporte", url: "/admin/support", icon: MessageSquare },
      { title: "Configuración", url: "/admin/settings", icon: Settings },
    ],
  },
]

export function AdminSidebar({ user, profile, ...props }: AdminSidebarProps) {
  const pathname = usePathname()
  const { state } = useSidebar()
  const { theme, setTheme } = useTheme()

  const userName = user?.user_metadata?.full_name || user?.email?.split("@")[0] || "Admin"
  const userEmail = user?.email || "admin@veripest.com"
  const userInitials = userName.split(" ").map((n: string) => n[0]).join("").toUpperCase().slice(0, 2)

  const isActive = (url: string) => {
    if (url === "/admin") return pathname === "/admin"
    return pathname.startsWith(url)
  }

  return (
    <Sidebar variant="inset" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <Link href="/admin">
                <div className="flex aspect-square size-8 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-violet-600 shadow-lg">
                  <Image src="/images/3.png" alt="VeriPest" width={20} height={20} className="object-contain" />
                </div>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-bold">VeriPest</span>
                  <span className="truncate text-xs text-muted-foreground">Admin Global</span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        {navMain.map((group, groupIndex) => (
          <SidebarGroup key={group.title}>
            {groupIndex > 0 && <SidebarSeparator />}
            <SidebarGroupLabel className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              {group.title}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      asChild
                      isActive={isActive(item.url)}
                      tooltip={state === "collapsed" ? item.title : undefined}
                      className={`transition-all duration-200 ${
                        isActive(item.url)
                          ? "bg-primary/10 text-primary font-medium"
                          : "hover:bg-muted/50"
                      }`}
                    >
                      <Link href={item.url}>
                        <item.icon className={`size-4 ${isActive(item.url) ? "text-primary" : ""}`} />
                        <span className="truncate">{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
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
                    <AvatarImage src={user?.user_metadata?.avatar_url || "/placeholder-user.jpg"} alt={userName} />
                    <AvatarFallback className="rounded-lg text-xs bg-gradient-to-br from-violet-500 to-violet-600 text-white font-bold">
                      {userInitials}
                    </AvatarFallback>
                  </Avatar>
                  <div className="grid flex-1 text-left text-sm leading-tight">
                    <span className="truncate font-semibold">{userName}</span>
                    <span className="truncate text-xs text-muted-foreground">{userEmail}</span>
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
                  <Badge className="mt-1 rounded-full text-[10px] bg-violet-100 dark:bg-violet-900/30 text-violet-800 dark:text-violet-200 border-violet-200 dark:border-violet-800">
                    Global Admin
                  </Badge>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild className="rounded-lg cursor-pointer">
                  <Link href="/admin/profile">
                    <User className="mr-2 size-4" />
                    Perfil
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="rounded-lg cursor-pointer text-destructive focus:text-destructive">
                  <Link href="/auth/signout">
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
