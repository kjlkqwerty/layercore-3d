import { useEffect, useState } from 'react'
import {
  Box,
  Bug,
  Home,
  Layers,
  LogOut,
  Menu,
  Moon,
  PackagePlus,
  Shield,
  Sun,
  User,
  Wrench,
  X,
} from 'lucide-react'
import { api, getAuthToken, setAuthToken } from './api/client'
import { AdminPanelView } from './components/AdminPanelView'
import { AuthView } from './components/AuthView'
import { AutomationAssistant } from './components/AutomationAssistant'
import { BugTrackerView } from './components/BugTrackerView'
import { DashboardView } from './components/DashboardView'
import { MaterialSelectorView } from './components/MaterialSelectorView'
import { OrdersView } from './components/OrdersView'
import { ProfileModal } from './components/ProfileModal'
import { ReportBugModal } from './components/ReportBugModal'
import { TroubleshootingView } from './components/TroubleshootingView'
import { MATERIALS, TROUBLESHOOT_CASES } from './data/printData'
import type {
  AuthUser,
  BugReport,
  BugSeverity,
  BugStatus,
  MaterialSpec,
  MaterialUseCase,
  OrderStatus,
  PrintOrder,
  TabId,
  TroubleshootCase,
  UserRole,
} from './types'

const ALL_NAV_ITEMS: { id: TabId; label: string; icon: typeof Home; adminOnly?: boolean }[] = [
  { id: 'home', label: 'Головна', icon: Home },
  { id: 'materials', label: 'Пластик', icon: Layers },
  { id: 'troubleshooting', label: 'Проблеми', icon: Wrench },
  { id: 'orders', label: 'Замовлення', icon: PackagePlus },
  { id: 'bugs', label: 'Помилки в ПЗ', icon: Bug, adminOnly: true },
  { id: 'admin', label: 'Адмінка', icon: Shield, adminOnly: true },
]

function getInitialTheme(): 'dark' | 'light' {
  try {
    return localStorage.getItem('layercore_theme') === 'light' ? 'light' : 'dark'
  } catch {
    return 'dark'
  }
}

export function App() {
  const [theme, setTheme] = useState<'dark' | 'light'>(getInitialTheme)
  const [authChecked, setAuthChecked] = useState(() => !getAuthToken())
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null)
  const [activeTab, setActiveTab] = useState<TabId>('home')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [bugModalOpen, setBugModalOpen] = useState(false)
  const [profileModalOpen, setProfileModalOpen] = useState(false)

  const [materials, setMaterials] = useState<MaterialSpec[]>(MATERIALS)
  const [troubleshootCases, setTroubleshootCases] = useState<TroubleshootCase[]>(TROUBLESHOOT_CASES)
  const [orders, setOrders] = useState<PrintOrder[]>([])
  const [bugs, setBugs] = useState<BugReport[]>([])
  const [users, setUsers] = useState<AuthUser[]>([])
  const [selectedMaterial, setSelectedMaterial] = useState('petg')

  const isAdmin = currentUser?.role === 'admin'
  const navItems = ALL_NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try {
      localStorage.setItem('layercore_theme', theme)
    } catch {
      // ignore storage errors
    }
  }, [theme])

  useEffect(() => {
    const token = getAuthToken()
    if (!token) return
    api
      .me()
      .then((res) => {
        setCurrentUser(res.user)
      })
      .catch(() => {
        setAuthToken(null)
        setCurrentUser(null)
      })
      .finally(() => {
        setAuthChecked(true)
      })
  }, [])

  useEffect(() => {
    if (!currentUser) return

    let active = true
    const isCurrentAdmin = currentUser.role === 'admin'

    Promise.all([
      api.getMaterials(),
      api.getTroubleshooting(),
      api.getOrders(),
      isCurrentAdmin ? api.getBugs() : Promise.resolve([] as BugReport[]),
      isCurrentAdmin ? api.getUsers() : Promise.resolve([] as AuthUser[]),
    ])
      .then(([mats, cases, ord, bg, usr]) => {
        if (!active) return
        setMaterials(mats)
        setTroubleshootCases(cases)
        setOrders(ord)
        setBugs(bg)
        setUsers(usr)
      })
      .catch(() => {
        // keep defaults on transient error
      })

    return () => {
      active = false
    }
  }, [currentUser])

  const toggleTheme = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))

  const handleAuthenticated = (user: AuthUser) => {
    setCurrentUser(user)
    setActiveTab('home')
  }

  const handleLogout = async () => {
    try {
      await api.logout()
    } catch {
      // ignore network error on logout
    }
    setAuthToken(null)
    setCurrentUser(null)
    setOrders([])
    setBugs([])
    setUsers([])
    setActiveTab('home')
    setMobileMenuOpen(false)
    setBugModalOpen(false)
    setProfileModalOpen(false)
  }

  const handleNavigate = (tab: TabId) => {
    if ((tab === 'bugs' || tab === 'admin') && !isAdmin) {
      setActiveTab('home')
      return
    }
    setActiveTab(tab)
  }

  const handleSelectMaterial = (materialId: string) => {
    setSelectedMaterial(materialId)
    setActiveTab('orders')
  }

  const handleCreateOrder = async (payload: {
    customerName: string
    contact: string
    partName: string
    fileName?: string
    storedFileName?: string
    fileSizeBytes?: number
    dimensionsMm?: string
    materialId: string
    color?: string
    infillPercent?: number
    notes?: string
    estimatedGrams: number
    quantity: number
  }) => {
    const created = await api.createOrder(payload)
    setOrders((prev) => [created, ...prev])
    return created
  }

  const handleOrderStatus = async (orderId: string, status: OrderStatus) => {
    const updated = await api.updateOrderStatus(orderId, status)
    setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)))
  }

  const handleDeleteOrder = async (orderId: string) => {
    await api.deleteOrder(orderId)
    setOrders((prev) => prev.filter((o) => o.id !== orderId))
  }

  const handleCreateBug = async (payload: {
    title: string
    module: string
    severity: BugSeverity
    description: string
    reporter: string
  }) => {
    const created = await api.createBug(payload)
    if (isAdmin) {
      setBugs((prev) => [created, ...prev])
    }
    return created
  }

  const handleBugStatus = async (bugId: string, status: BugStatus) => {
    const updated = await api.updateBugStatus(bugId, status)
    setBugs((prev) => prev.map((b) => (b.id === bugId ? updated : b)))
  }

  const handleClaimBug = async (bugId: string) => {
    const updated = await api.claimBug(bugId)
    setBugs((prev) => prev.map((b) => (b.id === bugId ? updated : b)))
  }

  const handleDeleteBug = async (bugId: string) => {
    await api.deleteBug(bugId)
    setBugs((prev) => prev.filter((b) => b.id !== bugId))
  }

  const handleChangeUserRole = async (userId: string, role: UserRole) => {
    const updated = await api.updateUserRole(userId, role)
    setUsers((prev) => prev.map((u) => (u.id === userId ? updated : u)))
  }

  const handleCreateMaterial = async (payload: {
    name: string
    pricePerGramUah: number
    nozzleTemp: string
    bedTemp: string
    heatLimitC: number
    useCases: MaterialUseCase[]
    summary: string
  }) => {
    const created = await api.createMaterial(payload)
    setMaterials((prev) => [...prev, created])
    return created
  }

  const handleUpdateMaterial = async (id: string, patch: Partial<Omit<MaterialSpec, 'id'>>) => {
    const updated = await api.updateMaterial(id, patch)
    setMaterials((prev) => prev.map((m) => (m.id === id ? updated : m)))
    return updated
  }

  const handleDeleteMaterial = async (id: string) => {
    await api.deleteMaterial(id)
    setMaterials((prev) => prev.filter((m) => m.id !== id))
  }

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <span className="text-xs text-[var(--lc-text-muted)]">Завантаження...</span>
      </div>
    )
  }

  if (!currentUser) {
    return (
      <AuthView
        theme={theme}
        onToggleTheme={toggleTheme}
        onAuthenticated={handleAuthenticated}
      />
    )
  }

  return (
    <div className="min-h-screen flex flex-col">
      <header
        className="sticky top-0 z-40 border-b border-[var(--lc-border)] backdrop-blur-md"
        style={{ backgroundColor: 'var(--lc-header)' }}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => handleNavigate('home')}
            className="group flex items-center gap-2.5 text-left cursor-pointer shrink-0"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#ff4f17] text-white shadow-[0_6px_16px_-4px_rgba(255,79,23,0.55)] transition-transform duration-200 group-hover:scale-105">
              <Box className="h-5 w-5" />
            </div>
            <div>
              <span className="font-display block text-xs font-semibold tracking-tight text-[var(--lc-text)]">
                LAYERCORE 3D
              </span>
              <span className="flex items-center gap-1.5 font-mono text-[10px] text-[var(--lc-text-muted)]">
                FDM STUDIO
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              </span>
            </div>
          </button>

          <nav className="hidden lg:flex items-center gap-1 rounded-xl border border-[var(--lc-border)] bg-[var(--lc-surface)] p-1">
            {navItems.map((item) => {
              const Icon = item.icon
              const active = activeTab === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all duration-200 cursor-pointer ${
                    active
                      ? 'bg-[#ff4f17] text-white shadow-xs'
                      : 'text-[var(--lc-text-muted)] hover:bg-[var(--lc-surface-2)] hover:text-[var(--lc-text)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              )
            })}
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="lc-btn-ghost rounded-lg p-2 cursor-pointer"
              title={theme === 'dark' ? 'Увімкнути світлу тему' : 'Увімкнути темну тему'}
              aria-label="Перемкнути тему"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setProfileModalOpen(true)}
              className="hidden sm:flex items-center gap-2 rounded-lg border border-[var(--lc-border)] bg-[var(--lc-surface)] px-2.5 py-1.5 transition hover:border-[var(--lc-border-hover)] cursor-pointer"
              title="Налаштування профілю"
            >
              <span
                className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                  isAdmin
                    ? 'bg-[var(--lc-accent-soft)] text-[var(--lc-accent)]'
                    : 'bg-[var(--lc-surface-2)] text-[var(--lc-text-muted)]'
                }`}
              >
                {isAdmin ? <Shield className="h-3 w-3" /> : <User className="h-3 w-3" />}
                {isAdmin ? 'Адмін' : 'Користувач'}
              </span>
              <span className="text-xs font-semibold text-[var(--lc-text)] max-w-[120px] truncate">
                {currentUser.name}
              </span>
            </button>

            <button
              type="button"
              onClick={() => void handleLogout()}
              className="lc-btn-ghost inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold hover:!border-rose-500/40 hover:!text-rose-500 cursor-pointer"
              title="Вийти з акаунта"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Вийти</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lc-btn-ghost rounded-lg p-2 lg:hidden cursor-pointer"
              aria-label="Меню"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav className="border-t border-[var(--lc-border)] bg-[var(--lc-surface)] px-4 py-3 space-y-1 lg:hidden animate-view-enter">
            <button
              type="button"
              onClick={() => {
                setProfileModalOpen(true)
                setMobileMenuOpen(false)
              }}
              className="flex w-full items-center justify-between px-3 py-1.5 text-xs border-b border-[var(--lc-border)] mb-1.5 cursor-pointer hover:bg-[var(--lc-surface-2)] rounded-lg"
            >
              <span className="font-semibold text-[var(--lc-text)]">{currentUser.name} (Профіль)</span>
              <span
                className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                  isAdmin
                    ? 'bg-[var(--lc-accent-soft)] text-[var(--lc-accent)]'
                    : 'bg-[var(--lc-surface-2)] text-[var(--lc-text-muted)]'
                }`}
              >
                {isAdmin ? 'Адмін' : 'Користувач'}
              </span>
            </button>
            {navItems.map((item) => {
              const Icon = item.icon
              const active = activeTab === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    handleNavigate(item.id)
                    setMobileMenuOpen(false)
                  }}
                  className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold cursor-pointer ${
                    active
                      ? 'bg-[var(--lc-surface-2)] text-[var(--lc-text)]'
                      : 'text-[var(--lc-text-muted)] hover:bg-[var(--lc-surface-2)]'
                  }`}
                >
                  <Icon className={`h-4 w-4 ${active ? 'text-[var(--lc-accent)]' : ''}`} />
                  {item.label}
                </button>
              )
            })}
          </nav>
        )}
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-7 sm:px-6">
        <div key={activeTab} className="animate-view-enter">
          {activeTab === 'home' && (
            <DashboardView
              isAdmin={isAdmin}
              materialsCount={materials.length}
              orders={orders}
              bugs={bugs}
              onNavigate={handleNavigate}
              onOpenBugReport={() => setBugModalOpen(true)}
            />
          )}

          {activeTab === 'materials' && (
            <MaterialSelectorView
              materials={materials}
              onSelectForOrder={handleSelectMaterial}
            />
          )}

          {activeTab === 'troubleshooting' && (
            <TroubleshootingView cases={troubleshootCases} />
          )}

          {activeTab === 'orders' && (
            <OrdersView
              isAdmin={isAdmin}
              defaultCustomerName={currentUser.name}
              materials={materials}
              orders={orders}
              initialMaterialId={selectedMaterial}
              onCreateOrder={handleCreateOrder}
              onChangeStatus={handleOrderStatus}
              onDeleteOrder={handleDeleteOrder}
            />
          )}

          {activeTab === 'bugs' && isAdmin && (
            <BugTrackerView
              bugs={bugs}
              onCreateBug={handleCreateBug}
              onChangeStatus={handleBugStatus}
              onClaimBug={handleClaimBug}
              onDeleteBug={handleDeleteBug}
            />
          )}

          {activeTab === 'admin' && isAdmin && (
            <AdminPanelView
              currentUser={currentUser}
              materials={materials}
              orders={orders}
              bugs={bugs}
              users={users}
              onChangeOrderStatus={handleOrderStatus}
              onDeleteOrder={handleDeleteOrder}
              onChangeBugStatus={handleBugStatus}
              onClaimBug={handleClaimBug}
              onDeleteBug={handleDeleteBug}
              onChangeUserRole={handleChangeUserRole}
              onCreateMaterial={handleCreateMaterial}
              onUpdateMaterial={handleUpdateMaterial}
              onDeleteMaterial={handleDeleteMaterial}
            />
          )}
        </div>
      </main>

      <footer className="border-t border-[var(--lc-border)] bg-[var(--lc-surface)]/70 backdrop-blur-xs py-4">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 sm:px-6 font-mono text-[11px] text-[var(--lc-text-muted)]">
          <span>LAYERCORE 3D // FDM PRODUCTION SYSTEM</span>
          <span>±0.2mm • CoreXY • STL / STEP / 3MF</span>
        </div>
      </footer>

      <AutomationAssistant
        onNavigate={handleNavigate}
        onBugCreated={(bug) => {
          if (isAdmin) {
            setBugs((prev) => [bug, ...prev])
          }
        }}
      />

      {bugModalOpen && (
        <ReportBugModal
          defaultReporter={currentUser.name}
          onSubmitBug={handleCreateBug}
          onClose={() => setBugModalOpen(false)}
        />
      )}

      {profileModalOpen && (
        <ProfileModal
          user={currentUser}
          onUpdated={(updated) => {
            setCurrentUser(updated)
            setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)))
          }}
          onClose={() => setProfileModalOpen(false)}
        />
      )}
    </div>
  )
}

export default App
