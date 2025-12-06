export interface CustomReport {
  id: string
  name: string
  description?: string
  report_type: "financial" | "operational" | "user_activity" | "support" | "custom"
  query_config: Record<string, any>
  chart_config?: Record<string, any>
  filters?: Record<string, any>
  is_public: boolean
  created_by?: string
  created_at: string
  updated_at: string
}

export interface ScheduledReport {
  id: string
  report_id: string
  name: string
  schedule_type: "daily" | "weekly" | "monthly" | "quarterly"
  schedule_config: Record<string, any>
  recipients: string[]
  last_sent_at?: string
  next_send_at?: string
  is_active: boolean
  created_by?: string
  created_at: string
  updated_at: string
  report?: CustomReport
}

export interface ReportHistory {
  id: string
  scheduled_report_id?: string
  report_id: string
  sent_to: string[]
  sent_at: string
  status: "sent" | "failed" | "pending"
  error_message?: string
  file_url?: string
  report?: CustomReport
  scheduled_report?: ScheduledReport
}

export interface SystemMetric {
  id: string
  metric_type: string
  metric_name: string
  metric_value: number
  metric_data?: Record<string, any>
  period_start: string
  period_end: string
  calculated_at: string
}

export interface ReportFilter {
  dateRange?: {
    start: string
    end: string
  }
  reportType?: string
  status?: string
  priority?: string
  plan?: string
  role?: string
  metric?: string
}

export interface ChartConfig {
  type: "line" | "bar" | "pie" | "area" | "dashboard"
  title: string
  xAxis?: string
  yAxis?: string
  colors: string[]
  layout?: string
  columns?: number
}

export interface QueryConfig {
  tables: string[]
  metrics: string[]
  groupBy: string
  dateRange: string
  widgets?: Array<{
    type: string
    title: string
    value?: string
    format?: string
  }>
}

export interface ReportMetrics {
  totalReports: number
  scheduledReports: number
  sentToday: number
  avgExecutionTime: number
}

export interface CreateReportData {
  name: string
  description?: string
  report_type: CustomReport["report_type"]
  query_config: QueryConfig
  chart_config?: ChartConfig
  filters?: Record<string, any>
  is_public: boolean
}

export interface UpdateReportData extends Partial<CreateReportData> {
  id: string
}

export interface CreateScheduledReportData {
  report_id: string
  name: string
  schedule_type: ScheduledReport["schedule_type"]
  schedule_config: Record<string, any>
  recipients: string[]
  next_send_at?: string
}

export interface UpdateScheduledReportData extends Partial<CreateScheduledReportData> {
  id: string
}
