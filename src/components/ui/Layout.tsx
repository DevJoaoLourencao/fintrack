import { useEffect, useState } from 'react'
import * as NavigationMenu from '@radix-ui/react-navigation-menu'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { clsx } from 'clsx'
import { ThemeToggle } from './ThemeToggle'
import { ICON_BUTTON } from './iconButton'
import { useAuth } from '@/hooks/useAuth'
import { useEnsureRecurring } from '@/hooks/useEnsureRecurring'
import {
  ExitIcon, DashboardIcon, ListBulletIcon, GearIcon, LayersIcon,
  BarChartIcon, HomeIcon, PersonIcon, EyeOpenIcon, EyeClosedIcon, FileTextIcon,
  HamburgerMenuIcon, Cross2Icon, ChevronLeftIcon, ChevronRightIcon,
} from '@radix-ui/react-icons'
import { useNavStore } from '@/stores/navStore'
import { useHideValuesStore } from '@/stores/hideValuesStore'
import { FinancingCrumb } from '@/components/features/financings/FinancingCrumb'

const ALL_NAV_ITEMS = [
  { to: '/dashboard',      key: null,             label: 'Dashboard',        icon: DashboardIcon },
  { to: '/lancamentos',    key: 'lancamentos',    label: 'Lançamentos',      icon: ListBulletIcon },
  { to: '/motos',          key: 'motos',          label: 'Loja de Veículos', icon: LayersIcon },
  { to: '/investimentos',  key: 'investimentos',  label: 'Investimentos',    icon: BarChartIcon },
  { to: '/bens',           key: 'bens',           label: 'Meus Bens',        icon: HomeIcon },
  { to: '/financiamentos', key: 'financiamentos', label: 'Financiamentos',   icon: FileTextIcon },
  { to: '/configuracoes',  key: null,             label: 'Configurações',    icon: GearIcon },
] as const

// ── UserMenu ──────────────────────────────────────────────────────────────────

function UserMenu({ email, onSignOut }: { email: string; onSignOut: () => void }) {
  const name = email.split('@')[0]

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-foreground transition-colors hover:bg-muted focus:outline-none focus:ring-2 focus:ring-primary"
          aria-label="Menu do usuário"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/15 text-primary">
            <PersonIcon className="h-3.5 w-3.5" />
          </span>
          <span className="max-w-[120px] truncate text-sm font-medium text-foreground">{name}</span>
        </button>
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={8}
          className="z-50 min-w-[200px] rounded-xl border border-border bg-card p-3 shadow-lg animate-in fade-in-0 zoom-in-95"
        >
          <div className="mb-3 px-1">
            <p className="text-xs font-semibold text-foreground">Conta</p>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">{email}</p>
          </div>

          <DropdownMenu.Separator className="my-2 h-px bg-border" />

          <DropdownMenu.Item
            onSelect={onSignOut}
            className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-sm text-red-500 outline-none hover:bg-red-500/10 focus:bg-red-500/10"
          >
            <ExitIcon className="h-3.5 w-3.5" />
            Sair
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

// ── SidebarContent ────────────────────────────────────────────────────────────

interface SidebarProps {
  pathname: string
  navItems: typeof ALL_NAV_ITEMS[number][]
  hideValues: boolean
  toggleHideValues: () => void
  onNavClick?: () => void
  showCloseButton?: boolean
  collapsed?: boolean
  onToggleCollapse?: () => void
}

function SidebarContent({
  pathname, navItems, hideValues, toggleHideValues,
  onNavClick, showCloseButton, collapsed, onToggleCollapse,
}: SidebarProps) {
  return (
    <>
      {/* Logo */}
      <div className={clsx(
        'flex h-16 flex-shrink-0 items-center border-b border-border',
        collapsed ? 'justify-center px-2' : 'justify-between px-5'
      )}>
        {/* A flat mark and the wordmark. The gradient tile with a blurred glow
            behind it was the most dated thing on screen, and the `$` was the
            wrong currency for this app anyway. */}
        {collapsed ? (
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-sm font-bold leading-none text-primary-foreground">
            f
          </span>
        ) : (
          <span className="text-[17px] font-semibold -tracking-[0.02em] text-foreground">
            fintrack
          </span>
        )}

        <div className="flex items-center gap-1">
          {onToggleCollapse && (
            <button
              type="button"
              onClick={onToggleCollapse}
              className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-foreground/[0.06] hover:text-foreground"
              aria-label={collapsed ? 'Expandir menu' : 'Recolher menu'}
            >
              {collapsed
                ? <ChevronRightIcon className="h-4 w-4" />
                : <ChevronLeftIcon className="h-4 w-4" />
              }
            </button>
          )}
          {showCloseButton && (
            <button
              type="button"
              onClick={onNavClick}
              className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-foreground/[0.06] hover:text-foreground"
              aria-label="Fechar menu"
            >
              <Cross2Icon className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Navigation */}
      <NavigationMenu.Root
        orientation="vertical"
        className={clsx('flex flex-1 flex-col overflow-y-auto pt-4', collapsed ? 'px-2' : 'px-3')}
      >
        <NavigationMenu.List className="flex flex-1 flex-col gap-0.5">
          {navItems.map(({ to, label, icon: Icon }, i) => {
            // Also active on child routes, so opening one financing keeps
            // Financiamentos marked instead of leaving nothing selected.
            const isActive = pathname === to || pathname.startsWith(`${to}/`)
            // Configurações is not one of the ledgers, so a gap sets it apart
            // instead of letting it trail them as a seventh peer.
            const apart = i === navItems.length - 1 && to === '/configuracoes'
            return (
              <NavigationMenu.Item key={to} className={clsx(apart && 'mt-3')}>
                <NavigationMenu.Link asChild>
                  <Link
                    to={to}
                    onClick={onNavClick}
                    title={collapsed ? label : undefined}
                    className={clsx(
                      // One signal for "you are here": the marker, plus the
                      // label coming up to full strength. The tinted pill, its
                      // shadow and the recoloured icon were three devices
                      // saying the same thing.
                      'relative flex items-center rounded-lg py-2 text-[13px] transition-colors',
                      collapsed ? 'justify-center px-0' : 'gap-3 pl-4 pr-3',
                      isActive
                        ? 'font-semibold text-foreground'
                        : 'font-medium text-muted-foreground hover:bg-foreground/[0.04] hover:text-foreground'
                    )}
                    aria-current={isActive ? 'page' : undefined}
                  >
                    {isActive && (
                      <span
                        className={clsx(
                          'absolute rounded-full bg-primary',
                          collapsed ? 'inset-x-2 bottom-0.5 h-0.5' : 'left-0 h-4 w-[3px]'
                        )}
                      />
                    )}
                    <Icon className="h-4 w-4 flex-shrink-0" />
                    {!collapsed && label}
                  </Link>
                </NavigationMenu.Link>
              </NavigationMenu.Item>
            )
          })}
        </NavigationMenu.List>
      </NavigationMenu.Root>

      {/* Bottom controls */}
      <div className="flex-shrink-0 border-t border-border">
        {collapsed ? (
          <div className="flex flex-col items-center gap-1 py-3">
            <button
              type="button"
              onClick={toggleHideValues}
              className={ICON_BUTTON}
              aria-label={hideValues ? 'Exibir valores' : 'Ocultar valores'}
              title={hideValues ? 'Exibir valores' : 'Ocultar valores'}
            >
              {hideValues ? <EyeClosedIcon className="h-4 w-4" /> : <EyeOpenIcon className="h-4 w-4" />}
            </button>
            <ThemeToggle />
          </div>
        ) : (
          <div className="flex items-center gap-1 px-3 py-3">
            <button
              type="button"
              onClick={toggleHideValues}
              className={ICON_BUTTON}
              aria-label={hideValues ? 'Exibir valores' : 'Ocultar valores'}
              title={hideValues ? 'Exibir valores' : 'Ocultar valores'}
            >
              {hideValues ? <EyeClosedIcon className="h-4 w-4" /> : <EyeOpenIcon className="h-4 w-4" />}
            </button>
            <ThemeToggle />
          </div>
        )}
      </div>
    </>
  )
}

// ── Layout ────────────────────────────────────────────────────────────────────

export function Layout() {
  const { pathname } = useLocation()
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const { isVisible } = useNavStore()
  const { hideValues, toggle: toggleHideValues } = useHideValuesStore()
  // Tracks which route the menu was opened on. Deriving `mobileMenuOpen` from
  // that closes it on navigation (including browser back/forward) without an
  // effect that calls setState on every route change.
  const [menu, setMenu] = useState<{ open: boolean; at: string }>({ open: false, at: pathname })
  const mobileMenuOpen = menu.open && menu.at === pathname
  const setMobileMenuOpen = (open: boolean) => setMenu({ open, at: pathname })
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  useEnsureRecurring()

  useEffect(() => {
    useNavStore.persist.rehydrate()
    useHideValuesStore.persist.rehydrate()
  }, [user?.id])

  const navItems = ALL_NAV_ITEMS.filter((item) => item.key === null || isVisible(item.key))

  // On /financiamentos/:id the header shows the trail instead of a title.
  const financingId = pathname.startsWith('/financiamentos/')
    ? pathname.split('/')[2] || null
    : null

  const handleSignOut = async () => {
    await signOut()
    navigate('/login')
  }

  const sidebarProps: SidebarProps = {
    pathname,
    navItems,
    hideValues,
    toggleHideValues,
  }

  return (
    <div className="flex h-screen overflow-hidden bg-background">

      {/*
       * Mobile overlay — always mounted so CSS exit animations play.
       * pointer-events-none when closed prevents interaction with off-screen panel.
       */}
      <div
        className={clsx(
          'fixed inset-0 z-50 md:hidden',
          !mobileMenuOpen && 'pointer-events-none'
        )}
        aria-hidden={!mobileMenuOpen}
      >
        {/* Backdrop */}
        <div
          className={clsx(
            'absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity duration-300',
            mobileMenuOpen ? 'opacity-100' : 'opacity-0'
          )}
          onClick={() => setMobileMenuOpen(false)}
        />

        {/* Sidebar panel — slides in from the left */}
        <aside
          className={clsx(
            'absolute left-0 top-0 h-full w-64 flex flex-col',
            'sidebar-surface border-r border-border bg-sidebar',
            'shadow-2xl',
            'transition-transform duration-300 ease-in-out',
            mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
          )}
        >
          <SidebarContent
            {...sidebarProps}
            onNavClick={() => setMobileMenuOpen(false)}
            showCloseButton
          />
        </aside>
      </div>

      {/* Desktop sidebar — collapsible */}
      <aside
        className={clsx(
          'hidden md:flex flex-shrink-0 flex-col overflow-hidden',
          'sidebar-surface border-r border-border bg-sidebar',
          'transition-[width] duration-300 ease-in-out',
          sidebarCollapsed ? 'w-14' : 'w-60'
        )}
      >
        <SidebarContent
          {...sidebarProps}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
        />
      </aside>

      {/* Main area */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Topbar */}
        <header className="flex h-16 flex-shrink-0 items-center justify-between border-b border-border/60 bg-card/80 px-4 md:px-6 backdrop-blur-md">
          <div className="flex items-center gap-3">
            {/* Hamburger — animates to X when menu is open */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
              aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}
            >
              <span
                className={clsx(
                  'transition-transform duration-200',
                  mobileMenuOpen ? 'rotate-90 scale-90' : 'rotate-0 scale-100'
                )}
              >
                {mobileMenuOpen
                  ? <Cross2Icon className="h-4 w-4" />
                  : <HamburgerMenuIcon className="h-4 w-4" />
                }
              </span>
            </button>
            {financingId ? (
              <nav aria-label="Trilha de navegação" className="flex min-w-0 items-center gap-1.5">
                <Link
                  to="/financiamentos"
                  className="rounded text-base text-muted-foreground transition-colors hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  Financiamentos
                </Link>
                <span aria-hidden className="text-muted-foreground/50">/</span>
                <h1 className="min-w-0 truncate text-base font-semibold text-foreground">
                  <FinancingCrumb id={financingId} />
                </h1>
              </nav>
            ) : (
              <h1 className="text-base font-semibold text-foreground">
                {navItems.find((n) => n.to === pathname)?.label ?? 'fintrack'}
              </h1>
            )}
          </div>
          {user?.email && (
            <UserMenu email={user.email} onSignOut={handleSignOut} />
          )}
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-auto p-4 md:p-6">
          <div className="animate-slide-up">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
