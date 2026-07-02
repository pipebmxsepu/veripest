import { getOrdersForAdmin } from "@/actions/services"
import { getTechnicians } from "@/actions/users"
import { createClient } from "@/lib/supabase/server"
import { OrdersClient } from "./orders-client"

export const metadata = {
  title: "Órdenes de Trabajo | VeriPest",
}

export default async function OrdersPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("role")
    .eq("id", user?.id ?? "")
    .single()

  const [ordersResult, techniciansResult] = await Promise.all([
    getOrdersForAdmin(),
    getTechnicians(),
  ])

  const orders = ordersResult.data ?? []
  const technicians = Array.isArray(techniciansResult)
    ? techniciansResult
    : (techniciansResult as any)?.data ?? []

  const canDelete =
    profile?.role === "global_admin" || profile?.role === "company_admin"

  return (
    <OrdersClient
      initialOrders={orders}
      technicians={technicians}
      canDelete={canDelete}
      userRole={profile?.role ?? ""}
    />
  )
}
