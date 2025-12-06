"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { useToast } from "@/hooks/use-toast"
import {
  Settings,
  Mail,
  Shield,
  FileText,
  Bell,
  Plus,
  Edit,
  Trash2,
  Download,
  RefreshCw,
  TestTube,
  Save,
  Loader2,
  Database,
  BarChart3,
} from "lucide-react"
import {
  getSystemSettings,
  updateSystemSetting,
  getNotificationTemplates,
  createNotificationTemplate,
  updateNotificationTemplate,
  deleteNotificationTemplate,
  testEmailConfiguration,
  exportSettings,
  resetSettingsToDefault,
  type SystemSetting,
  type NotificationTemplate,
} from "@/actions/settings"
import {
  SETTING_CATEGORIES,
  NOTIFICATION_TYPES,
  NOTIFICATION_CATEGORIES,
  BOOLEAN_SETTINGS,
  NUMBER_SETTINGS,
  type SettingCategory,
  type NotificationType,
  type NotificationCategory,
} from "@/types/settings"

export default function SettingsPage() {
  const [settings, setSettings] = useState<SystemSetting[]>([])
  const [templates, setTemplates] = useState<NotificationTemplate[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState<string | null>(null)
  const [testingEmail, setTestingEmail] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [resetting, setResetting] = useState(false)
  const [editingTemplate, setEditingTemplate] = useState<NotificationTemplate | null>(null)
  const [isTemplateDialogOpen, setIsTemplateDialogOpen] = useState(false)
  const { toast } = useToast()

  // Cargar datos iniciales
  useEffect(() => {
    loadData()
  }, [])

  const loadData = async () => {
    try {
      setLoading(true)
      const [settingsData, templatesData] = await Promise.all([getSystemSettings(), getNotificationTemplates()])
      setSettings(settingsData)
      setTemplates(templatesData)
    } catch (error) {
      console.error("Error loading data:", error)
      toast({
        title: "Error",
        description: "Error al cargar configuraciones",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  // Actualizar configuración
  const handleSettingUpdate = async (key: string, value: string) => {
    try {
      setSaving(key)
      await updateSystemSetting(key, value)

      // Actualizar estado local
      setSettings((prev) => prev.map((setting) => (setting.key === key ? { ...setting, value } : setting)))

      toast({
        title: "Configuración actualizada",
        description: "Los cambios se han guardado correctamente",
      })
    } catch (error) {
      console.error("Error updating setting:", error)
      toast({
        title: "Error",
        description: "Error al actualizar configuración",
        variant: "destructive",
      })
    } finally {
      setSaving(null)
    }
  }

  // Probar configuración de email
  const handleTestEmail = async () => {
    try {
      setTestingEmail(true)
      const result = await testEmailConfiguration()

      toast({
        title: result.success ? "Prueba exitosa" : "Error en prueba",
        description: result.message,
        variant: result.success ? "default" : "destructive",
      })
    } catch (error) {
      console.error("Error testing email:", error)
      toast({
        title: "Error",
        description: "Error al probar configuración de email",
        variant: "destructive",
      })
    } finally {
      setTestingEmail(false)
    }
  }

  // Exportar configuraciones
  const handleExport = async () => {
    try {
      setExporting(true)
      const data = await exportSettings()

      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" })
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = `veripest-settings-${new Date().toISOString().split("T")[0]}.json`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)

      toast({
        title: "Exportación exitosa",
        description: "Configuraciones exportadas correctamente",
      })
    } catch (error) {
      console.error("Error exporting settings:", error)
      toast({
        title: "Error",
        description: "Error al exportar configuraciones",
        variant: "destructive",
      })
    } finally {
      setExporting(false)
    }
  }

  // Resetear configuraciones
  const handleReset = async () => {
    try {
      setResetting(true)
      await resetSettingsToDefault()
      await loadData()

      toast({
        title: "Configuraciones restablecidas",
        description: "Se han restaurado los valores por defecto",
      })
    } catch (error) {
      console.error("Error resetting settings:", error)
      toast({
        title: "Error",
        description: "Error al restablecer configuraciones",
        variant: "destructive",
      })
    } finally {
      setResetting(false)
    }
  }

  // Manejar plantilla de notificación
  const handleTemplateSubmit = async (templateData: Omit<NotificationTemplate, "id" | "created_at" | "updated_at">) => {
    try {
      if (editingTemplate) {
        await updateNotificationTemplate(editingTemplate.id, templateData)
        toast({
          title: "Plantilla actualizada",
          description: "La plantilla se ha actualizado correctamente",
        })
      } else {
        await createNotificationTemplate(templateData)
        toast({
          title: "Plantilla creada",
          description: "La plantilla se ha creado correctamente",
        })
      }

      await loadData()
      setIsTemplateDialogOpen(false)
      setEditingTemplate(null)
    } catch (error) {
      console.error("Error saving template:", error)
      toast({
        title: "Error",
        description: "Error al guardar plantilla",
        variant: "destructive",
      })
    }
  }

  // Eliminar plantilla
  const handleDeleteTemplate = async (id: string) => {
    try {
      await deleteNotificationTemplate(id)
      await loadData()

      toast({
        title: "Plantilla eliminada",
        description: "La plantilla se ha eliminado correctamente",
      })
    } catch (error) {
      console.error("Error deleting template:", error)
      toast({
        title: "Error",
        description: "Error al eliminar plantilla",
        variant: "destructive",
      })
    }
  }

  // Agrupar configuraciones por categoría
  const settingsByCategory = settings.reduce(
    (acc, setting) => {
      if (!acc[setting.category as SettingCategory]) {
        acc[setting.category as SettingCategory] = []
      }
      acc[setting.category as SettingCategory].push(setting)
      return acc
    },
    {} as Record<SettingCategory, SystemSetting[]>,
  )

  // Renderizar campo de configuración
  const renderSettingField = (setting: SystemSetting) => {
    const isSaving = saving === setting.key

    if (BOOLEAN_SETTINGS.includes(setting.key)) {
      return (
        <div className="flex items-center justify-between p-4 bg-background border border-border rounded-lg hover:bg-muted/50 transition-all duration-200">
          <div className="space-y-1">
            <Label className="text-foreground font-medium">{setting.description}</Label>
            <p className="text-sm text-muted-foreground">Clave: {setting.key}</p>
          </div>
          <div className="flex items-center space-x-2">
            {isSaving && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
            <Switch
              checked={setting.value === "true"}
              onCheckedChange={(checked) => handleSettingUpdate(setting.key, checked.toString())}
              disabled={isSaving}
            />
          </div>
        </div>
      )
    }

    return (
      <div className="space-y-3 p-4 bg-background border border-border rounded-lg hover:bg-muted/50 transition-all duration-200">
        <Label htmlFor={setting.key} className="text-foreground font-medium">
          {setting.description}
        </Label>
        <div className="flex items-center space-x-2">
          <Input
            id={setting.key}
            type={NUMBER_SETTINGS.includes(setting.key) ? "number" : "text"}
            value={setting.value}
            onChange={(e) => handleSettingUpdate(setting.key, e.target.value)}
            disabled={isSaving}
            className="flex-1 bg-background border-input focus:border-primary"
          />
          {isSaving && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
        </div>
        <p className="text-sm text-muted-foreground">Clave: {setting.key}</p>
      </div>
    )
  }

  // Obtener icono para cada categoría
  const getCategoryIcon = (category: string) => {
    switch (category) {
      case "system":
        return <Database className="h-5 w-5" />
      case "billing":
        return <FileText className="h-5 w-5" />
      case "notifications":
        return <Bell className="h-5 w-5" />
      case "security":
        return <Shield className="h-5 w-5" />
      case "reports":
        return <BarChart3 className="h-5 w-5" />
      default:
        return <Settings className="h-5 w-5" />
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-4">
          <Loader2 className="h-8 w-8 animate-spin mx-auto text-muted-foreground" />
          <div className="space-y-2">
            <h3 className="text-lg font-medium text-foreground">Cargando configuraciones...</h3>
            <p className="text-sm text-muted-foreground">Obteniendo configuraciones del sistema</p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header con gradiente */}
      <div className="relative bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
        <div className="absolute inset-0 bg-gradient-to-r from-blue-600/10 via-purple-600/10 to-emerald-600/10" />
        <div className="relative px-6 py-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <div className="p-3 bg-white/10 rounded-xl backdrop-blur-sm">
                <Settings className="h-8 w-8 text-white" />
              </div>
              <div className="space-y-2">
                <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-400 via-purple-400 to-emerald-400 bg-clip-text text-transparent">
                  Configuraciones del Sistema
                </h1>
                <p className="text-slate-300">Gestiona las configuraciones globales y plantillas de notificación</p>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              <Button
                variant="outline"
                onClick={handleTestEmail}
                disabled={testingEmail}
                className="bg-white/10 border-white/20 text-white hover:bg-white/20 backdrop-blur-sm transition-all duration-200"
              >
                {testingEmail ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <TestTube className="h-4 w-4 mr-2" />
                )}
                Probar Email
              </Button>
              <Button
                variant="outline"
                onClick={handleExport}
                disabled={exporting}
                className="bg-white/10 border-white/20 text-white hover:bg-white/20 backdrop-blur-sm transition-all duration-200"
              >
                {exporting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Download className="h-4 w-4 mr-2" />}
                Exportar
              </Button>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    variant="outline"
                    disabled={resetting}
                    className="bg-white/10 border-white/20 text-white hover:bg-white/20 backdrop-blur-sm transition-all duration-200"
                  >
                    {resetting ? (
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    ) : (
                      <RefreshCw className="h-4 w-4 mr-2" />
                    )}
                    Resetear
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent className="bg-background border-border">
                  <AlertDialogHeader>
                    <AlertDialogTitle className="text-foreground">¿Resetear configuraciones?</AlertDialogTitle>
                    <AlertDialogDescription className="text-muted-foreground">
                      Esta acción restaurará todas las configuraciones a sus valores por defecto. Esta acción no se
                      puede deshacer.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel className="bg-background border-border text-foreground hover:bg-muted">
                      Cancelar
                    </AlertDialogCancel>
                    <AlertDialogAction onClick={handleReset} className="bg-red-600 hover:bg-red-700 text-white">
                      Resetear
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </div>
        </div>
      </div>

      <div className="p-6 space-y-6">
        <Tabs defaultValue="system" className="space-y-6">
          <TabsList className="grid w-full grid-cols-6 bg-background border border-border">
            {Object.entries(SETTING_CATEGORIES).map(([category, title]) => (
              <TabsTrigger
                key={category}
                value={category}
                className="flex items-center space-x-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
              >
                {getCategoryIcon(category)}
                <span className="hidden sm:inline">{title}</span>
              </TabsTrigger>
            ))}
            <TabsTrigger
              value="templates"
              className="flex items-center space-x-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
            >
              <Mail className="h-4 w-4" />
              <span className="hidden sm:inline">Plantillas</span>
            </TabsTrigger>
          </TabsList>

          {Object.entries(SETTING_CATEGORIES).map(([category, title]) => (
            <TabsContent key={category} value={category} className="space-y-6">
              <Card className="bg-background border-border">
                <CardHeader className="pb-4">
                  <div className="flex items-center space-x-3">
                    {getCategoryIcon(category)}
                    <div>
                      <CardTitle className="text-xl font-semibold text-foreground">{title}</CardTitle>
                      <CardDescription className="text-muted-foreground">
                        Configuraciones relacionadas con {title.toLowerCase()}
                      </CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {settingsByCategory[category as SettingCategory]?.map((setting) => (
                    <div key={setting.id}>{renderSettingField(setting)}</div>
                  ))}
                  {!settingsByCategory[category as SettingCategory]?.length && (
                    <div className="text-center py-8">
                      <div className="text-muted-foreground">
                        No hay configuraciones disponibles para esta categoría
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          ))}

          <TabsContent value="templates" className="space-y-6">
            <Card className="bg-background border-border">
              <CardHeader className="pb-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <Mail className="h-6 w-6 text-primary" />
                    <div>
                      <CardTitle className="text-xl font-semibold text-foreground">
                        Plantillas de Notificación
                      </CardTitle>
                      <CardDescription className="text-muted-foreground">
                        Gestiona las plantillas para diferentes tipos de notificaciones
                      </CardDescription>
                    </div>
                  </div>
                  <Dialog open={isTemplateDialogOpen} onOpenChange={setIsTemplateDialogOpen}>
                    <DialogTrigger asChild>
                      <Button
                        onClick={() => setEditingTemplate(null)}
                        className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white shadow-lg transition-all duration-200"
                      >
                        <Plus className="h-4 w-4 mr-2" />
                        Nueva Plantilla
                      </Button>
                    </DialogTrigger>
                    <TemplateDialog
                      template={editingTemplate}
                      onSubmit={handleTemplateSubmit}
                      onClose={() => {
                        setIsTemplateDialogOpen(false)
                        setEditingTemplate(null)
                      }}
                    />
                  </Dialog>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {templates.map((template) => (
                    <div
                      key={template.id}
                      className="border border-border rounded-lg p-4 bg-background hover:bg-muted/50 transition-all duration-200"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center space-x-3">
                          <h3 className="font-medium text-foreground">{template.name}</h3>
                          <Badge
                            variant="outline"
                            className="bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300 border-blue-200 dark:border-blue-800"
                          >
                            {NOTIFICATION_TYPES[template.type]}
                          </Badge>
                          <Badge variant="secondary" className="bg-muted text-muted-foreground">
                            {NOTIFICATION_CATEGORIES[template.category as NotificationCategory]}
                          </Badge>
                          {template.is_active && (
                            <Badge className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300">
                              Activa
                            </Badge>
                          )}
                        </div>
                        <div className="flex items-center space-x-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setEditingTemplate(template)
                              setIsTemplateDialogOpen(true)
                            }}
                            className="bg-background border-border hover:bg-muted"
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button
                                variant="outline"
                                size="sm"
                                className="bg-background border-border hover:bg-red-50 dark:hover:bg-red-900/20 hover:border-red-200 dark:hover:border-red-800"
                              >
                                <Trash2 className="h-4 w-4 text-red-600" />
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent className="bg-background border-border">
                              <AlertDialogHeader>
                                <AlertDialogTitle className="text-foreground">¿Eliminar plantilla?</AlertDialogTitle>
                                <AlertDialogDescription className="text-muted-foreground">
                                  Esta acción eliminará permanentemente la plantilla "{template.name}". Esta acción no
                                  se puede deshacer.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel className="bg-background border-border text-foreground hover:bg-muted">
                                  Cancelar
                                </AlertDialogCancel>
                                <AlertDialogAction
                                  onClick={() => handleDeleteTemplate(template.id)}
                                  className="bg-red-600 hover:bg-red-700 text-white"
                                >
                                  Eliminar
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </div>
                      </div>
                      <p className="text-sm text-muted-foreground mb-2">{template.subject}</p>
                      <p className="text-sm text-muted-foreground">Variables: {template.variables}</p>
                    </div>
                  ))}
                  {templates.length === 0 && (
                    <div className="text-center py-12">
                      <Mail className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
                      <h3 className="text-lg font-medium text-foreground mb-2">No hay plantillas</h3>
                      <p className="text-muted-foreground mb-6">Crea tu primera plantilla de notificación</p>
                      <Button
                        onClick={() => {
                          setEditingTemplate(null)
                          setIsTemplateDialogOpen(true)
                        }}
                        className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white shadow-lg transition-all duration-200"
                      >
                        <Plus className="h-4 w-4 mr-2" />
                        Nueva Plantilla
                      </Button>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}

// Componente para el diálogo de plantilla
function TemplateDialog({
  template,
  onSubmit,
  onClose,
}: {
  template: NotificationTemplate | null
  onSubmit: (data: Omit<NotificationTemplate, "id" | "created_at" | "updated_at">) => void
  onClose: () => void
}) {
  const [formData, setFormData] = useState({
    name: template?.name || "",
    type: template?.type || ("email" as NotificationType),
    category: template?.category || "welcome",
    subject: template?.subject || "",
    content: template?.content || "",
    variables: template?.variables || "",
    is_active: template?.is_active ?? true,
  })
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSubmitting(true)
    try {
      await onSubmit(formData)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto bg-background border-border">
      <DialogHeader className="pb-4">
        <DialogTitle className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
          {template ? "Editar Plantilla" : "Nueva Plantilla"}
        </DialogTitle>
        <DialogDescription className="text-muted-foreground">
          {template
            ? "Modifica los detalles de la plantilla de notificación"
            : "Crea una nueva plantilla de notificación"}
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Información Básica */}
        <div className="space-y-4">
          <div className="flex items-center space-x-2 pb-2 border-b border-border">
            <Mail className="h-5 w-5 text-primary" />
            <h3 className="text-lg font-semibold text-foreground">Información Básica</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="name" className="text-sm font-medium text-foreground">
                Nombre de la Plantilla *
              </Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
                required
                className="h-11 bg-background border-input focus:border-primary"
                placeholder="Ej: Bienvenida de usuario"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="type" className="text-sm font-medium text-foreground">
                Tipo de Notificación *
              </Label>
              <Select
                value={formData.type}
                onValueChange={(value: NotificationType) => setFormData((prev) => ({ ...prev, type: value }))}
              >
                <SelectTrigger className="h-11 bg-background border-input focus:border-primary">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-background border-border">
                  {Object.entries(NOTIFICATION_TYPES).map(([key, label]) => (
                    <SelectItem key={key} value={key} className="text-foreground hover:bg-muted focus:bg-muted">
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="category" className="text-sm font-medium text-foreground">
                Categoría *
              </Label>
              <Select
                value={formData.category}
                onValueChange={(value: NotificationCategory) => setFormData((prev) => ({ ...prev, category: value }))}
              >
                <SelectTrigger className="h-11 bg-background border-input focus:border-primary">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-background border-border">
                  {Object.entries(NOTIFICATION_CATEGORIES).map(([key, label]) => (
                    <SelectItem key={key} value={key} className="text-foreground hover:bg-muted focus:bg-muted">
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center space-x-3 pt-8">
              <Switch
                id="is_active"
                checked={formData.is_active}
                onCheckedChange={(checked) => setFormData((prev) => ({ ...prev, is_active: checked }))}
              />
              <Label htmlFor="is_active" className="text-sm font-medium text-foreground">
                Plantilla activa
              </Label>
            </div>
          </div>
        </div>

        {/* Contenido */}
        <div className="space-y-4">
          <div className="flex items-center space-x-2 pb-2 border-b border-border">
            <FileText className="h-5 w-5 text-primary" />
            <h3 className="text-lg font-semibold text-foreground">Contenido</h3>
          </div>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="subject" className="text-sm font-medium text-foreground">
                Asunto *
              </Label>
              <Input
                id="subject"
                value={formData.subject}
                onChange={(e) => setFormData((prev) => ({ ...prev, subject: e.target.value }))}
                required
                className="h-11 bg-background border-input focus:border-primary"
                placeholder="Ej: Bienvenido a VeriPest - {{user_name}}"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="content" className="text-sm font-medium text-foreground">
                Contenido del Mensaje *
              </Label>
              <Textarea
                id="content"
                value={formData.content}
                onChange={(e) => setFormData((prev) => ({ ...prev, content: e.target.value }))}
                rows={8}
                required
                className="bg-background border-input focus:border-primary resize-none"
                placeholder="Escribe el contenido de la plantilla aquí. Usa {{variable}} para variables dinámicas."
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="variables" className="text-sm font-medium text-foreground">
                Variables Disponibles
              </Label>
              <Input
                id="variables"
                value={formData.variables}
                onChange={(e) => setFormData((prev) => ({ ...prev, variables: e.target.value }))}
                placeholder="user_name,company_name,amount,due_date"
                className="h-11 bg-background border-input focus:border-primary"
              />
              <div className="bg-muted/50 border border-border rounded-lg p-3">
                <p className="text-sm text-muted-foreground">
                  <strong>Consejo:</strong> Separa las variables con comas. Úsalas en el contenido con la sintaxis:{" "}
                  <code className="bg-background px-1 py-0.5 rounded text-xs">{"{{variable_name}}"}</code>
                </p>
              </div>
            </div>
          </div>
        </div>

        <DialogFooter className="pt-6 border-t border-border">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isSubmitting}
            className="bg-background border-border text-foreground hover:bg-muted"
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            disabled={isSubmitting}
            className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white shadow-lg transition-all duration-200"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                {template ? "Actualizando..." : "Creando..."}
              </>
            ) : (
              <>
                <Save className="h-4 w-4 mr-2" />
                {template ? "Actualizar" : "Crear"}
              </>
            )}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  )
}
