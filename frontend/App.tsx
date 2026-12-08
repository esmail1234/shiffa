import { useEffect, useState, type FormEvent, type Dispatch, type SetStateAction, type ReactNode } from 'react'
import {
  Activity, CalendarDays, ChevronLeft, CircleDollarSign, ClipboardList,
  LayoutDashboard, Menu, Stethoscope, Users, UserRound, Building2,
  FileText, ReceiptText, BarChart3, Search, Bell, Settings, X, LogOut
} from 'lucide-react'
import './App.css'

const API_BASE = import.meta.env.VITE_API_URL || 'http://127.0.0.1:4000'

type View = 'dashboard' | 'appointments' | 'patients' | 'doctors' | 'specialties' | 'visits' | 'invoices' | 'reports' | 'users'

type Appointment = {
  id: string
  patient: string
  doctor: string
  specialty: string
  date: string
  time: string
  status: 'محجوز' | 'تم الحضور' | 'مكتمل' | 'ملغي' | 'لم يحضر'
}

type AuthUser = {
  id: string
  role: 'MANAGER' | 'DOCTOR' | 'RECEPTIONIST' | 'PATIENT'
  fullName: string
}

const navigation: Array<{ id: View; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'لوحة التحكم', icon: LayoutDashboard },
  { id: 'appointments', label: 'المواعيد', icon: CalendarDays },
  { id: 'patients', label: 'المرضى', icon: Users },
  { id: 'doctors', label: 'الأطباء', icon: Stethoscope },
  { id: 'specialties', label: 'التخصصات', icon: Building2 },
  { id: 'visits', label: 'الزيارات والوصفات', icon: ClipboardList },
  { id: 'invoices', label: 'الفواتير والمدفوعات', icon: ReceiptText },
  { id: 'reports', label: 'التقارير', icon: BarChart3 },
  { id: 'users', label: 'المستخدمون', icon: UserRound }
]

const toArabicStatus = (status: string): Appointment['status'] => {
  const statuses: Record<string, Appointment['status']> = {
    BOOKED: 'محجوز',
    CHECKED_IN: 'تم الحضور',
    COMPLETED: 'مكتمل',
    CANCELLED: 'ملغي',
    NO_SHOW: 'لم يحضر'
  }
  return statuses[status] || 'محجوز'
}

const normalizeAppointment = (item: Record<string, unknown>): Appointment => ({
  id: String(item.id),
  patient: String(item.patient || (item.patient as Record<string, unknown>)?.fullName || ''),
  doctor: String(item.doctor || (item.doctor as Record<string, unknown>)?.fullName || ''),
  specialty: String(item.specialty || ''),
  date: String(item.date || ''),
  time: String(item.time || ''),
  status: toArabicStatus(String(item.status))
})

async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem('shifaa_access_token')
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers
    },
    credentials: 'include'
  })
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(result.message || 'تعذر تنفيذ الطلب')
  return result as T
}

const roleLabels: Record<AuthUser['role'], string> = {
  MANAGER: 'مدير النظام',
  DOCTOR: 'طبيب',
  RECEPTIONIST: 'موظف استقبال',
  PATIENT: 'مريض'
}

const roleNavigation: Record<AuthUser['role'], View[]> = {
  MANAGER: ['dashboard', 'appointments', 'patients', 'doctors', 'specialties', 'visits', 'invoices', 'reports', 'users'],
  RECEPTIONIST: ['dashboard', 'appointments', 'patients', 'doctors', 'specialties', 'invoices'],
  DOCTOR: ['dashboard', 'appointments', 'patients', 'visits'],
  PATIENT: ['dashboard', 'appointments', 'patients', 'doctors', 'visits', 'invoices']
}

function App() {
  const [view, setView] = useState<View>('dashboard')
  const [appointments, setAppointments] = useState<Appointment[]>([])
  const [menuOpen, setMenuOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [auth, setAuth] = useState<AuthUser | null>(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [logoutOpen, setLogoutOpen] = useState(false)
  const [logoutError, setLogoutError] = useState('')
  const [loggingOut, setLoggingOut] = useState(false)

  const logout = async () => {
    setLoggingOut(true)
    setLogoutError('')
    try {
      const token = localStorage.getItem('shifaa_access_token')
      const response = await fetch(`${API_BASE}/api/auth/logout`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        credentials: 'include'
      })
      const result = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(result.message || 'تعذر تسجيل الخروج، حاول مرة أخرى')
      localStorage.removeItem('shifaa_access_token')
      setAuth(null)
      setLogoutOpen(false)
    } catch (reason) {
      setLogoutError(reason instanceof Error ? reason.message : 'تعذر تسجيل الخروج، حاول مرة أخرى')
    } finally {
      setLoggingOut(false)
    }
  }

  useEffect(() => {
    const token = localStorage.getItem('shifaa_access_token')
    if (!token) {
      setAuthLoading(false)
      return
    }
    fetch(`${API_BASE}/api/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
      credentials: 'include'
    })
      .then(async (response) => {
        if (!response.ok) throw new Error('unauthorized')
        return response.json()
      })
      .then((user) => setAuth({ id: user.id, role: user.role, fullName: user.fullName }))
      .catch(() => localStorage.removeItem('shifaa_access_token'))
      .finally(() => setAuthLoading(false))
  }, [])

  useEffect(() => {
    if (!auth) return
    const token = localStorage.getItem('shifaa_access_token')
    fetch(`${API_BASE}/api/appointments`, {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      credentials: 'include'
    })
      .then((response) => response.ok ? response.json() : [])
      .then((items: Array<Record<string, unknown>>) => setAppointments(items.map(normalizeAppointment)))
      .catch(() => setAppointments([]))
  }, [auth])

  if (authLoading) {
    return <div className="auth-loading" dir="rtl">جارٍ تحميل شفــــاء...</div>
  }
  if (!auth) {
    return <LoginPage onAuthenticated={(user, token) => {
      localStorage.setItem('shifaa_access_token', token)
      setAuth(user)
    }} />
  }

  const filteredAppointments = appointments.filter((item) =>
    `${item.patient} ${item.doctor} ${item.specialty}`.includes(search)
  )

  const selectView = (nextView: View) => {
    setView(nextView)
    setMenuOpen(false)
  }

  return (
    <div className="app-shell" dir="rtl">
      {menuOpen && <button className="backdrop" aria-label="إغلاق القائمة" onClick={() => setMenuOpen(false)} />}
      <aside className={menuOpen ? 'sidebar open' : 'sidebar'}>
        <div className="brand">
          <div className="brand-mark"><Activity size={24} /></div>
          <div><strong>شفاء</strong><span>المجمع الطبي</span></div>
          <button className="close-menu" onClick={() => setMenuOpen(false)}><X size={20} /></button>
        </div>
        <nav>
          {navigation.filter((item) => roleNavigation[auth.role].includes(item.id)).map((item) => {
            const Icon = item.icon
            return (
              <button key={item.id} className={view === item.id ? 'nav-item active' : 'nav-item'} onClick={() => selectView(item.id)}>
                <Icon size={20} />
                <span>{item.label}</span>
                {view === item.id && <ChevronLeft size={16} className="nav-arrow" />}
              </button>
            )
          })}
        </nav>
        <button className="settings-link"><Settings size={20} /><span>الإعدادات</span></button>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <button className="menu-button" onClick={() => setMenuOpen(true)}><Menu size={22} /></button>
          <div className="top-search"><Search size={18} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="ابحث عن مريض، طبيب أو موعد..." /></div>
          <div className="top-actions">
            <button className="icon-button" aria-label="الإشعارات"><Bell size={20} /><span className="notification-dot" /></button>
            <div className="profile">
              <div className="avatar">{auth.fullName.charAt(0)}</div>
              <div><strong>{auth.fullName}</strong><span>{{ MANAGER: 'مدير النظام', DOCTOR: 'طبيب', RECEPTIONIST: 'موظف استقبال', PATIENT: 'مريض' }[auth.role]}</span></div>
            </div>
            <button className="icon-button logout-button" type="button" aria-label="تسجيل الخروج" title="تسجيل الخروج" onClick={() => { setLogoutError(''); setLogoutOpen(true) }}><LogOut size={19} /></button>
          </div>
        </header>

        <div className="content">
          {view === 'dashboard' && <Dashboard auth={auth} appointments={filteredAppointments} onNavigate={selectView} />}
              {view === 'appointments' && <Appointments auth={auth} appointments={filteredAppointments} setAppointments={setAppointments} />}
              {view !== 'dashboard' && view !== 'appointments' && <ManagementPage auth={auth} view={view} />}
        </div>
      </main>
      {logoutOpen && <div className="modal-backdrop" role="presentation" onMouseDown={() => !loggingOut && setLogoutOpen(false)}>
        <section className="modal logout-dialog" role="alertdialog" aria-modal="true" aria-labelledby="logout-title" onMouseDown={(event) => event.stopPropagation()}>
          <div className="modal-header"><div><span className="eyebrow">نظام شفاء</span><h2 id="logout-title">تأكيد تسجيل الخروج</h2></div><button type="button" aria-label="إغلاق" onClick={() => setLogoutOpen(false)} disabled={loggingOut}><X size={20} /></button></div>
          <p>هل أنت متأكد أنك تريد تسجيل الخروج من حسابك؟</p>
          {logoutError && <div className="page-error">{logoutError}</div>}
          <div className="logout-dialog-actions"><button className="secondary-button" type="button" onClick={() => setLogoutOpen(false)} disabled={loggingOut}>إلغاء</button><button className="logout-confirm-button" type="button" onClick={() => void logout()} disabled={loggingOut}><LogOut size={17} />{loggingOut ? 'جارٍ تسجيل الخروج...' : 'نعم، تسجيل الخروج'}</button></div>
        </section>
      </div>}
    </div>
  )
}

type DashboardData = {
  date: string
  metrics: Record<string, number>
  statusCounts: Record<string, number>
  appointments: Array<Record<string, unknown>>
  appointmentTrend: Array<{ date: string; label: string; count: number }>
}

function Dashboard({ auth, appointments, onNavigate }: { auth: AuthUser; appointments: Appointment[]; onNavigate: (view: View) => void }) {
  const [data, setData] = useState<DashboardData | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    apiRequest<DashboardData>('/api/dashboard')
      .then(setData)
      .catch((reason: Error) => setError(reason.message))
  }, [auth])

  const metrics = data?.metrics || {}
  const todayAppointments = data?.appointments.map(normalizeAppointment) || appointments
  const completed = data?.statusCounts.COMPLETED || 0
  const checkedIn = data?.statusCounts.CHECKED_IN || 0
  const booked = data?.statusCounts.BOOKED || 0
  const total = completed + checkedIn + booked + (data?.statusCounts.NO_SHOW || 0) + (data?.statusCounts.CANCELLED || 0)
  const completedStop = total ? completed / total * 100 : 0
  const checkedStop = total ? completedStop + checkedIn / total * 100 : 0
  const bookedStop = total ? checkedStop + booked / total * 100 : 0
  const dateLabel = data?.date
    ? new Intl.DateTimeFormat('ar-EG', { dateStyle: 'full' }).format(new Date(`${data.date}T12:00:00`))
    : new Intl.DateTimeFormat('ar-EG', { dateStyle: 'full' }).format(new Date())
  const roleHeading = auth.role === 'PATIENT'
    ? `مرحبًا، ${auth.fullName}`
    : auth.role === 'DOCTOR'
      ? `صباح الخير، د. ${auth.fullName}`
      : `صباح الخير، ${auth.fullName}`

  const metricCards = auth.role === 'PATIENT'
    ? [
      { label: 'مواعيدي القادمة', value: metrics.upcomingAppointments || 0, icon: CalendarDays, tone: 'blue' },
      { label: 'زياراتي الطبية', value: metrics.myVisits || 0, icon: ClipboardList, tone: 'purple' },
      { label: 'وصفاتي الطبية', value: metrics.myPrescriptions || 0, icon: FileText, tone: 'green' }
    ]
    : auth.role === 'DOCTOR'
      ? [
        { label: 'مواعيد اليوم', value: metrics.appointmentsToday || 0, icon: CalendarDays, tone: 'blue' },
        { label: 'مرضى في ملفي', value: metrics.assignedPatients || 0, icon: Users, tone: 'purple' },
        { label: 'زيارات اليوم', value: metrics.myVisitsToday || 0, icon: ClipboardList, tone: 'green' }
      ]
      : [
        { label: 'مواعيد اليوم', value: metrics.appointmentsToday || 0, icon: CalendarDays, tone: 'blue' },
        { label: 'إجمالي المرضى', value: metrics.patients || 0, icon: Users, tone: 'purple' },
        { label: 'الأطباء النشطون', value: metrics.doctors || 0, icon: Stethoscope, tone: 'green' },
        { label: 'إيرادات اليوم', value: money(metrics.revenueToday || 0), icon: CircleDollarSign, tone: 'orange' }
      ]

  return (
    <>
      <div className="page-heading">
        <div><span className="eyebrow">{dateLabel}</span><h1>{roleHeading}</h1></div>
        {(auth.role === 'MANAGER' || auth.role === 'RECEPTIONIST' || auth.role === 'PATIENT') &&
          <button className="primary-button" onClick={() => onNavigate('appointments')}><CalendarDays size={18} />حجز موعد جديد</button>}
      </div>
      {error && <div className="page-error">{error}</div>}
      <section className="metric-grid">
        {metricCards.map((metric) => <Metric key={metric.label} label={metric.label} value={String(metric.value)} detail="من بيانات النظام" icon={metric.icon} tone={metric.tone} />)}
      </section>
      <section className="dashboard-grid analytics-grid">
        <div className="card trend-card">
          <div className="card-header"><div><h2>نشاط المواعيد خلال الأسبوع</h2><p>اتجاه الحجوزات المسجلة في النظام</p></div><span className="trend-period">آخر ٧ أيام</span></div>
          <TrendChart data={data?.appointmentTrend || []} series={[{ key: 'count', label: 'المواعيد', color: '#f5a623' }]} gradientId="dashboard-appointments" />
        </div>
        <div className="card activity-card">
          <div className="card-header"><div><h2>حالة المواعيد</h2><p>ملخص المواعيد لهذا اليوم</p></div></div>
          <div className="donut-wrap">
            <div className="donut" style={{ background: `conic-gradient(#f5a623 0 ${completedStop}%, #20a477 ${completedStop}% ${checkedStop}%, #d987e8 ${checkedStop}% ${bookedStop}%, #e8e8e2 ${bookedStop}% 100%)` }}>
              <div><strong>{total}</strong><span>موعد</span></div>
            </div>
          </div>
          <div className="legend">
            <div><i className="legend-blue" /><span>مكتمل</span><strong>{completed}</strong></div>
            <div><i className="legend-green" /><span>حضر</span><strong>{checkedIn}</strong></div>
            <div><i className="legend-orange" /><span>محجوز</span><strong>{booked}</strong></div>
          </div>
        </div>
      </section>
      <div className="card appointments-card dashboard-appointments">
        <div className="card-header"><div><h2>{auth.role === 'PATIENT' ? 'مواعيدي القادمة' : auth.role === 'DOCTOR' ? 'جدول اليوم' : 'مواعيد اليوم'}</h2><p>{todayAppointments.length} موعد مسجل في قاعدة البيانات</p></div><button onClick={() => onNavigate('appointments')}>عرض الكل</button></div>
        <AppointmentTable appointments={todayAppointments} />
      </div>
    </>
  )
}

type TrendPoint = { label: string; [key: string]: string | number }
type TrendSeries = { key: string; label: string; color: string }

function TrendChart({ data, series, gradientId, formatValue = (value) => String(value) }: {
  data: TrendPoint[]
  series: TrendSeries[]
  gradientId: string
  formatValue?: (value: number) => string
}) {
  const width = 720
  const height = 250
  const padding = { top: 18, right: 18, bottom: 34, left: 44 }
  const plotWidth = width - padding.left - padding.right
  const plotHeight = height - padding.top - padding.bottom
  const maximum = Math.max(1, ...data.flatMap((point) => series.map((item) => Number(point[item.key]) || 0)))
  const pointsFor = (item: TrendSeries) => data.map((point, index) => ({
    x: padding.left + (data.length > 1 ? index * plotWidth / (data.length - 1) : plotWidth / 2),
    y: padding.top + plotHeight - (Number(point[item.key]) || 0) / maximum * plotHeight,
    value: Number(point[item.key]) || 0,
    label: point.label
  }))
  const pathFor = (points: ReturnType<typeof pointsFor>) => points.map((point, index) => `${index ? 'L' : 'M'}${point.x},${point.y}`).join(' ')
  if (!data.length) return <div className="trend-chart-empty">لا توجد بيانات في هذه الفترة</div>

  return <div className="trend-chart">
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="مخطط إحصائي">
      <defs>{series.map((item) => <linearGradient key={item.key} id={`${gradientId}-${item.key}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={item.color} stopOpacity=".28" /><stop offset="100%" stopColor={item.color} stopOpacity=".015" /></linearGradient>)}</defs>
      {[0, 1, 2, 3].map((step) => {
        const y = padding.top + plotHeight * step / 3
        return <g key={step}><line x1={padding.left} x2={width - padding.right} y1={y} y2={y} stroke="#ecece7" strokeDasharray={step === 3 ? undefined : '3 5'} /><text className="chart-axis-label" x={padding.left - 10} y={y + 4} textAnchor="end">{Math.round(maximum * (1 - step / 3))}</text></g>
      })}
      {series.map((item, index) => {
        const points = pointsFor(item)
        const line = pathFor(points)
        const area = `${line} L${points[points.length - 1].x},${padding.top + plotHeight} L${points[0].x},${padding.top + plotHeight} Z`
        return <g key={item.key}>
          {index === 0 && <path d={area} fill={`url(#${gradientId}-${item.key})`} />}
          <path d={line} fill="none" stroke={item.color} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
          {points.map((point, pointIndex) => <g key={`${item.key}-${pointIndex}`}><circle cx={point.x} cy={point.y} r={4} fill={item.color} stroke="#fff" strokeWidth={2}><title>{`${point.label}: ${item.label} ${formatValue(point.value)}`}</title></circle>{index === 0 && <text className="chart-axis-label chart-day-label" x={point.x} y={height - 8} textAnchor="middle">{point.label}</text>}</g>)}
        </g>
      })}
    </svg>
    {series.length > 1 && <div className="chart-legend">{series.map((item) => <span key={item.key}><i style={{ background: item.color }} />{item.label}</span>)}</div>}
  </div>
}

function money(value: number) {
  return new Intl.NumberFormat('ar-EG', { style: 'currency', currency: 'SAR', maximumFractionDigits: 2 }).format(value)
}

function Metric({ label, value, detail, icon: Icon, tone }: { label: string; value: string; detail: string; icon: typeof CalendarDays; tone: string }) {
  return (
    <div className="metric-card">
      <div className={`metric-icon ${tone}`}><Icon size={22} /></div>
      <div className="metric-copy"><span>{label}</span><strong>{value}</strong><small>{detail}</small></div>
    </div>
  )
}

function AppointmentTable({ appointments, onStatus, onCancel }: {
  appointments: Appointment[]
  onStatus?: (id: string, status: string) => void
  onCancel?: (id: string) => void
}) {
  return (
    <div className="table-wrap">
      <table>
        <thead><tr><th>المريض</th><th>الطبيب</th><th>التخصص</th><th>الوقت</th><th>الحالة</th>{(onStatus || onCancel) && <th>إجراء</th>}</tr></thead>
        <tbody>
          {appointments.map((item) => (
            <tr key={item.id}>
              <td><div className="patient-cell"><div className="mini-avatar">{item.patient.charAt(0)}</div><strong>{item.patient}</strong></div></td>
              <td>{item.doctor}</td><td>{item.specialty}</td><td>{item.time}</td>
              <td><span className={`status ${item.status === 'مكتمل' ? 'complete' : item.status === 'تم الحضور' ? 'checked' : 'booked'}`}>{item.status}</span></td>
              {(onStatus || onCancel) && <td className="actions-cell">
                {onStatus && item.status === 'محجوز' && <button className="text-button" onClick={() => onStatus(item.id, 'CHECKED_IN')}>تأكيد الحضور</button>}
                {onStatus && item.status === 'تم الحضور' && <button className="text-button" onClick={() => onStatus(item.id, 'COMPLETED')}>إنهاء الزيارة</button>}
                {onCancel && ['محجوز', 'تم الحضور'].includes(item.status) && <button className="danger-button" onClick={() => onCancel(item.id)}>إلغاء</button>}
              </td>}
            </tr>
          ))}
          {appointments.length === 0 && <tr><td className="empty-row" colSpan={onStatus || onCancel ? 6 : 5}>لا توجد مواعيد في هذه الفترة</td></tr>}
        </tbody>
      </table>
    </div>
  )
}

function Appointments({ auth, appointments, setAppointments }: { auth: AuthUser; appointments: Appointment[]; setAppointments: Dispatch<SetStateAction<Appointment[]>> }) {
  const [formOpen, setFormOpen] = useState(false)
  const [doctors, setDoctors] = useState<Array<{ id: string; user: { fullName: string }; specialty: { name: string } }>>([])
  const [patients, setPatients] = useState<Array<{ id: string; user: { fullName: string } }>>([])

  useEffect(() => {
    Promise.all([
      apiRequest<Array<{ id: string; user: { fullName: string }; specialty: { name: string } }>>('/api/doctors'),
      auth.role === 'PATIENT'
        ? Promise.resolve([])
        : apiRequest<Array<{ id: string; user: { fullName: string } }>>('/api/patients')
    ]).then(([doctorList, patientList]) => {
      setDoctors(doctorList)
      setPatients(patientList)
    }).catch(() => undefined)
  }, [auth.role])

  const addAppointment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const body = Object.fromEntries(data.entries())
    const payload = {
      patientId: body.patientId || undefined,
      doctorId: body.doctorId,
      scheduledAt: new Date(`${body.date}T${body.time}:00`).toISOString(),
      reason: body.reason
    }
    try {
      const created = await apiRequest<Record<string, unknown>>('/api/appointments', { method: 'POST', body: JSON.stringify(payload) })
      const createdPatient = created.patient as Record<string, unknown> | undefined
      const createdDoctor = created.doctor as Record<string, unknown> | undefined
      const createdPatientUser = createdPatient?.user as Record<string, unknown> | undefined
      const createdDoctorUser = createdDoctor?.user as Record<string, unknown> | undefined
      const createdSpecialty = createdDoctor?.specialty as Record<string, unknown> | undefined
      const appointment: Appointment = {
        id: String(created.id),
        patient: String(createdPatientUser?.fullName || 'مريض'),
        doctor: String(createdDoctorUser?.fullName || 'طبيب'),
        specialty: String(createdSpecialty?.name || ''),
        date: String(created.scheduledAt || '').slice(0, 10),
        time: String(created.scheduledAt || '').slice(11, 16),
        status: toArabicStatus(String(created.status))
      }
      setAppointments((current) => [...current, appointment])
      setFormOpen(false)
    } catch (reason) {
      alert(reason instanceof Error ? reason.message : 'تعذر حجز الموعد')
    }
  }

  const changeStatus = async (id: string, status: string) => {
    try {
      await apiRequest(`/api/appointments/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) })
      setAppointments((current) => current.map((item) => item.id === id ? { ...item, status: toArabicStatus(status) } : item))
    } catch (reason) {
      alert(reason instanceof Error ? reason.message : 'تعذر تحديث الموعد')
    }
  }

  const cancelAppointment = async (id: string) => {
    try {
      await apiRequest(`/api/appointments/${id}/cancel`, { method: 'PATCH' })
      setAppointments((current) => current.map((item) => item.id === id ? { ...item, status: 'ملغي' } : item))
    } catch (reason) {
      alert(reason instanceof Error ? reason.message : 'تعذر إلغاء الموعد')
    }
  }

  return (
    <>
      <div className="page-heading"><div><span className="eyebrow">إدارة الزيارات</span><h1>المواعيد</h1></div>{auth.role !== 'DOCTOR' && <button className="primary-button" onClick={() => setFormOpen(true)}><CalendarDays size={18} />حجز موعد جديد</button>}</div>
      <div className="card appointments-card"><div className="card-header"><div><h2>قائمة المواعيد</h2><p>{appointments.length} موعد مسجل</p></div></div><AppointmentTable appointments={appointments} onStatus={auth.role === 'MANAGER' || auth.role === 'RECEPTIONIST' || auth.role === 'DOCTOR' ? changeStatus : undefined} onCancel={auth.role === 'MANAGER' || auth.role === 'RECEPTIONIST' || auth.role === 'PATIENT' ? cancelAppointment : undefined} /></div>
      {formOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={() => setFormOpen(false)}>
          <form className="modal" onSubmit={addAppointment} onMouseDown={(event) => event.stopPropagation()}>
            <div className="modal-header"><div><span className="eyebrow">موعد جديد</span><h2>حجز موعد</h2></div><button type="button" onClick={() => setFormOpen(false)}><X size={20} /></button></div>
            {patients.length > 0 && <label>المريض<select name="patientId"><option value="">اختر المريض</option>{patients.map((patient) => <option key={patient.id} value={patient.id}>{patient.user.fullName}</option>)}</select></label>}
            <label>الطبيب<select name="doctorId" required><option value="">اختر الطبيب</option>{doctors.map((doctor) => <option key={doctor.id} value={doctor.id}>{doctor.user.fullName} — {doctor.specialty.name}</option>)}</select></label>
            <div className="form-row"><label>التاريخ<input name="date" type="date" required min={new Date().toISOString().slice(0, 10)} defaultValue={new Date().toISOString().slice(0, 10)} /></label><label>الوقت<input name="time" type="time" required defaultValue="12:00" /></label></div>
            <button className="primary-button modal-submit" type="submit">تأكيد الحجز</button>
          </form>
        </div>
      )}
    </>
  )
}

const pageTitles: Partial<Record<View, string>> = {
  patients: 'المرضى',
  doctors: 'الأطباء',
  specialties: 'التخصصات',
  visits: 'الزيارات والوصفات',
  invoices: 'الفواتير والمدفوعات',
  reports: 'التقارير المالية والتشغيلية',
  users: 'المستخدمون والصلاحيات'
}

function ManagementPage({ auth, view }: { auth: AuthUser; view: View }) {
  if (view === 'patients') return <PatientsPage auth={auth} />
  if (view === 'doctors') return <DoctorsPage auth={auth} />
  if (view === 'specialties') return <SpecialtiesPage auth={auth} />
  if (view === 'visits') return <VisitsPage auth={auth} />
  if (view === 'invoices') return <InvoicesPage auth={auth} />
  if (view === 'reports') return <ReportsPage />
  if (view === 'users') return <UsersPage />
  return null
}

function PageTitle({ view, subtitle, action }: { view: View; subtitle?: string; action?: React.ReactNode }) {
  return (
    <div className="page-heading">
      <div><span className="eyebrow">{subtitle || 'إدارة النظام'}</span><h1>{pageTitles[view]}</h1></div>
      {action}
    </div>
  )
}

type PatientRow = {
  id: string
  nationalId: string
  gender?: string
  dateOfBirth?: string
  address?: string
  allergies?: string
  chronicConditions?: string
  medicalHistory?: string
  isActive: boolean
  user: { fullName: string; email: string; phone?: string }
  appointments?: Array<{ id: string; scheduledAt?: string; status?: string; doctor?: { user: { fullName: string } } }>
  visits?: Array<{ id: string; diagnosis?: string; visitedAt?: string }>
}

function PatientsPage({ auth }: { auth: AuthUser }) {
  const [patients, setPatients] = useState<PatientRow[]>([])
  const [query, setQuery] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<PatientRow | null>(null)
  const [details, setDetails] = useState<PatientRow | null>(null)
  const [error, setError] = useState('')

  const load = () => {
    if (auth.role === 'PATIENT') {
      return apiRequest<Record<string, unknown>>('/api/auth/me').then((profile) => {
        const patient = profile.patient as Omit<PatientRow, 'user'> & { id: string } | null
        setPatients(patient ? [{
          ...patient,
          user: {
            fullName: String(profile.fullName),
            email: String(profile.email),
            phone: typeof profile.phone === 'string' ? profile.phone : undefined
          }
        }] : [])
      }).catch((reason: Error) => setError(reason.message))
    }
    return apiRequest<PatientRow[]>(`/api/patients?search=${encodeURIComponent(query)}`).then(setPatients).catch((reason: Error) => setError(reason.message))
  }
  useEffect(() => { void load() }, [query, auth.role])

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = Object.fromEntries(new FormData(event.currentTarget).entries())
    const payload = {
      ...form,
      gender: form.gender || undefined,
      dateOfBirth: form.dateOfBirth || undefined,
      password: form.password || undefined
    }
    try {
      if (editing) await apiRequest(`/api/patients/${editing.id}`, { method: 'PATCH', body: JSON.stringify(payload) })
      else await apiRequest('/api/patients', { method: 'POST', body: JSON.stringify(payload) })
      setFormOpen(false)
      setEditing(null)
      setError('')
      await load()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'تعذر حفظ ملف المريض')
    }
  }

  return (
    <>
      <PageTitle view="patients" subtitle={auth.role === 'PATIENT' ? 'ملفي الطبي وبياناتي الشخصية' : auth.role === 'DOCTOR' ? 'مرضاي والملفات المسجلة من قبلي' : 'ملفات المرضى والسجل الطبي'} action={auth.role === 'MANAGER' || auth.role === 'RECEPTIONIST' || auth.role === 'DOCTOR' ? <button className="primary-button" onClick={() => { setEditing(null); setFormOpen(true) }}><Users size={18} />إضافة مريض</button> : undefined} />
      {error && <div className="page-error">{error}</div>}
      <div className="card management-card">
        <div className="card-toolbar"><div><h2>قائمة المرضى</h2><span>{patients.length} ملف</span></div><div className="table-search"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="الاسم أو الهاتف أو رقم الهوية" /></div></div>
        <div className="table-wrap"><table><thead><tr><th>المريض</th><th>الهاتف</th><th>رقم الهوية</th><th>المواعيد</th><th>الحالة</th><th>إجراءات</th></tr></thead><tbody>
          {patients.map((patient) => <tr key={patient.id}>
            <td><div className="patient-cell"><div className="mini-avatar">{patient.user.fullName.charAt(0)}</div><strong>{patient.user.fullName}</strong></div></td>
            <td>{patient.user.phone || '—'}</td><td>{patient.nationalId}</td><td>{patient.appointments?.length || 0}</td>
            <td><span className={`status ${patient.isActive ? 'complete' : 'booked'}`}>{patient.isActive ? 'نشط' : 'معطل'}</span></td>
            <td className="actions-cell"><button className="text-button" onClick={async () => {
              try { setDetails(await apiRequest<PatientRow>(`/api/patients/${patient.id}`)) } catch (reason) { setError(reason instanceof Error ? reason.message : 'تعذر تحميل الملف') }
            }}>الملف</button>{auth.role === 'MANAGER' || auth.role === 'RECEPTIONIST' ? <><button className="text-button" onClick={() => { setEditing(patient); setFormOpen(true) }}>تعديل</button>{auth.role === 'MANAGER' && <button className={patient.isActive ? 'danger-button' : 'text-button'} onClick={async () => {
              try { await apiRequest(`/api/patients/${patient.id}`, { method: patient.isActive ? 'DELETE' : 'PATCH', ...(patient.isActive ? {} : { body: JSON.stringify({ isActive: true }) }) }); await load() }
              catch (reason) { setError(reason instanceof Error ? reason.message : 'تعذر تغيير حالة الملف') }
            }}>{patient.isActive ? 'تعطيل' : 'تفعيل'}</button>}</> : null}</td>
          </tr>)}
          {patients.length === 0 && <tr><td className="empty-row" colSpan={6}>لا توجد ملفات مطابقة للبحث</td></tr>}
        </tbody></table></div>
      </div>
      {formOpen && <Modal title={editing ? 'تعديل ملف المريض' : 'إضافة مريض جديد'} onClose={() => setFormOpen(false)} onSubmit={save}>
        <label>الاسم الكامل<input name="fullName" required defaultValue={editing?.user.fullName} /></label>
        <div className="form-row"><label>البريد الإلكتروني<input name="email" type="email" required defaultValue={editing?.user.email} disabled={Boolean(editing)} /></label><label>رقم الهاتف<input name="phone" defaultValue={editing?.user.phone} /></label></div>
        {!editing && <div className="form-row"><label>رقم الهوية<input name="nationalId" required minLength={5} /></label><label>كلمة مرور أولية<input name="password" type="password" minLength={8} placeholder="Change@Me123 تلقائيًا" /></label></div>}
        <div className="form-row"><label>النوع<select name="gender" defaultValue={editing?.gender || ''}><option value="">غير محدد</option><option value="MALE">ذكر</option><option value="FEMALE">أنثى</option><option value="OTHER">آخر</option></select></label><label>تاريخ الميلاد<input name="dateOfBirth" type="date" defaultValue={editing?.dateOfBirth?.slice(0, 10)} /></label></div>
        <label>العنوان<input name="address" defaultValue={editing?.address} /></label>
        <label>التاريخ الطبي<textarea name="medicalHistory" defaultValue={editing?.medicalHistory} /></label>
        <div className="form-row"><label>الحساسية<input name="allergies" defaultValue={editing?.allergies} /></label><label>الأمراض المزمنة<input name="chronicConditions" defaultValue={editing?.chronicConditions} /></label></div>
      </Modal>}
      {details && <Modal title={`ملف ${details.user.fullName}`} onClose={() => setDetails(null)}><div className="detail-grid">
        <span>البريد</span><strong>{details.user.email}</strong><span>الهاتف</span><strong>{details.user.phone || '—'}</strong>
        <span>رقم الهوية</span><strong>{details.nationalId}</strong><span>الحساسية</span><strong>{details.allergies || 'لا يوجد'}</strong>
        <span>الأمراض المزمنة</span><strong>{details.chronicConditions || 'لا يوجد'}</strong><span>التاريخ الطبي</span><strong>{details.medicalHistory || '—'}</strong>
        <span>الزيارات</span><strong>{details.visits?.length || 0}</strong><span>المواعيد</span><strong>{details.appointments?.length || 0}</strong>
      </div>
      <h3 className="history-heading">سجل المواعيد</h3>
      <div className="history-list">{details.appointments?.map((appointment) => <div key={appointment.id}><strong>{appointment.doctor?.user.fullName || 'موعد'}</strong><span>{appointment.scheduledAt ? new Date(appointment.scheduledAt).toLocaleString('ar-EG') : ''} — {toArabicStatus(appointment.status || '')}</span></div>)}</div>
      <h3 className="history-heading">سجل الزيارات</h3>
      <div className="history-list">{details.visits?.map((visit) => <div key={visit.id}><strong>{visit.diagnosis || 'زيارة طبية'}</strong><span>{visit.visitedAt ? new Date(visit.visitedAt).toLocaleDateString('ar-EG') : ''}</span></div>)}</div>
      </Modal>}
    </>
  )
}

type DoctorRow = {
  id: string
  licenseNumber: string
  consultationFee: number | string
  isActive: boolean
  bio?: string
  user: { fullName: string; email: string; phone?: string }
  specialty: { id: string; name: string }
  schedules: Array<{ id: string; dayOfWeek: number; startTime: string; endTime: string; slotLength: number }>
  dayOffs: Array<{ id: string; date: string; reason?: string }>
}
type SpecialtyRow = { id: string; name: string; description?: string }

function DoctorsPage({ auth }: { auth: AuthUser }) {
  const [doctors, setDoctors] = useState<DoctorRow[]>([])
  const [specialties, setSpecialties] = useState<SpecialtyRow[]>([])
  const [query, setQuery] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<DoctorRow | null>(null)
  const [scheduleDoctor, setScheduleDoctor] = useState<DoctorRow | null>(null)
  const [dayOffDoctor, setDayOffDoctor] = useState<DoctorRow | null>(null)
  const [error, setError] = useState('')
  const load = () => Promise.all([
    apiRequest<DoctorRow[]>('/api/doctors').then(setDoctors),
    apiRequest<SpecialtyRow[]>('/api/specialties').then(setSpecialties)
  ]).catch((reason: Error) => setError(reason.message))
  useEffect(() => { void load() }, [])

  const saveDoctor = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = Object.fromEntries(new FormData(event.currentTarget).entries())
    const payload = { ...form, consultationFee: Number(form.consultationFee), password: form.password || undefined }
    try {
      if (editing) await apiRequest(`/api/doctors/${editing.id}`, { method: 'PATCH', body: JSON.stringify(payload) })
      else await apiRequest('/api/doctors', { method: 'POST', body: JSON.stringify(payload) })
      setFormOpen(false)
      setEditing(null)
      await load()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'تعذر حفظ بيانات الطبيب')
    }
  }

  const addSchedule = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!scheduleDoctor) return
    const values = Object.fromEntries(new FormData(event.currentTarget).entries())
    try {
      await apiRequest(`/api/doctors/${scheduleDoctor.id}/schedules`, { method: 'POST', body: JSON.stringify({ ...values, dayOfWeek: Number(values.dayOfWeek), slotLength: Number(values.slotLength) }) })
      setScheduleDoctor(null)
      await load()
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'تعذر إضافة الموعد الأسبوعي') }
  }

  const addDayOff = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!dayOffDoctor) return
    const values = Object.fromEntries(new FormData(event.currentTarget).entries())
    try {
      await apiRequest(`/api/doctors/${dayOffDoctor.id}/day-offs`, { method: 'POST', body: JSON.stringify(values) })
      setDayOffDoctor(null)
      await load()
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'تعذر إضافة الإجازة') }
  }

  const days = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
  const visibleDoctors = doctors.filter((doctor) => `${doctor.user.fullName} ${doctor.specialty.name}`.includes(query))
  return <>
    <PageTitle view="doctors" subtitle="الأطباء والتخصصات وأسعار الكشف" action={<div className="button-group"><div className="table-search"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="ابحث عن طبيب أو تخصص" /></div>{auth.role === 'MANAGER' && <button className="primary-button" onClick={() => { setEditing(null); setFormOpen(true) }}><Stethoscope size={18} />إضافة طبيب</button>}</div>} />
    {error && <div className="page-error">{error}</div>}
    <div className="doctor-grid">{visibleDoctors.map((doctor) => <article className="card doctor-card" key={doctor.id}>
      <div className="doctor-card-head"><div className="doctor-avatar"><Stethoscope size={22} /></div><span className={`status ${doctor.isActive ? 'complete' : 'booked'}`}>{doctor.isActive ? 'نشط' : 'معطل'}</span></div>
      <h2>{doctor.user.fullName}</h2><p>{doctor.specialty.name}</p>
      <div className="doctor-data"><span>رقم الترخيص</span><strong>{doctor.licenseNumber}</strong><span>سعر الكشف</span><strong>{money(Number(doctor.consultationFee))}</strong><span>البريد</span><strong>{doctor.user.email}</strong></div>
      <div className="doctor-schedules"><strong>جدول العمل</strong>{doctor.schedules.length ? doctor.schedules.map((schedule) => <span key={schedule.id}>{days[schedule.dayOfWeek]} {schedule.startTime}–{schedule.endTime}</span>) : <span>لم يحدد بعد</span>}{doctor.dayOffs.map((dayOff) => <span key={dayOff.id}>إجازة: {new Date(dayOff.date).toLocaleDateString('ar-EG')} {dayOff.reason ? `— ${dayOff.reason}` : ''}</span>)}</div>
      {auth.role === 'MANAGER' && <div className="doctor-actions"><button className="text-button" onClick={() => { setEditing(doctor); setFormOpen(true) }}>تعديل البيانات والسعر</button><button className="text-button" onClick={() => setScheduleDoctor(doctor)}>إضافة دوام</button><button className="text-button" onClick={() => setDayOffDoctor(doctor)}>إضافة إجازة</button></div>}
    </article>)}
    {visibleDoctors.length === 0 && <div className="card management-empty">{query ? 'لا توجد نتائج مطابقة' : 'لا يوجد أطباء مسجلون'}</div>}</div>
    {formOpen && <Modal title={editing ? 'تعديل بيانات الطبيب' : 'إضافة طبيب'} onClose={() => setFormOpen(false)} onSubmit={saveDoctor}>
      <label>الاسم الكامل<input name="fullName" required defaultValue={editing?.user.fullName} /></label>
      <div className="form-row"><label>البريد الإلكتروني<input name="email" type="email" required defaultValue={editing?.user.email} disabled={Boolean(editing)} /></label><label>الهاتف<input name="phone" defaultValue={editing?.user.phone} /></label></div>
      {!editing && <label>كلمة المرور الأولية<input name="password" type="password" minLength={8} placeholder="Change@Me123 تلقائيًا" /></label>}
      <div className="form-row"><label>التخصص<select name="specialtyId" required defaultValue={editing?.specialty.id || ''}><option value="">اختر التخصص</option>{specialties.map((specialty) => <option value={specialty.id} key={specialty.id}>{specialty.name}</option>)}</select></label><label>رقم الترخيص<input name="licenseNumber" required defaultValue={editing?.licenseNumber} /></label></div>
      <label>سعر الكشف<input name="consultationFee" type="number" min="0" step="0.01" required defaultValue={Number(editing?.consultationFee || 300)} /></label>
      <label>نبذة<input name="bio" defaultValue={editing?.bio} /></label>
    </Modal>}
    {scheduleDoctor && <Modal title={`إضافة دوام: ${scheduleDoctor.user.fullName}`} onClose={() => setScheduleDoctor(null)} onSubmit={addSchedule}>
      <label>اليوم<select name="dayOfWeek" required>{days.map((day, index) => <option value={index} key={day}>{day}</option>)}</select></label>
      <div className="form-row"><label>من<input name="startTime" type="time" required defaultValue="09:00" /></label><label>إلى<input name="endTime" type="time" required defaultValue="17:00" /></label></div>
      <label>مدة الكشف بالدقائق<input name="slotLength" type="number" min="10" defaultValue="30" /></label>
    </Modal>}
    {dayOffDoctor && <Modal title={`إضافة إجازة: ${dayOffDoctor.user.fullName}`} onClose={() => setDayOffDoctor(null)} onSubmit={addDayOff}>
      <label>التاريخ<input name="date" type="date" required min={new Date().toISOString().slice(0, 10)} /></label><label>السبب<input name="reason" /></label>
    </Modal>}
  </>
}

function SpecialtiesPage({ auth }: { auth: AuthUser }) {
  const [items, setItems] = useState<SpecialtyRow[]>([])
  const [editing, setEditing] = useState<SpecialtyRow | null>(null)
  const [error, setError] = useState('')
  const load = () => apiRequest<SpecialtyRow[]>('/api/specialties').then(setItems).catch((reason: Error) => setError(reason.message))
  useEffect(() => { void load() }, [])
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const body = JSON.stringify(Object.fromEntries(new FormData(event.currentTarget).entries()))
    try {
      await apiRequest(editing?.id ? `/api/specialties/${editing.id}` : '/api/specialties', { method: editing?.id ? 'PATCH' : 'POST', body })
      setEditing(null)
      await load()
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'تعذر حفظ التخصص') }
  }
  return <>
    <PageTitle view="specialties" subtitle="إدارة التخصصات الطبية" action={auth.role === 'MANAGER' ? <button className="primary-button" onClick={() => setEditing({ id: '', name: '' })}><Building2 size={18} />إضافة تخصص</button> : undefined} />
    {error && <div className="page-error">{error}</div>}
    <div className="specialty-grid">{items.map((item) => <article className="card specialty-card" key={item.id}><div className="metric-icon purple"><Building2 size={22} /></div><h2>{item.name}</h2><p>{item.description || 'لا يوجد وصف'}</p>{auth.role === 'MANAGER' && <button className="text-button" onClick={() => setEditing(item)}>تعديل التخصص</button>}</article>)}</div>
    {items.length === 0 && <div className="card management-empty">لا توجد تخصصات مسجلة</div>}
    {editing && <Modal title={editing.id ? 'تعديل تخصص' : 'إضافة تخصص'} onClose={() => setEditing(null)} onSubmit={save}><label>اسم التخصص<input name="name" required defaultValue={editing.name} /></label><label>الوصف<input name="description" defaultValue={editing.description} /></label></Modal>}
  </>
}

type VisitRow = {
  id: string
  diagnosis: string
  notes?: string
  visitedAt: string
  patient: { id: string; user: { fullName: string } }
  doctor: { user: { fullName: string } }
  prescriptions: Array<{ id: string; notes?: string; items: Array<{ drug: { name: string }; dosage: string; frequency: string; duration: string }> }>
}

function VisitsPage({ auth }: { auth: AuthUser }) {
  const [visits, setVisits] = useState<VisitRow[]>([])
  const [patients, setPatients] = useState<PatientRow[]>([])
  const [doctors, setDoctors] = useState<DoctorRow[]>([])
  const [drugs, setDrugs] = useState<Array<{ id: string; name: string }>>([])
  const [formOpen, setFormOpen] = useState(false)
  const [drugOpen, setDrugOpen] = useState(false)
  const [prescriptionVisit, setPrescriptionVisit] = useState<VisitRow | null>(null)
  const [error, setError] = useState('')
  const load = () => apiRequest<VisitRow[]>('/api/visits').then(setVisits).catch((reason: Error) => setError(reason.message))
  useEffect(() => {
    void load()
    if (auth.role !== 'PATIENT') apiRequest<PatientRow[]>('/api/patients').then(setPatients).catch((reason: Error) => setError(reason.message))
    if (auth.role === 'MANAGER') apiRequest<DoctorRow[]>('/api/doctors').then(setDoctors).catch((reason: Error) => setError(reason.message))
    apiRequest<Array<{ id: string; name: string }>>('/api/drugs').then(setDrugs).catch((reason: Error) => setError(reason.message))
  }, [auth.role])

  const saveVisit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = Object.fromEntries(new FormData(event.currentTarget).entries())
    try {
      await apiRequest('/api/visits', { method: 'POST', body: JSON.stringify({ ...form, doctorId: form.doctorId || undefined, appointmentId: form.appointmentId || undefined }) })
      setFormOpen(false)
      await load()
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'تعذر حفظ الزيارة') }
  }
  const savePrescription = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!prescriptionVisit) return
    const form = Object.fromEntries(new FormData(event.currentTarget).entries())
    try {
      await apiRequest('/api/prescriptions', { method: 'POST', body: JSON.stringify({
        visitId: prescriptionVisit.id,
        notes: form.notes,
        items: [{ drugId: form.drugId, dosage: form.dosage, frequency: form.frequency, duration: form.duration, instructions: form.instructions }]
      }) })
      setPrescriptionVisit(null)
      await load()
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'تعذر حفظ الوصفة') }
  }
  const saveDrug = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = Object.fromEntries(new FormData(event.currentTarget).entries())
    try {
      await apiRequest('/api/drugs', { method: 'POST', body: JSON.stringify(form) })
      setDrugOpen(false)
      setDrugs(await apiRequest<Array<{ id: string; name: string }>>('/api/drugs'))
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'تعذر إضافة الدواء') }
  }
  return <>
    <PageTitle view="visits" subtitle="السجل الطبي والتشخيصات والوصفات" action={<div className="button-group">{auth.role === 'MANAGER' && <button className="secondary-button" onClick={() => setDrugOpen(true)}>إضافة دواء</button>}{auth.role !== 'PATIENT' && <button className="primary-button" onClick={() => setFormOpen(true)}><ClipboardList size={18} />تسجيل زيارة</button>}</div>} />
    {error && <div className="page-error">{error}</div>}
    <div className="card management-card"><div className="table-wrap"><table><thead><tr><th>المريض</th><th>الطبيب</th><th>التشخيص</th><th>التاريخ</th><th>الوصفات</th><th></th></tr></thead><tbody>
      {visits.map((visit) => <tr key={visit.id}><td>{visit.patient.user.fullName}</td><td>{visit.doctor.user.fullName}</td><td>{visit.diagnosis}</td><td>{new Date(visit.visitedAt).toLocaleDateString('ar-EG')}</td><td>{visit.prescriptions.flatMap((p) => p.items.map((item) => item.drug.name)).join('، ') || '—'}</td><td>{auth.role === 'DOCTOR' || auth.role === 'MANAGER' ? <button className="text-button" onClick={() => setPrescriptionVisit(visit)}>إضافة وصفة</button> : null}</td></tr>)}
      {visits.length === 0 && <tr><td className="empty-row" colSpan={6}>لا توجد زيارات مسجلة</td></tr>}
    </tbody></table></div></div>
    {formOpen && <Modal title="تسجيل زيارة طبية" onClose={() => setFormOpen(false)} onSubmit={saveVisit}>
      <label>المريض<select name="patientId" required><option value="">اختر المريض</option>{patients.map((patient) => <option value={patient.id} key={patient.id}>{patient.user.fullName}</option>)}</select></label>
      {auth.role === 'MANAGER' && <label>الطبيب<select name="doctorId" required><option value="">اختر الطبيب</option>{doctors.map((doctor) => <option value={doctor.id} key={doctor.id}>{doctor.user.fullName}</option>)}</select></label>}
      <label>التشخيص<input name="diagnosis" required /></label><label>ملاحظات الطبيب<textarea name="notes" /></label>
    </Modal>}
    {prescriptionVisit && <Modal title={`وصفة للمريض ${prescriptionVisit.patient.user.fullName}`} onClose={() => setPrescriptionVisit(null)} onSubmit={savePrescription}>
      {drugs.length === 0 && <div className="page-error">قائمة الأدوية فارغة. أضف الأدوية أولًا من إدارة الأدوية.</div>}
      <label>الدواء<select name="drugId" required><option value="">اختر الدواء</option>{drugs.map((drug) => <option key={drug.id} value={drug.id}>{drug.name}</option>)}</select></label>
      <div className="form-row"><label>الجرعة<input name="dosage" required placeholder="قرص واحد" /></label><label>التكرار<input name="frequency" required placeholder="مرتين يوميًا" /></label></div>
      <label>المدة<input name="duration" required placeholder="5 أيام" /></label><label>تعليمات<input name="instructions" /></label><label>ملاحظات الوصفة<input name="notes" /></label>
    </Modal>}
    {drugOpen && <Modal title="إضافة دواء لقائمة الوصفات" onClose={() => setDrugOpen(false)} onSubmit={saveDrug}><label>اسم الدواء<input name="name" required /></label><label>الوحدة<input name="unit" defaultValue="أقراص" /></label><label>الوصف<input name="description" /></label></Modal>}
  </>
}

type InvoiceRow = {
  id: string
  invoiceNumber: string
  total: number | string
  discountAmount: number | string
  status: string
  createdAt: string
  patient: { user: { fullName: string } }
  items: Array<{ quantity: number; lineTotal: number | string; service: { name: string } }>
  payments: Array<{ id: string; amount: number | string; method: string }>
}
type ServiceRow = { id: string; name: string; price: number | string; doctor?: { user: { fullName: string } } | null }

function InvoicesPage({ auth }: { auth: AuthUser }) {
  const [invoices, setInvoices] = useState<InvoiceRow[]>([])
  const [patients, setPatients] = useState<PatientRow[]>([])
  const [services, setServices] = useState<ServiceRow[]>([])
  const [invoiceOpen, setInvoiceOpen] = useState(false)
  const [serviceOpen, setServiceOpen] = useState(false)
  const [paymentInvoice, setPaymentInvoice] = useState<InvoiceRow | null>(null)
  const [error, setError] = useState('')
  const load = () => Promise.all([
    apiRequest<InvoiceRow[]>('/api/invoices').then(setInvoices),
    apiRequest<ServiceRow[]>('/api/services').then(setServices)
  ]).catch((reason: Error) => setError(reason.message))
  useEffect(() => {
    void load()
    if (auth.role !== 'PATIENT') apiRequest<PatientRow[]>('/api/patients').then(setPatients).catch((reason: Error) => setError(reason.message))
  }, [auth.role])

  const createInvoice = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const values = Object.fromEntries(new FormData(event.currentTarget).entries())
    try {
      await apiRequest('/api/invoices', { method: 'POST', body: JSON.stringify({
        patientId: values.patientId,
        discountAmount: Number(values.discountAmount || 0),
        items: [{ serviceId: values.serviceId, quantity: Number(values.quantity || 1) }]
      }) })
      setInvoiceOpen(false)
      await load()
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'تعذر إنشاء الفاتورة') }
  }
  const createPayment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!paymentInvoice) return
    const values = Object.fromEntries(new FormData(event.currentTarget).entries())
    try {
      await apiRequest('/api/payments', { method: 'POST', body: JSON.stringify({ invoiceId: paymentInvoice.id, amount: Number(values.amount), method: values.method, reference: values.reference }) })
      setPaymentInvoice(null)
      await load()
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'تعذر تسجيل الدفعة') }
  }
  const createService = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const values = Object.fromEntries(new FormData(event.currentTarget).entries())
    try {
      await apiRequest('/api/services', { method: 'POST', body: JSON.stringify({ name: values.name, description: values.description, price: Number(values.price) }) })
      setServiceOpen(false)
      await load()
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'تعذر إضافة الخدمة') }
  }
  const canManage = auth.role === 'MANAGER' || auth.role === 'RECEPTIONIST'
  return <>
    <PageTitle view="invoices" subtitle="الفواتير، أسعار الخدمات والمدفوعات" action={canManage ? <div className="button-group"><button className="secondary-button" onClick={() => setServiceOpen(true)}>إضافة خدمة/سعر</button><button className="primary-button" onClick={() => setInvoiceOpen(true)}><ReceiptText size={18} />إنشاء فاتورة</button></div> : undefined} />
    {error && <div className="page-error">{error}</div>}
    <div className="service-strip"><strong>أسعار الخدمات الحالية</strong>{services.map((service) => <span key={service.id}>{service.name}{service.doctor?.user.fullName ? ` — ${service.doctor.user.fullName}` : ''}: <b>{money(Number(service.price))}</b></span>)}</div>
    <div className="card management-card"><div className="table-wrap"><table><thead><tr><th>رقم الفاتورة</th><th>المريض</th><th>تاريخ الإصدار</th><th>الإجمالي</th><th>المدفوع</th><th>المتبقي</th><th>الحالة</th><th></th></tr></thead><tbody>
      {invoices.map((invoice) => {
        const paid = invoice.payments.reduce((sum, payment) => sum + Number(payment.amount), 0)
        const due = Math.max(0, Number(invoice.total) - paid)
        return <tr key={invoice.id}><td>{invoice.invoiceNumber}</td><td>{invoice.patient.user.fullName}</td><td>{new Date(invoice.createdAt).toLocaleDateString('ar-EG')}</td><td>{money(Number(invoice.total))}</td><td>{money(paid)}</td><td>{money(due)}</td><td><span className={`status ${due === 0 ? 'complete' : 'booked'}`}>{due === 0 ? 'مدفوعة' : paid ? 'مدفوعة جزئيًا' : 'غير مدفوعة'}</span></td><td>{canManage && due > 0 && <button className="text-button" onClick={() => setPaymentInvoice(invoice)}>تسجيل دفعة</button>}</td></tr>
      })}
      {invoices.length === 0 && <tr><td className="empty-row" colSpan={8}>لا توجد فواتير مسجلة</td></tr>}
    </tbody></table></div></div>
    {invoiceOpen && <Modal title="إنشاء فاتورة جديدة" onClose={() => setInvoiceOpen(false)} onSubmit={createInvoice}>
      <label>المريض<select name="patientId" required><option value="">اختر المريض</option>{patients.map((patient) => <option key={patient.id} value={patient.id}>{patient.user.fullName}</option>)}</select></label>
      <label>الخدمة<select name="serviceId" required><option value="">اختر الخدمة أو سعر الكشف</option>{services.map((service) => <option key={service.id} value={service.id}>{service.name} — {money(Number(service.price))}</option>)}</select></label>
      <div className="form-row"><label>الكمية<input name="quantity" type="number" min="1" defaultValue="1" /></label>{auth.role === 'MANAGER' && <label>خصم بموافقة المدير<input name="discountAmount" type="number" min="0" step="0.01" defaultValue="0" /></label>}</div>
    </Modal>}
    {serviceOpen && <Modal title="إضافة خدمة وسعر" onClose={() => setServiceOpen(false)} onSubmit={createService}>
      <label>اسم الخدمة<input name="name" required /></label><label>السعر<input name="price" type="number" min="0" step="0.01" required /></label><label>الوصف<input name="description" /></label>
    </Modal>}
    {paymentInvoice && <Modal title={`تسجيل دفعة للفاتورة ${paymentInvoice.invoiceNumber}`} onClose={() => setPaymentInvoice(null)} onSubmit={createPayment}>
      <label>المبلغ<input name="amount" type="number" min="0.01" step="0.01" max={Number(paymentInvoice.total) - paymentInvoice.payments.reduce((sum, item) => sum + Number(item.amount), 0)} required /></label>
      <label>طريقة الدفع<select name="method"><option value="CASH">نقدًا</option><option value="CARD">بطاقة</option></select></label><label>رقم مرجعي (اختياري)<input name="reference" /></label>
    </Modal>}
  </>
}

type ReportData = {
  appointmentCount: number
  visitCount: number
  invoiceCount: number
  totalPayments: number
  outstandingAmount: number
  paymentByMethod: Array<{ method: string; amount: number }>
  appointmentsByStatus: Array<{ status: string; count: number }>
  paymentTrend: Array<{ date: string; label: string; amount: number }>
  activityTrend: Array<{ date: string; label: string; appointments: number; visits: number }>
  invoiceStatusCounts: Array<{ status: string; count: number; amount: number }>
}

function ReportsPage() {
  const today = new Date()
  const dateInputValue = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  const [from, setFrom] = useState(dateInputValue(new Date(today.getFullYear(), today.getMonth(), 1)))
  const [to, setTo] = useState(dateInputValue(today))
  const [report, setReport] = useState<ReportData | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const invoiceStatusColors: Record<string, string> = { PAID: '#20a477', PARTIAL: '#f5a623', UNPAID: '#ef7459', CANCELLED: '#90938b' }
  const invoiceStatusLabels: Record<string, string> = { PAID: 'مدفوعة', PARTIAL: 'مدفوعة جزئيًا', UNPAID: 'غير مدفوعة', CANCELLED: 'ملغاة' }
  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const start = new Date(`${from}T00:00:00`).toISOString()
      const end = new Date(`${to}T23:59:59`).toISOString()
      setReport(await apiRequest<ReportData>(`/api/reports?from=${encodeURIComponent(start)}&to=${encodeURIComponent(end)}`))
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'تعذر تحميل التقرير') }
    finally { setLoading(false) }
  }
  useEffect(() => { void load() }, [])
  const invoiceStatuses = report?.invoiceStatusCounts || []
  const invoiceStatusTotal = invoiceStatuses.reduce((total, item) => total + item.count, 0)
  let invoiceStop = 0
  const invoiceSlices = invoiceStatuses.map((item) => {
    const start = invoiceStop
    invoiceStop += invoiceStatusTotal ? item.count / invoiceStatusTotal * 100 : 0
    return `${invoiceStatusColors[item.status] || '#90938b'} ${start}% ${invoiceStop}%`
  })
  const invoiceGradient = invoiceSlices.length ? `conic-gradient(${invoiceSlices.join(', ')})` : '#e8e8e2'
  return <>
    <PageTitle view="reports" subtitle="إحصاءات مبنية على المدفوعات والفواتير الفعلية" />
    <div className="card report-filter"><label>من تاريخ<input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label><label>إلى تاريخ<input type="date" value={to} onChange={(event) => setTo(event.target.value)} /></label><button className="primary-button" onClick={() => void load()} disabled={loading}>{loading ? 'جارٍ التحديث...' : 'تحديث التقرير'}</button></div>
    {error && <div className="page-error">{error}</div>}
    {report && <>
      <section className="metric-grid report-metrics">
        <Metric label="إجمالي المقبوضات" value={money(report.totalPayments)} detail="حسب تاريخ استلام الدفعة" icon={CircleDollarSign} tone="green" />
        <Metric label="الأرصدة المستحقة" value={money(report.outstandingAmount)} detail="الفواتير غير المدفوعة والجزئية" icon={ReceiptText} tone="orange" />
        <Metric label="المواعيد" value={String(report.appointmentCount)} detail="في النطاق المحدد" icon={CalendarDays} tone="blue" />
        <Metric label="الزيارات والفواتير" value={`${report.visitCount} / ${report.invoiceCount}`} detail="زيارات / فواتير" icon={ClipboardList} tone="purple" />
      </section>
      <section className="report-visual-grid">
        <div className="card report-chart-card">
          <div className="card-header"><div><h2>اتجاه الإيرادات</h2><p>المبالغ المحصلة حسب تاريخ الدفع</p></div><span className="trend-period">{money(report.totalPayments)}</span></div>
          <TrendChart data={report.paymentTrend} series={[{ key: 'amount', label: 'المقبوضات', color: '#f5a623' }]} gradientId="report-payments" formatValue={money} />
        </div>
        <div className="card invoice-status-card">
          <div className="card-header"><div><h2>حالة الفواتير</h2><p>توزيع الفواتير في الفترة</p></div></div>
          <div className="invoice-breakdown">
            <div className="invoice-donut" style={{ background: invoiceGradient }}><div><strong>{invoiceStatusTotal}</strong><span>فاتورة</span></div></div>
            <div className="invoice-status-list">
              {invoiceStatuses.map((item) => <div key={item.status}><span><i style={{ background: invoiceStatusColors[item.status] || '#90938b' }} />{invoiceStatusLabels[item.status] || item.status}</span><strong>{item.count}</strong></div>)}
              {!invoiceStatuses.length && <span className="no-chart-data">لا توجد فواتير في الفترة</span>}
            </div>
          </div>
        </div>
      </section>
      <section className="report-visual-grid report-lower-grid">
        <div className="card report-activity-card">
          <div className="card-header"><div><h2>الحركة التشغيلية</h2><p>مقارنة المواعيد بالزيارات المسجلة</p></div><span className="trend-period">حسب الفترة</span></div>
          <TrendChart data={report.activityTrend} series={[{ key: 'appointments', label: 'المواعيد', color: '#7c72df' }, { key: 'visits', label: 'الزيارات', color: '#20a477' }]} gradientId="report-activity" />
        </div>
        <div className="card report-summary-card">
          <div className="card-header"><div><h2>ملخص التحصيل</h2><p>طرق الدفع وحالات المواعيد</p></div></div>
          <div className="report-summary-content">
            <div className="summary-section-title"><CircleDollarSign size={17} /> الإيرادات حسب طريقة الدفع</div>
            {report.paymentByMethod.map((item) => {
              const share = report.totalPayments ? item.amount / report.totalPayments * 100 : 0
              return <div className="payment-method-row" key={item.method}>
                <div><span>{item.method === 'CASH' ? 'نقدًا' : 'بطاقة'}</span><strong>{money(item.amount)}</strong></div>
                <div className="payment-share"><i className={item.method === 'CASH' ? 'cash-share' : 'card-share'} style={{ width: `${share}%` }} /></div>
              </div>
            })}
            {!report.paymentByMethod.length && <div className="no-chart-data">لا توجد مدفوعات في الفترة</div>}
            <div className="summary-section-title appointment-status-title"><CalendarDays size={17} /> حالات المواعيد</div>
            <div className="appointment-status-chips">{report.appointmentsByStatus.map((item) => <span key={item.status}>{toArabicStatus(item.status)} <strong>{item.count}</strong></span>)}</div>
            {!report.appointmentsByStatus.length && <div className="no-chart-data">لا توجد مواعيد في الفترة</div>}
          </div>
        </div>
      </section>
    </>}
  </>
}

function UsersPage() {
  const [users, setUsers] = useState<Array<{ id: string; fullName: string; email: string; role: AuthUser['role']; isActive: boolean; phone?: string }>>([])
  const [formOpen, setFormOpen] = useState(false)
  const [error, setError] = useState('')
  const load = () => apiRequest<Array<{ id: string; fullName: string; email: string; role: AuthUser['role']; isActive: boolean; phone?: string }>>('/api/users').then(setUsers).catch((reason: Error) => setError(reason.message))
  useEffect(() => { void load() }, [])
  const toggle = async (user: typeof users[number]) => {
    try { await apiRequest(`/api/users/${user.id}`, { method: 'PATCH', body: JSON.stringify({ isActive: !user.isActive }) }); await load() }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'تعذر تحديث الحساب') }
  }
  const createUser = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = Object.fromEntries(new FormData(event.currentTarget).entries())
    try {
      await apiRequest('/api/users', { method: 'POST', body: JSON.stringify(form) })
      setFormOpen(false)
      await load()
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'تعذر إنشاء الحساب') }
  }
  return <>
    <PageTitle view="users" subtitle="الحسابات والأدوار وحالة الوصول" action={<button className="primary-button" onClick={() => setFormOpen(true)}><UserRound size={18} />إضافة مدير أو استقبال</button>} />
    {error && <div className="page-error">{error}</div>}
    <div className="card management-card"><div className="table-wrap"><table><thead><tr><th>الاسم</th><th>البريد الإلكتروني</th><th>الدور</th><th>الهاتف</th><th>الحالة</th><th></th></tr></thead><tbody>
      {users.map((user) => <tr key={user.id}><td>{user.fullName}</td><td>{user.email}</td><td>{roleLabels[user.role]}</td><td>{user.phone || '—'}</td><td><span className={`status ${user.isActive ? 'complete' : 'booked'}`}>{user.isActive ? 'فعال' : 'معطل'}</span></td><td><button className={user.isActive ? 'danger-button' : 'text-button'} onClick={() => void toggle(user)}>{user.isActive ? 'تعطيل' : 'تفعيل'}</button></td></tr>)}
      {users.length === 0 && <tr><td className="empty-row" colSpan={6}>لا توجد حسابات</td></tr>}
    </tbody></table></div></div>
    {formOpen && <Modal title="إنشاء حساب موظف" onClose={() => setFormOpen(false)} onSubmit={createUser}>
      <label>الاسم الكامل<input name="fullName" minLength={3} required /></label>
      <div className="form-row"><label>البريد الإلكتروني<input name="email" type="email" required /></label><label>رقم الهاتف<input name="phone" /></label></div>
      <label>كلمة المرور<input name="password" type="password" minLength={8} required /></label>
      <label>الدور<select name="role"><option value="RECEPTIONIST">موظف استقبال</option><option value="MANAGER">مدير نظام</option></select></label>
    </Modal>}
  </>
}

function Modal({ title, children, onClose, onSubmit }: { title: string; children: ReactNode; onClose: () => void; onSubmit?: (event: FormEvent<HTMLFormElement>) => void }) {
  return <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
    <form className="modal" onSubmit={onSubmit || ((event) => event.preventDefault())} onMouseDown={(event) => event.stopPropagation()}>
      <div className="modal-header"><div><span className="eyebrow">نظام شفاء</span><h2>{title}</h2></div><button type="button" onClick={onClose}><X size={20} /></button></div>
      <div className="modal-fields">{children}</div>
      {onSubmit && <button className="primary-button modal-submit" type="submit">حفظ البيانات</button>}
    </form>
  </div>
}

function LoginPage({ onAuthenticated }: { onAuthenticated: (user: AuthUser, token: string) => void }) {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setLoading(true)
    setError('')
    const form = new FormData(event.currentTarget)
    const body = Object.fromEntries(form.entries())
    const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register'
    const payload = mode === 'login'
      ? { identifier: body.identifier, password: body.password, remember: form.get('remember') === 'on' }
      : body
    try {
      const response = await fetch(`${API_BASE}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload)
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.message || 'تعذر تنفيذ العملية')
      onAuthenticated(result.user, result.accessToken)
    } catch (reason) {
      if (reason instanceof TypeError) {
        setError('تعذر الاتصال بالخادم. تأكد من تشغيل الخادم على المنفذ 4000.')
      } else {
        setError(reason instanceof Error ? reason.message : 'تعذر الاتصال بالخادم')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="auth-page" dir="rtl">
      <section className="auth-brand">
        <div className="brand-mark auth-mark"><Activity size={32} /></div>
        <div><strong>شفاء</strong><span>نظام إدارة المجمع الطبي</span></div>
      </section>
      <section className="auth-card">
        <div className="auth-tabs">
          <button type="button" className={mode === 'login' ? 'active' : ''} onClick={() => { setMode('login'); setError('') }}>تسجيل الدخول</button>
          <button type="button" className={mode === 'register' ? 'active' : ''} onClick={() => { setMode('register'); setError('') }}>تسجيل مريض جديد</button>
        </div>
        <div className="auth-heading">
          <span className="eyebrow">بوابة المنظومة الصحية</span>
          <h1>{mode === 'login' ? 'مرحبًا بعودتك' : 'إنشاء حساب مريض'}</h1>
          <p>{mode === 'login' ? 'سجّل الدخول للوصول إلى حسابك' : 'أدخل بياناتك لإنشاء ملف مريض آمن'}</p>
        </div>
        <form className="auth-form" onSubmit={submit}>
          {mode === 'register' && (
            <>
              <label>الاسم الكامل<input name="fullName" minLength={3} required /></label>
              <label>رقم الهوية الوطنية<input name="nationalId" minLength={5} required /></label>
              <label>رقم الهاتف<input name="phone" /></label>
            </>
          )}
          <label>{mode === 'login' ? 'البريد الإلكتروني أو اسم المستخدم' : 'البريد الإلكتروني'}<input name={mode === 'login' ? 'identifier' : 'email'} type={mode === 'login' ? 'text' : 'email'} required /></label>
          {mode === 'register' && <label>اسم المستخدم<input name="username" minLength={3} /></label>}
          <label>كلمة المرور
            <div className="password-field"><input name="password" type={showPassword ? 'text' : 'password'} minLength={mode === 'login' ? 1 : 8} required /><button type="button" onClick={() => setShowPassword((value) => !value)}>{showPassword ? 'إخفاء' : 'إظهار'}</button></div>
          </label>
          {mode === 'register' && <label>تأكيد كلمة المرور<input name="confirmPassword" type={showPassword ? 'text' : 'password'} minLength={8} required /></label>}
          {mode === 'login' && <label className="remember"><input name="remember" type="checkbox" /> تذكرني على هذا الجهاز</label>}
          {error && <div className="auth-error">{error}</div>}
          <button className="primary-button auth-submit" type="submit" disabled={loading}>{loading ? 'جارٍ المعالجة...' : mode === 'login' ? 'تسجيل الدخول' : 'إنشاء الحساب'}</button>
        </form>
        {mode === 'login' && <div className="auth-footer">للحصول على حساب موظف أو طبيب، تواصل مع مدير النظام.</div>}
      </section>
    </main>
  )
}

export default App
