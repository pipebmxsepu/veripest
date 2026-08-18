"use server"

import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import type { UserWithDetails, UserStats, UserFilters, UserActionResult } from "@/types/users"
import { getPlanLimits } from "@/lib/plan-limits"

export async function getActiveCompanies(): Promise<{ id: string; name: string; status: string }[]> {
  try {
    const authCheck = await checkGlobalAdminRole()
    if (!authCheck.success) return []

    const supabase = await createClient()
    const { data, error } = await supabase
      .from("companies")
      .select("id, name, status")
      .order("name")

    if (error) {
      console.error("Error fetching companies:", error)
      return []
    }

    return data || []
  } catch (error) {
    console.error("Unexpected error fetching companies:", error)
    return []
  }
}

// Verifica que quien llama sea company_admin/global_admin y que el técnico
// objetivo pertenezca a su empresa (o exista, si es global_admin). Antes,
// updateTechnician/deleteTechnician/createTechnician* no verificaban nada:
// cualquier usuario autenticado -- incluido un tecnico -- podia editar el
// email/contraseña o eliminar la cuenta de cualquier otro usuario del
// sistema, de cualquier empresa, pasando su id directamente.
async function checkTechnicianAccess(
  technicianId: string,
): Promise<{ success: true; companyId: string } | { success: false; message: string }> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { success: false, message: "No autenticado" }

  const { data: callerProfile } = await supabase
    .from("user_profiles")
    .select("role, company_id")
    .eq("id", user.id)
    .single()

  if (!callerProfile || (callerProfile.role !== "company_admin" && callerProfile.role !== "global_admin")) {
    return { success: false, message: "No tienes permisos para realizar esta acción." }
  }

  if (callerProfile.role === "global_admin") {
    const { data: target } = await supabase.from("user_profiles").select("company_id").eq("id", technicianId).single()
    if (!target?.company_id) return { success: false, message: "Técnico no encontrado." }
    return { success: true, companyId: target.company_id }
  }

  if (!callerProfile.company_id) return { success: false, message: "No se pudo obtener la empresa del usuario" }

  const { data: target } = await supabase
    .from("user_profiles")
    .select("company_id, role")
    .eq("id", technicianId)
    .single()

  if (!target || target.company_id !== callerProfile.company_id || target.role !== "technician") {
    return { success: false, message: "No tienes permisos para realizar esta acción sobre este usuario." }
  }

  return { success: true, companyId: callerProfile.company_id }
}

// Verifica que quien llama sea company_admin/global_admin, para acciones
// que no tienen un tecnico objetivo todavia (ej. crear uno nuevo).
async function checkCanManageTechnicians(): Promise<{ success: true; companyId: string } | { success: false; message: string }> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { success: false, message: "No autenticado" }

  const { data: callerProfile } = await supabase
    .from("user_profiles")
    .select("role, company_id")
    .eq("id", user.id)
    .single()

  if (!callerProfile || (callerProfile.role !== "company_admin" && callerProfile.role !== "global_admin")) {
    return { success: false, message: "No tienes permisos para realizar esta acción." }
  }
  if (!callerProfile.company_id) return { success: false, message: "No se pudo obtener la empresa del usuario" }

  return { success: true, companyId: callerProfile.company_id }
}

// Función auxiliar para verificar permisos de admin global
async function checkGlobalAdminRole() {
  try {
    const supabase = await createClient()

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser()

    if (userError || !user) {
      redirect("/login?message=Sesión expirada")
    }

    const { data: profile, error: profileError } = await supabase
      .from("user_profiles")
      .select("role")
      .eq("id", user.id)
      .single()

    if (profileError || !profile || profile.role !== "global_admin") {
      return { success: false, message: "No tienes permisos para realizar esta acción." }
    }

    return { success: true, user }
  } catch (error) {
    console.error("Error checking admin role:", error)
    return { success: false, message: "Error interno del servidor." }
  }
}

// Verifica permisos para editar un usuario via updateUser(). global_admin
// puede editar a cualquiera y asignar cualquier rol. company_admin solo
// puede editar usuarios de su propia empresa y nunca puede asignar el rol
// global_admin (antes, esta funcion exigia global_admin sin excepcion, lo
// que hacia que "Guardar Cambios" fallara siempre para company_admin en el
// RRHH de la empresa -- ver actions/users.ts:team-tab.tsx).
async function checkCanEditUser(
  targetUserId: string,
  newRole: string,
): Promise<{ success: true } | { success: false; message: string }> {
  const supabase = await createClient()
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError || !user) {
    redirect("/login?message=Sesión expirada")
  }

  const { data: callerProfile } = await supabase
    .from("user_profiles")
    .select("role, company_id")
    .eq("id", user.id)
    .single()

  if (!callerProfile) {
    return { success: false, message: "No tienes permisos para realizar esta acción." }
  }

  if (callerProfile.role === "global_admin") {
    return { success: true }
  }

  if (callerProfile.role !== "company_admin") {
    return { success: false, message: "No tienes permisos para realizar esta acción." }
  }

  if (newRole === "global_admin") {
    return { success: false, message: "No tienes permisos para asignar este rol." }
  }

  if (!callerProfile.company_id) {
    return { success: false, message: "No se pudo obtener la empresa del usuario" }
  }

  const { data: target } = await supabase
    .from("user_profiles")
    .select("company_id")
    .eq("id", targetUserId)
    .single()

  if (!target || target.company_id !== callerProfile.company_id) {
    return { success: false, message: "No tienes permisos para editar este usuario." }
  }

  return { success: true }
}

// OBTENER TODOS LOS USUARIOS CON FILTROS
export async function getAllUsers(filters?: UserFilters): Promise<UserWithDetails[]> {
  const authCheck = await checkGlobalAdminRole()
  if (!authCheck.success) {
    return []
  }

  try {
    const supabase = await createClient()
    const adminClient = createAdminClient()

    if (!adminClient) {
      console.error("Admin client not available. Please configure SUPABASE_SERVICE_ROLE_KEY.")
      return []
    }

    let query = supabase.from("user_profiles").select(`
        *,
        company:company_id (
          id,
          name,
          status
        )
      `)

    // Aplicar filtros
    if (filters?.role && filters.role !== "all") {
      query = query.eq("role", filters.role)
    }

    if (filters?.status) {
      switch (filters.status) {
        case "active":
          query = query.eq("is_active", true)
          break
        case "inactive":
          query = query.eq("is_active", false)
          break
      }
    }

    if (filters?.company && filters.company !== "all") {
      query = query.eq("company_id", filters.company)
    }

    const { data: profiles, error: profilesError } = await query.order("created_at", { ascending: false })

    if (profilesError) {
      console.error("Error fetching user profiles:", profilesError)
      return []
    }

    // Obtener datos de auth.users para cada perfil
    const { data: authUsers, error: authError } = await adminClient.auth.admin.listUsers()

    if (authError) {
      console.error("Error fetching auth users:", authError)
      return []
    }

    // Combinar datos
    const usersWithDetails: UserWithDetails[] = profiles.map((profile) => {
      const authUser = authUsers.users.find((u) => u.id === profile.id)

      return {
        ...profile,
        email: authUser?.email || "",
        last_sign_in_at: authUser?.last_sign_in_at || null,
        email_confirmed_at: authUser?.email_confirmed_at || null,
      }
    })

    // Aplicar filtros que requieren datos de auth
    let filteredUsers = usersWithDetails

    if (filters?.search) {
      const searchLower = filters.search.toLowerCase()
      filteredUsers = filteredUsers.filter(
        (user) => user.email.toLowerCase().includes(searchLower) || user.full_name?.toLowerCase().includes(searchLower),
      )
    }

    if (filters?.status === "unconfirmed") {
      filteredUsers = filteredUsers.filter((user) => !user.email_confirmed_at)
    }

    if (filters?.activity) {
      const thirtyDaysAgo = new Date()
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)

      switch (filters.activity) {
        case "active_30_days":
          filteredUsers = filteredUsers.filter(
            (user) => user.last_sign_in_at && new Date(user.last_sign_in_at) > thirtyDaysAgo,
          )
          break
        case "inactive_30_days":
          filteredUsers = filteredUsers.filter(
            (user) => !user.last_sign_in_at || new Date(user.last_sign_in_at) <= thirtyDaysAgo,
          )
          break
      }
    }

    return filteredUsers
  } catch (error) {
    console.error("Error in getAllUsers:", error)
    return []
  }
}

// OBTENER ESTADÍSTICAS DE USUARIOS
export async function getUserStats(): Promise<UserStats> {
  const authCheck = await checkGlobalAdminRole()
  if (!authCheck.success) {
    return {
      total: 0,
      active: 0,
      inactive: 0,
      unconfirmed: 0,
      active_last_30_days: 0,
      by_role: { global_admin: 0, company_admin: 0, technician: 0 },
    }
  }

  try {
    const supabase = await createClient()
    const adminClient = createAdminClient()

    // Obtener estadísticas básicas de perfiles
    const { data: profiles, error: profilesError } = await supabase.from("user_profiles").select("role, is_active")

    if (profilesError) {
      console.error("Error fetching profile stats:", profilesError)
      return {
        total: 0,
        active: 0,
        inactive: 0,
        unconfirmed: 0,
        active_last_30_days: 0,
        by_role: { global_admin: 0, company_admin: 0, technician: 0 },
      }
    }

    const stats: UserStats = {
      total: profiles.length,
      active: profiles.filter((p) => p.is_active).length,
      inactive: profiles.filter((p) => !p.is_active).length,
      unconfirmed: 0,
      active_last_30_days: 0,
      by_role: {
        global_admin: profiles.filter((p) => p.role === "global_admin").length,
        company_admin: profiles.filter((p) => p.role === "company_admin").length,
        technician: profiles.filter((p) => p.role === "technician").length,
      },
    }

    if (adminClient) {
      const { data: authUsers, error: authError } = await adminClient.auth.admin.listUsers()

      if (authError) {
        console.error("Error fetching auth stats:", authError)
      } else if (authUsers) {
        const thirtyDaysAgo = new Date()
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)

        stats.unconfirmed = authUsers.users.filter((u) => !u.email_confirmed_at).length
        stats.active_last_30_days = authUsers.users.filter(
          (u) => u.last_sign_in_at && new Date(u.last_sign_in_at) > thirtyDaysAgo,
        ).length
      }
    }

    return stats
  } catch (error) {
    console.error("Error in getUserStats:", error)
    return {
      total: 0,
      active: 0,
      inactive: 0,
      unconfirmed: 0,
      active_last_30_days: 0,
      by_role: { global_admin: 0, company_admin: 0, technician: 0 },
    }
  }
}

// ACTUALIZAR USUARIO
export async function updateUser(formData: FormData): Promise<UserActionResult> {
  try {
    const userId = formData.get("user_id") as string
    const full_name = formData.get("full_name") as string
    const phone = formData.get("phone") as string
    const role = formData.get("role") as string
    const is_active = formData.get("is_active") === "true"
    const password = formData.get("password") as string | null

    if (!userId) {
      return { success: false, message: "ID de usuario requerido." }
    }

    const authCheck = await checkCanEditUser(userId, role)
    if (!authCheck.success) {
      return authCheck
    }

    if (password && password.trim()) {
      if (password.trim().length < 6) {
        return { success: false, message: "La contraseña debe tener al menos 6 caracteres." }
      }
      const adminClient = createAdminClient()
      if (!adminClient) {
        return { success: false, message: "Función no disponible. Configure SUPABASE_SERVICE_ROLE_KEY." }
      }
      const { error: passwordError } = await adminClient.auth.admin.updateUserById(userId, {
        password: password.trim(),
      })
      if (passwordError) {
        console.error("Error updating password:", passwordError)
        return { success: false, message: "Error al actualizar la contraseña." }
      }
    }

    const supabase = await createClient()

    const { data: user, error } = await supabase
      .from("user_profiles")
      .update({
        full_name: full_name || null,
        phone: phone || null,
        role,
        is_active,
      })
      .eq("id", userId)
      .select("full_name, company_id")
      .single()

    if (error) {
      console.error("Error updating user:", error)
      return { success: false, message: "Error al actualizar el usuario." }
    }

    // Si el nuevo rol es tecnico, asegurarse de que exista el registro vinculado
    if (role === "technician") {
      const { data: existing } = await supabase
        .from("technicians")
        .select("id")
        .eq("user_profile_id", userId)
        .single()

      if (!existing) {
        const { error: techError } = await supabase
          .from("technicians")
          .insert({
            user_profile_id: userId,
            company_id: user.company_id || null,
            full_name: full_name || null,
            phone: phone || null,
            rut: `PEND-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
            is_active: is_active,
          })
        if (techError) {
          console.error("Error creating technician record on role update:", techError)
        }
      } else {
        // Si ya existe, sincronizar nombre y estado
        await supabase
          .from("technicians")
          .update({ full_name: full_name || null, phone: phone || null, is_active })
          .eq("user_profile_id", userId)
      }
    }

    revalidatePath("/admin/users")

    return {
      success: true,
      message: `Usuario ${user.full_name || "sin nombre"} actualizado exitosamente`,
      data: user,
    }
  } catch (error) {
    console.error("Error in updateUser:", error)
    return { success: false, message: "Error inesperado al actualizar el usuario." }
  }
}

// CAMBIAR ESTADO DE USUARIO (ACTIVAR/DESACTIVAR)
export async function toggleUserStatus(formData: FormData): Promise<UserActionResult> {
  const authCheck = await checkGlobalAdminRole()
  if (!authCheck.success) {
    return authCheck
  }

  try {
    const userId = formData.get("user_id") as string
    const currentStatus = formData.get("current_status") === "true"

    if (!userId) {
      return { success: false, message: "ID de usuario requerido." }
    }

    const supabase = await createClient()

    const newStatus = !currentStatus

    const { data: user, error } = await supabase
      .from("user_profiles")
      .update({ is_active: newStatus })
      .eq("id", userId)
      .select("full_name")
      .single()

    if (error) {
      console.error("Error toggling user status:", error)
      return { success: false, message: "Error al cambiar el estado del usuario." }
    }

    revalidatePath("/admin/users")

    const action = newStatus ? "activado" : "desactivado"
    return {
      success: true,
      message: `Usuario ${user.full_name || "sin nombre"} ${action} exitosamente`,
      data: { is_active: newStatus },
    }
  } catch (error) {
    console.error("Error in toggleUserStatus:", error)
    return { success: false, message: "Error inesperado al cambiar el estado." }
  }
}

// RESETEAR CONTRASEÑA
export async function resetUserPassword(formData: FormData): Promise<UserActionResult> {
  const authCheck = await checkGlobalAdminRole()
  if (!authCheck.success) {
    return authCheck
  }

  try {
    const userId = formData.get("user_id") as string

    if (!userId) {
      return { success: false, message: "ID de usuario requerido." }
    }

    const adminClient = createAdminClient()

    if (!adminClient) {
      return {
        success: false,
        message: "Función no disponible. Configure SUPABASE_SERVICE_ROLE_KEY en las variables de entorno.",
      }
    }

    // Obtener email del usuario
    const { data: authUser, error: authError } = await adminClient.auth.admin.getUserById(userId)

    if (authError || !authUser.user) {
      return { success: false, message: "Usuario no encontrado." }
    }

    // Enviar email de reset
    const { error: resetError } = await adminClient.auth.admin.generateLink({
      type: "recovery",
      email: authUser.user.email!,
    })

    if (resetError) {
      console.error("Error sending reset email:", resetError)
      return { success: false, message: "Error al enviar el email de recuperación." }
    }

    return {
      success: true,
      message: `Email de recuperación enviado a ${authUser.user.email}`,
    }
  } catch (error) {
    console.error("Error in resetUserPassword:", error)
    return { success: false, message: "Error inesperado al resetear la contraseña." }
  }
}

// ELIMINAR USUARIO
export async function deleteUser(formData: FormData): Promise<UserActionResult> {
  const authCheck = await checkGlobalAdminRole()
  if (!authCheck.success) {
    return authCheck
  }

  try {
    const userId = formData.get("user_id") as string

    if (!userId) {
      return { success: false, message: "ID de usuario requerido." }
    }

    // No permitir eliminar el propio usuario global_admin
    if (userId === authCheck.user?.id) {
      return { success: false, message: "No puedes eliminar tu propio usuario." }
    }

    const supabase = await createClient()
    const adminClient = createAdminClient()

    if (!adminClient) {
      return {
        success: false,
        message: "Función no disponible. Configure SUPABASE_SERVICE_ROLE_KEY en las variables de entorno.",
      }
    }

    // Verificar que no sea el último global_admin
    const { data: globalAdmins, error: countError } = await supabase
      .from("user_profiles")
      .select("id")
      .eq("role", "global_admin")
      .eq("is_active", true)

    if (countError) {
      return { success: false, message: "Error al verificar administradores." }
    }

    const { data: userToDelete, error: userError } = await supabase
      .from("user_profiles")
      .select("role, full_name")
      .eq("id", userId)
      .single()

    if (userError || !userToDelete) {
      return { success: false, message: "Usuario no encontrado." }
    }

    if (userToDelete.role === "global_admin" && globalAdmins.length <= 1) {
      return { success: false, message: "No se puede eliminar el último administrador global." }
    }

    // Eliminar usuario de auth (esto eliminará automáticamente el perfil por CASCADE)
    const { error: deleteError } = await adminClient.auth.admin.deleteUser(userId)

    if (deleteError) {
      console.error("Error deleting user:", deleteError)
      return { success: false, message: "Error al eliminar el usuario." }
    }

    revalidatePath("/admin/users")

    return {
      success: true,
      message: `Usuario ${userToDelete.full_name || "sin nombre"} eliminado permanentemente`,
    }
  } catch (error) {
    console.error("Error in deleteUser:", error)
    return { success: false, message: "Error inesperado al eliminar el usuario." }
  }
}

// CREAR USUARIO
export async function createUser(formData: FormData): Promise<UserActionResult> {
  const authCheck = await checkGlobalAdminRole()
  if (!authCheck.success) {
    return authCheck
  }

  try {
    const email = formData.get("email") as string
    const password = formData.get("password") as string
    const full_name = formData.get("full_name") as string
    const phone = formData.get("phone") as string
    const role = formData.get("role") as string
    const company_id = formData.get("company_id") as string | null

    if (!email || !password || !role) {
      return { success: false, message: "Email, contraseña y rol son obligatorios." }
    }

    // Validar que si el rol es company_admin, debe tener company_id
    if (role === "company_admin" && !company_id) {
      return { success: false, message: "Los administradores de empresa deben estar asociados a una empresa." }
    }

    // Validar que si el rol es global_admin, NO debe tener company_id
    if (role === "global_admin" && company_id) {
      return { success: false, message: "Los administradores globales no pueden estar asociados a una empresa." }
    }

    const supabase = await createClient()
    const adminClient = createAdminClient()

    if (!adminClient) {
      return {
        success: false,
        message: "Función no disponible. Configure SUPABASE_SERVICE_ROLE_KEY en las variables de entorno.",
      }
    }

    // Verificar que el email no esté en uso
    const { data: existingUser } = await adminClient.auth.admin.listUsers()
    const emailExists = existingUser?.users.some((u) => u.email === email)

    if (emailExists) {
      return { success: false, message: "El email ya está registrado en el sistema." }
    }

    // Si hay company_id, verificar que la empresa existe y está activa
    if (company_id) {
      const { data: company, error: companyError } = await supabase
        .from("companies")
        .select("name, status")
        .eq("id", company_id)
        .single()

      if (companyError || !company) {
        return { success: false, message: "La empresa seleccionada no existe." }
      }

      if (company.status !== "active") {
        return {
          success: false,
          message: "No se puede crear un usuario para una empresa que no está activa.",
        }
      }

      // Validate admin limit if creating a company_admin
      if (role === "company_admin") {
        const planLimits = await getPlanLimits(company_id)
        if (planLimits.maxAdmins !== null) {
          const { count: currentAdmins } = await supabase
            .from("user_profiles")
            .select("*", { count: "exact", head: true })
            .eq("company_id", company_id)
            .eq("role", "company_admin")

          if (currentAdmins !== null && currentAdmins >= planLimits.maxAdmins) {
            return {
              success: false,
              message: `Has alcanzado el límite de ${planLimits.maxAdmins} administradores en tu plan ${planLimits.planName || ""}. Contacta soporte para ampliar tu capacidad.`,
            }
          }
        }
      }
    }

    // Crear usuario en auth
    const { data: authUser, error: authError } = await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true, // Auto-confirmar email
    })

    if (authError) {
      console.error("Error creating auth user:", authError)
      return { success: false, message: "Error al crear el usuario: " + authError.message }
    }

    // Crear perfil de usuario
    const { data: profile, error: profileError } = await supabase
      .from("user_profiles")
      .insert({
        id: authUser.user.id,
        full_name: full_name || null,
        phone: phone || null,
        role,
        company_id: company_id || null,
        is_active: true,
      })
      .select()
      .single()

    if (profileError) {
      console.error("Error creating user profile:", profileError)
      await adminClient.auth.admin.deleteUser(authUser.user.id)
      return { success: false, message: "Error al crear el perfil del usuario: " + profileError.message }
    }

    // Si el rol es tecnico, crear el registro vinculado en la tabla technicians
    if (role === "technician" && company_id) {
      const { error: techError } = await supabase
        .from("technicians")
        .insert({
          user_profile_id: authUser.user.id,
          company_id: company_id,
          full_name: full_name || null,
          email: email || null,
          phone: phone || null,
          rut: `PEND-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
          is_active: true,
        })

      if (techError) {
        // No bloqueamos la creacion del usuario, solo logueamos el error
        console.error("Error creating technician record (user created OK):", techError)
      }
    }

    revalidatePath("/admin/users")

    return {
      success: true,
      message: `Usuario ${full_name || email} creado exitosamente`,
      data: profile,
    }
  } catch (error) {
    console.error("Error in createUser:", error)
    return { success: false, message: "Error inesperado al crear el usuario." }
  }
}

// OBTENER TÉCNICOS PARA LA VISTA DE CALENDARIO
export async function getTechnicians() {
  try {
    const supabase = await createClient()

    const { data: profile } = await supabase
      .from("user_profiles")
      .select("company_id, role")
      .eq("id", (await supabase.auth.getUser()).data.user?.id)
      .single()

    if (!profile) {
      return { success: false, error: "No se pudo obtener el perfil del usuario" }
    }

    let query = supabase
      .from("user_profiles")
      .select("id, full_name, phone, is_active, role, rut, signature_url, max_daily_minutes")
      .eq("role", "technician")
      .eq("is_active", true)
      .order("full_name", { ascending: true })

    // If not global admin, filter by company
    if (profile.role !== "global_admin") {
      query = query.eq("company_id", profile.company_id)
    }

    const { data, error } = await query

    if (error) {
      console.error("Error fetching technicians:", error)
      return { success: false, error: error.message }
    }

    // user_profiles no tiene columna email (vive en auth.users) -- sin este
    // merge, la tabla de tecnicos y el dialogo de edicion siempre mostraban
    // el email en blanco, y como el campo es "required" en el formulario de
    // edicion, no se podia guardar ningun cambio sin re-escribir el email a mano.
    const adminClient = createAdminClient()
    if (adminClient && data.length > 0) {
      const { data: authUsers } = await adminClient.auth.admin.listUsers()
      const dataWithEmail = data.map((technician) => ({
        ...technician,
        email: authUsers?.users.find((u) => u.id === technician.id)?.email || "",
      }))
      return { success: true, data: dataWithEmail }
    }

    return { success: true, data }
  } catch (error) {
    console.error("Error in getTechnicians:", error)
    return { success: false, error: "Error inesperado al obtener técnicos" }
  }
}

// ─── Equipo completo de la empresa para Recursos Humanos -- a diferencia de
// getTechnicians() (que se usa para asignar servicios, rutas, bodegas, etc.
// y por eso debe seguir mostrando SOLO tecnicos reales), esta trae tambien
// a los administradores de la empresa, y no descarta a los usuarios
// inactivos -- el filtro "Inactivos" de la pantalla de Equipo nunca podia
// mostrar nada porque la consulta ya los excluia de raiz.
export async function getCompanyStaff() {
  try {
    const supabase = await createClient()

    const { data: profile } = await supabase
      .from("user_profiles")
      .select("company_id, role")
      .eq("id", (await supabase.auth.getUser()).data.user?.id)
      .single()

    if (!profile) {
      return { success: false, error: "No se pudo obtener el perfil del usuario" }
    }

    let query = supabase
      .from("user_profiles")
      .select("id, full_name, phone, is_active, role, rut, signature_url, max_daily_minutes")
      .in("role", ["technician", "company_admin"])
      .order("full_name", { ascending: true })

    if (profile.role !== "global_admin") {
      query = query.eq("company_id", profile.company_id)
    }

    const { data, error } = await query

    if (error) {
      console.error("Error fetching company staff:", error)
      return { success: false, error: error.message }
    }

    const adminClient = createAdminClient()
    if (adminClient && data.length > 0) {
      const { data: authUsers } = await adminClient.auth.admin.listUsers()
      const dataWithEmail = data.map((member) => ({
        ...member,
        email: authUsers?.users.find((u) => u.id === member.id)?.email || "",
      }))
      return { success: true, data: dataWithEmail }
    }

    return { success: true, data }
  } catch (error) {
    console.error("Error in getCompanyStaff:", error)
    return { success: false, error: "Error inesperado al obtener el equipo" }
  }
}

export async function getTechnicianById(id: string) {
  try {
    const supabase = await createClient()
    const adminClient = createAdminClient()

    const { data: tech, error } = await supabase
      .from("user_profiles")
      .select("id, full_name, phone, is_active, role, rut, signature_url, max_daily_minutes, company_id")
      .eq("id", id)
      .eq("role", "technician")
      .single()

    if (error || !tech) {
      return { success: false, error: "Técnico no encontrado" }
    }

    let email = ""
    if (adminClient) {
      const { data: authUser } = await adminClient.auth.admin.getUserById(id)
      email = authUser?.user?.email || ""
    }

    return { success: true, data: { ...tech, email } }
  } catch (error) {
    return { success: false, error: "Error al obtener técnico" }
  }
}

// CRUD FUNCTIONS FOR TECHNICIANS

// CREAR TÉCNICO
export async function createTechnician(data: {
  full_name: string
  email: string
  phone?: string
  is_active: boolean
}): Promise<UserActionResult> {
  try {
    const supabase = await createClient()
    const adminClient = createAdminClient()

    if (!adminClient) {
      return {
        success: false,
        message: "Función no disponible. Configure SUPABASE_SERVICE_ROLE_KEY.",
      }
    }

    // Get current user's company
    const { data: profile } = await supabase
      .from("user_profiles")
      .select("company_id, role")
      .eq("id", (await supabase.auth.getUser()).data.user?.id)
      .single()

    if (!profile || !profile.company_id) {
      return { success: false, message: "No se pudo obtener la empresa del usuario" }
    }
    if (profile.role !== "company_admin" && profile.role !== "global_admin") {
      return { success: false, message: "No tienes permisos para realizar esta acción." }
    }

    // Check if email already exists
    const { data: existingUser } = await adminClient.auth.admin.listUsers()
    const emailExists = existingUser?.users.some((u) => u.email === data.email)

    if (emailExists) {
      return { success: false, message: "El email ya está registrado en el sistema" }
    }

    // Create auth user with temporary password
    const tempPassword = Math.random().toString(36).slice(-12) + "Aa1!"
    const { data: authUser, error: authError } = await adminClient.auth.admin.createUser({
      email: data.email,
      password: tempPassword,
      email_confirm: true,
    })

    if (authError) {
      console.error("Error creating auth user:", authError)
      return { success: false, message: "Error al crear el usuario: " + authError.message }
    }

    // Create user profile
    const { data: newProfile, error: profileError } = await supabase
      .from("user_profiles")
      .insert({
        id: authUser.user.id,
        full_name: data.full_name,
        phone: data.phone || null,
        role: "technician",
        company_id: profile.company_id,
        is_active: data.is_active,
      })
      .select()
      .single()

    if (profileError) {
      console.error("Error creating user profile:", profileError)
      await adminClient.auth.admin.deleteUser(authUser.user.id)
      return { success: false, message: "Error al crear el perfil: " + profileError.message }
    }

    // Sync to technicians table (non-blocking)
    if (profile.company_id) {
      const { error: techError } = await supabase
        .from("technicians")
        .insert({
          user_profile_id: authUser.user.id,
          company_id: profile.company_id,
          full_name: data.full_name || null,
          email: data.email || null,
          phone: data.phone || null,
          rut: `PEND-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
          is_active: data.is_active,
        })

      if (techError) {
        console.error("Error creating technician record (user created OK):", techError)
      }
    }

    revalidatePath("/dashboard/technicians")

    return {
      success: true,
      message: `Técnico ${data.full_name} creado exitosamente`,
      data: newProfile,
    }
  } catch (error) {
    console.error("Error in createTechnician:", error)
    return { success: false, message: "Error inesperado al crear el técnico" }
  }
}

// ACTUALIZAR TÉCNICO
export async function updateTechnician(
  technicianId: string,
  data: {
    full_name: string
    rut: string
    email: string
    password?: string
    phone?: string
    is_active: boolean
    signature?: File
    max_daily_minutes?: number
  },
): Promise<UserActionResult> {
  try {
    console.log("[v0] updateTechnician called with:", { technicianId, hasSignature: !!data.signature })

    const access = await checkTechnicianAccess(technicianId)
    if (!access.success) return access

    const supabase = await createClient()
    const adminClient = createAdminClient()

    if (!adminClient) {
      return {
        success: false,
        message: "Función no disponible. Configure SUPABASE_SERVICE_ROLE_KEY.",
      }
    }

    const profile = { company_id: access.companyId }

    const { data: existingRut } = await supabase
      .from("user_profiles")
      .select("id")
      .eq("company_id", profile.company_id)
      .eq("rut", data.rut)
      .neq("id", technicianId)
      .single()

    if (existingRut) {
      return { success: false, message: "Ya existe un técnico con este RUT en tu empresa" }
    }

    let signatureUrl: string | undefined
    if (data.signature) {
      console.log("[v0] Uploading signature file:", data.signature.name, data.signature.type)

      const fileExt = data.signature.name.split(".").pop()
      const fileName = `${technicianId}-${Date.now()}.${fileExt}`
      const filePath = `signatures/${profile.company_id}/${fileName}`

      const { error: uploadError } = await supabase.storage
        .from("technician-signatures")
        .upload(filePath, data.signature, {
          upsert: true,
          contentType: data.signature.type,
        })

      if (uploadError) {
        console.error("[v0] Error uploading signature:", uploadError)
        return { success: false, message: "Error al subir la firma: " + uploadError.message }
      }

      const {
        data: { publicUrl },
      } = supabase.storage.from("technician-signatures").getPublicUrl(filePath)
      signatureUrl = publicUrl
      console.log("[v0] Signature uploaded successfully:", signatureUrl)
    }

    const { data: authUser } = await adminClient.auth.admin.getUserById(technicianId)
    if (authUser.user && data.email && authUser.user.email !== data.email) {
      console.log("[v0] Updating email from", authUser.user.email, "to", data.email)
      const { error: emailError } = await adminClient.auth.admin.updateUserById(technicianId, {
        email: data.email,
      })
      if (emailError) {
        console.error("[v0] Error updating email:", emailError)
        return { success: false, message: "Error al actualizar el email" }
      }
    }

    if (data.password) {
      const { error: passwordError } = await adminClient.auth.admin.updateUserById(technicianId, {
        password: data.password,
      })
      if (passwordError) {
        console.error("[v0] Error updating password:", passwordError)
        return { success: false, message: "Error al actualizar la contraseña" }
      }
    }

    const updateData: any = {
      full_name: data.full_name,
      rut: data.rut,
      phone: data.phone || null,
      is_active: data.is_active,
      max_daily_minutes: data.max_daily_minutes ?? 420,
    }

    if (signatureUrl) {
      updateData.signature_url = signatureUrl
    }

    console.log("[v0] Updating user_profiles with:", updateData)

    const { error } = await supabase
      .from("user_profiles")
      .update(updateData)
      .eq("id", technicianId)
      .eq("company_id", profile.company_id)

    if (error) {
      console.error("[v0] Error updating technician:", error)
      return { success: false, message: "Error al actualizar el técnico: " + error.message }
    }

    console.log("[v0] Technician updated successfully")
    revalidatePath("/dashboard/technicians")

    return {
      success: true,
      message: `Técnico ${data.full_name} actualizado exitosamente`,
    }
  } catch (error) {
    console.error("[v0] Error in updateTechnician:", error)
    return { success: false, message: "Error inesperado al actualizar el técnico" }
  }
}

// ELIMINAR TÉCNICO
export async function deleteTechnician(technicianId: string): Promise<UserActionResult> {
  try {
    const access = await checkTechnicianAccess(technicianId)
    if (!access.success) return access

    const adminClient = createAdminClient()

    if (!adminClient) {
      return {
        success: false,
        message: "Función no disponible. Configure SUPABASE_SERVICE_ROLE_KEY.",
      }
    }

    // La fila de "technicians" (user_profile_id -> user_profiles) no tiene
    // ON DELETE CASCADE, asi que hay que borrarla antes de eliminar el
    // usuario de auth o el cascade hacia user_profiles queda bloqueado por
    // esa FK y auth.admin.deleteUser falla para cualquier tecnico.
    await adminClient.from("technicians").delete().eq("user_profile_id", technicianId)

    // Delete user from auth (this will cascade delete the profile)
    const { error: deleteError } = await adminClient.auth.admin.deleteUser(technicianId)

    if (deleteError) {
      console.error("Error deleting technician:", deleteError)
      return { success: false, message: "Error al eliminar el técnico" }
    }

    revalidatePath("/dashboard/technicians")

    return {
      success: true,
      message: "Técnico eliminado exitosamente",
    }
  } catch (error) {
    console.error("Error in deleteTechnician:", error)
    return { success: false, message: "Error inesperado al eliminar el técnico" }
  }
}

// CREAR TÉCNICO CON VALIDACIÓN DE LÍMITE DE PLAN Y CARGA DE FIRMA
export async function createTechnicianWithValidation(data: {
  full_name: string
  rut: string
  email: string
  password: string
  phone?: string
  is_active: boolean
  signatureFile: File | null
}): Promise<UserActionResult & { limitReached?: boolean }> {
  try {
    const supabase = await createClient()
    const adminClient = createAdminClient()

    if (!adminClient) {
      return {
        success: false,
        message: "Función no disponible. Configure SUPABASE_SERVICE_ROLE_KEY.",
      }
    }

    // Get current user's company and profile
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) {
      return { success: false, message: "Usuario no autenticado" }
    }

    const { data: profile } = await supabase.from("user_profiles").select("company_id, role").eq("id", user.id).single()

    if (!profile || !profile.company_id) {
      return { success: false, message: "No se pudo obtener la empresa del usuario" }
    }
    if (profile.role !== "company_admin" && profile.role !== "global_admin") {
      return { success: false, message: "No tienes permisos para realizar esta acción." }
    }

    // Get plan limits
    const planLimits = await getPlanLimits(profile.company_id)

    // Get current technician count
    const { count: currentCount } = await supabase
      .from("user_profiles")
      .select("*", { count: "exact", head: true })
      .eq("company_id", profile.company_id)
      .eq("role", "technician")

    const maxTechnicians = planLimits.maxTechnicians

    // maxTechnicians === null significa plan sin limite (ej: Corporativo);
    // solo se aplica el tope cuando el plan realmente define uno.
    if (maxTechnicians !== null && currentCount !== null && currentCount >= maxTechnicians) {
      // Create support ticket
      await supabase.from("support_tickets").insert({
        company_id: profile.company_id,
        user_name: profile.full_name || "Usuario",
        user_email: data.email,
        subject: "Solicitud de ampliación de límite de técnicos",
        description: `La empresa ha alcanzado el límite de ${maxTechnicians} técnicos permitidos en su plan. Solicita ampliar la capacidad para agregar más técnicos.`,
        category: "billing",
        priority: "medium",
        status: "open",
      })

      return {
        success: false,
        limitReached: true,
        message: `Has alcanzado el límite de técnicos permitidos en tu plan (${maxTechnicians}). Se ha creado un ticket de soporte automáticamente. Contáctanos para ampliar tu capacidad.`,
      }
    }

    // Check if RUT already exists in the company
    const { data: existingRut } = await supabase
      .from("user_profiles")
      .select("id")
      .eq("company_id", profile.company_id)
      .eq("rut", data.rut)
      .single()

    if (existingRut) {
      return { success: false, message: "Ya existe un técnico con este RUT en tu empresa" }
    }

    // Check if email already exists
    const { data: existingUser } = await adminClient.auth.admin.listUsers()
    const emailExists = existingUser?.users.some((u) => u.email === data.email)

    if (emailExists) {
      return { success: false, message: "El email ya está registrado en el sistema" }
    }

    // Create auth user
    const { data: authUser, error: authError } = await adminClient.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
    })

    if (authError) {
      console.error("Error creating auth user:", authError)
      return { success: false, message: "Error al crear el usuario: " + authError.message }
    }

    let signatureUrl: string | null = null
    if (data.signatureFile) {
      const fileExt = data.signatureFile.name.split(".").pop()
      const fileName = `${authUser.user.id}-signature.${fileExt}`
      const filePath = `signatures/${profile.company_id}/${fileName}`

      const { data: uploadData, error: uploadError } = await supabase.storage
        .from("technician-signatures")
        .upload(filePath, data.signatureFile, {
          upsert: true,
          contentType: data.signatureFile.type,
        })

      if (uploadError) {
        console.error("Error uploading signature:", uploadError)
        // Continue without signature
      } else {
        const {
          data: { publicUrl },
        } = supabase.storage.from("technician-signatures").getPublicUrl(filePath)
        signatureUrl = publicUrl
      }
    }

    // Create user profile
    const { data: newProfile, error: profileError } = await supabase
      .from("user_profiles")
      .insert({
        id: authUser.user.id,
        full_name: data.full_name,
        rut: data.rut,
        phone: data.phone || null,
        role: "technician",
        company_id: profile.company_id,
        is_active: data.is_active,
        signature_url: signatureUrl,
        max_daily_minutes: 420,
      })
      .select()
      .single()

    if (profileError) {
      console.error("Error creating user profile:", profileError)
      await adminClient.auth.admin.deleteUser(authUser.user.id)
      return { success: false, message: "Error al crear el perfil: " + profileError.message }
    }

    // Sync to technicians table (non-blocking)
    if (profile.company_id) {
      const { error: techError } = await supabase
        .from("technicians")
        .insert({
          user_profile_id: authUser.user.id,
          company_id: profile.company_id,
          full_name: data.full_name || null,
          email: data.email || null,
          phone: data.phone || null,
          rut: data.rut || `PEND-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
          is_active: data.is_active,
        })

      if (techError) {
        console.error("Error creating technician record (user created OK):", techError)
      }
    }

    revalidatePath("/dashboard/technicians")

    return {
      success: true,
      message: `Técnico ${data.full_name} creado exitosamente`,
      data: newProfile,
    }
  } catch (error) {
    console.error("Error in createTechnicianWithValidation:", error)
    return { success: false, message: "Error inesperado al crear el técnico" }
  }
}

// CREAR ADMIN EMPRESA DESDE RRHH (con validacion de limite de plan). Version
// company_admin-safe de crear un administrador de empresa -- createUser()
// (la usada por el portal super admin) exige ser global_admin, asi que un
// company_admin no puede usarla para agregar otro admin a su propio equipo.
export async function createCompanyAdminWithValidation(data: {
  full_name: string
  email: string
  password: string
  phone?: string
  is_active: boolean
}): Promise<UserActionResult & { limitReached?: boolean }> {
  try {
    const supabase = await createClient()
    const adminClient = createAdminClient()

    if (!adminClient) {
      return { success: false, message: "Función no disponible. Configure SUPABASE_SERVICE_ROLE_KEY." }
    }

    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) {
      return { success: false, message: "Usuario no autenticado" }
    }

    const { data: profile } = await supabase.from("user_profiles").select("company_id, role, full_name").eq("id", user.id).single()

    if (!profile || !profile.company_id) {
      return { success: false, message: "No se pudo obtener la empresa del usuario" }
    }
    if (profile.role !== "company_admin" && profile.role !== "global_admin") {
      return { success: false, message: "No tienes permisos para realizar esta acción." }
    }

    const planLimits = await getPlanLimits(profile.company_id)

    const { count: currentAdmins } = await supabase
      .from("user_profiles")
      .select("*", { count: "exact", head: true })
      .eq("company_id", profile.company_id)
      .eq("role", "company_admin")

    const maxAdmins = planLimits.maxAdmins

    if (maxAdmins !== null && currentAdmins !== null && currentAdmins >= maxAdmins) {
      await supabase.from("support_tickets").insert({
        company_id: profile.company_id,
        user_name: profile.full_name || "Usuario",
        user_email: data.email,
        subject: "Solicitud de ampliación de límite de administradores",
        description: `La empresa ha alcanzado el límite de ${maxAdmins} administradores permitidos en su plan. Solicita ampliar la capacidad para agregar más administradores.`,
        category: "billing",
        priority: "medium",
        status: "open",
      })

      return {
        success: false,
        limitReached: true,
        message: `Has alcanzado el límite de administradores permitidos en tu plan (${maxAdmins}). Se ha creado un ticket de soporte automáticamente. Contáctanos para ampliar tu capacidad.`,
      }
    }

    const { data: existingUser } = await adminClient.auth.admin.listUsers()
    const emailExists = existingUser?.users.some((u) => u.email === data.email)

    if (emailExists) {
      return { success: false, message: "El email ya está registrado en el sistema" }
    }

    const { data: authUser, error: authError } = await adminClient.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
    })

    if (authError) {
      console.error("Error creating auth user:", authError)
      return { success: false, message: "Error al crear el usuario: " + authError.message }
    }

    const { data: newProfile, error: profileError } = await supabase
      .from("user_profiles")
      .insert({
        id: authUser.user.id,
        full_name: data.full_name,
        phone: data.phone || null,
        role: "company_admin",
        company_id: profile.company_id,
        is_active: data.is_active,
      })
      .select()
      .single()

    if (profileError) {
      console.error("Error creating user profile:", profileError)
      await adminClient.auth.admin.deleteUser(authUser.user.id)
      return { success: false, message: "Error al crear el perfil: " + profileError.message }
    }

    revalidatePath("/dashboard/hr")

    return {
      success: true,
      message: `Administrador ${data.full_name} creado exitosamente`,
      data: newProfile,
    }
  } catch (error) {
    console.error("Error in createCompanyAdminWithValidation:", error)
    return { success: false, message: "Error inesperado al crear el administrador" }
  }
}

// Limites de plan + conteo actual de administradores/tecnicos de la
// empresa del usuario autenticado -- usado por el boton "Añadir Miembro"
// de RRHH para mostrar la alerta de limite antes de intentar crear.
export async function getTeamLimits(): Promise<
  | { success: true; maxAdmins: number | null; maxTechnicians: number | null; currentAdmins: number; currentTechnicians: number; planName: string | null }
  | { success: false }
> {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) return { success: false }

    const { data: profile } = await supabase.from("user_profiles").select("company_id").eq("id", user.id).single()
    if (!profile?.company_id) return { success: false }

    const planLimits = await getPlanLimits(profile.company_id)

    const [{ count: currentAdmins }, { count: currentTechnicians }] = await Promise.all([
      supabase.from("user_profiles").select("*", { count: "exact", head: true }).eq("company_id", profile.company_id).eq("role", "company_admin"),
      supabase.from("user_profiles").select("*", { count: "exact", head: true }).eq("company_id", profile.company_id).eq("role", "technician"),
    ])

    return {
      success: true,
      maxAdmins: planLimits.maxAdmins,
      maxTechnicians: planLimits.maxTechnicians,
      currentAdmins: currentAdmins ?? 0,
      currentTechnicians: currentTechnicians ?? 0,
      planName: planLimits.planName,
    }
  } catch (error) {
    console.error("Error in getTeamLimits:", error)
    return { success: false }
  }
}
