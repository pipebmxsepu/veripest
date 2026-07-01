"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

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

    return { success: true }
  } catch (error) {
    console.error("Error checking admin role:", error)
    return { success: false, message: "Error interno del servidor." }
  }
}

// SUBIR PDF DE FACTURA
export async function uploadInvoicePDF(formData: FormData) {
  const authCheck = await checkGlobalAdminRole()
  if (!authCheck.success) {
    return authCheck
  }

  try {
    const invoice_id = formData.get("invoice_id") as string
    // CORREGIDO: Buscar el archivo con el nombre correcto "pdf_file"
    const file = formData.get("pdf_file") as File

    console.log("Upload PDF Debug:", {
      invoice_id,
      file: file ? { name: file.name, size: file.size, type: file.type } : null,
      formDataKeys: Array.from(formData.keys()),
    })

    if (!invoice_id || !file) {
      console.error("Missing data:", { invoice_id: !!invoice_id, file: !!file })
      return { success: false, message: "Datos requeridos faltantes." }
    }

    // Validar el archivo
    if (file.type !== "application/pdf") {
      return { success: false, message: "Solo se permiten archivos PDF." }
    }

    if (file.size > 10 * 1024 * 1024) {
      return { success: false, message: "El archivo no puede ser mayor a 10MB." }
    }

    const supabase = await createClient()

    // Verificar que la factura existe y obtener datos de la empresa
    const { data: invoice, error: invoiceError } = await supabase
      .from("invoices")
      .select(`
        id,
        company:company_id (
          id,
          name
        )
      `)
      .eq("id", invoice_id)
      .single()

    if (invoiceError || !invoice) {
      console.error("Invoice not found:", invoiceError)
      return { success: false, message: "Factura no encontrada." }
    }

    // Generar nombre único para el archivo
    const timestamp = new Date().toISOString().replace(/[:.]/g, "-")
    const companyName = invoice.company?.name || "empresa"
    const fileName = `factura_${companyName.replace(/[^a-zA-Z0-9]/g, "_")}_${timestamp}.pdf`
    const filePath = `invoices/${invoice.company?.id}/${fileName}`

    // Subir archivo a Supabase Storage
    const { data: uploadData, error: uploadError } = await supabase.storage.from("invoices").upload(filePath, file, {
      cacheControl: "3600",
      upsert: false,
    })

    if (uploadError) {
      console.error("Error uploading file:", uploadError)
      return { success: false, message: "Error al subir el archivo." }
    }

    // Obtener URL pública
    const { data: urlData } = supabase.storage.from("invoices").getPublicUrl(filePath)

    // Actualizar la factura con la URL del PDF
    const { error: updateError } = await supabase
      .from("invoices")
      .update({
        sii_pdf_url: urlData.publicUrl,
        sii_pdf_filename: fileName,
      })
      .eq("id", invoice_id)

    if (updateError) {
      console.error("Error updating invoice:", updateError)
      return { success: false, message: "Error al actualizar la factura." }
    }

    revalidatePath("/admin/billing")
    return {
      success: true,
      message: `PDF subido correctamente para ${companyName}.`,
    }
  } catch (error) {
    console.error("Unexpected error uploading PDF:", error)
    return { success: false, message: "Error interno del servidor." }
  }
}

// ELIMINAR PDF DE FACTURA
export async function deleteInvoicePDF(formData: FormData) {
  const authCheck = await checkGlobalAdminRole()
  if (!authCheck.success) {
    return authCheck
  }

  try {
    const invoice_id = formData.get("invoice_id") as string

    if (!invoice_id) {
      return { success: false, message: "ID de factura requerido." }
    }

    const supabase = await createClient()

    // Obtener información de la factura y el archivo
    const { data: invoice, error: invoiceError } = await supabase
      .from("invoices")
      .select(`
        id,
        sii_pdf_url,
        sii_pdf_filename,
        company:company_id (
          id,
          name
        )
      `)
      .eq("id", invoice_id)
      .single()

    if (invoiceError || !invoice) {
      return { success: false, message: "Factura no encontrada." }
    }

    if (!invoice.sii_pdf_url || !invoice.sii_pdf_filename) {
      return { success: false, message: "Esta factura no tiene un PDF adjunto." }
    }

    // Construir la ruta del archivo en Storage
    const filePath = `invoices/${invoice.company?.id}/${invoice.sii_pdf_filename}`

    // Eliminar archivo de Supabase Storage
    const { error: deleteError } = await supabase.storage.from("invoices").remove([filePath])

    if (deleteError) {
      console.error("Error deleting file from storage:", deleteError)
      // Continuar aunque falle el borrado del archivo, para limpiar la referencia en la DB
    }

    // Actualizar la factura para remover las referencias al PDF
    const { error: updateError } = await supabase
      .from("invoices")
      .update({
        sii_pdf_url: null,
        sii_pdf_filename: null,
      })
      .eq("id", invoice_id)

    if (updateError) {
      console.error("Error updating invoice:", updateError)
      return { success: false, message: "Error al actualizar la factura." }
    }

    revalidatePath("/admin/billing")
    return {
      success: true,
      message: `PDF eliminado correctamente de la factura de ${invoice.company?.name}.`,
    }
  } catch (error) {
    console.error("Unexpected error deleting PDF:", error)
    return { success: false, message: "Error interno del servidor." }
  }
}
