import { useEffect, useRef, useState } from 'react'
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

/**
 * The account menu. A system menu is a translucent panel of small rows with a
 * hairline between groups — not a bordered card with a heading. The only
 * colour in it is the destructive row, and that colour is the text, not a
 * background.
 */
function UserMenu({ email, onSignOut }: { email: string; onSignOut: () => void }) {
  const name = email.split('@')[0]

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          className="flex items-center gap-2 rounded-lg py-1 pl-1 pr-2 text-sm transition-colors hover:bg-fill-2 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/40"
          aria-label="Menu do usuário"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/15 text-primary">
            <PersonIcon className="h-3.5 w-3.5" />
          </span>
          <span className="hidden max-w-[140px] truncate font-medium text-foreground sm:block">
            {name}
          </span>
        </button>
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={8}
          className="z-[60] min-w-[220px] rounded-xl bg-material p-1 shadow-popover ring-1 ring-separator backdrop-blur-material data-[state=open]:animate-fade-in"
        >
          <div className="px-2.5 py-2">
            <p className="text-sm font-semibold text-foreground">Conta</p>
            <p className="truncate text-sm text-label-3">{email}</p>
          </div>

          <DropdownMenu.Separator className="my-1 h-px bg-separator" />

          <DropdownMenu.Item
            onSelect={onSignOut}
            className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-base text-danger outline-none data-[highlighted]:bg-danger/12"
          >
            <ExitIcon className="h-4 w-4" />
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
      {/* The wordmark sits on the same baseline as the toolbar beside it, with
          no rule under it — a macOS sidebar is one continuous surface from top
          to bottom, and the toolbar floats over it. */}
      <div className={clsx(
        'flex h-14 flex-shrink-0 items-center',
        collapsed ? 'justify-center px-2' : 'justify-between px-4'
      )}>
        {collapsed ? (
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-primary text-sm font-bold leading-none text-primary-foreground">
            f
          </span>
        ) : (
          <span className="font-display text-lg font-semibold text-foreground">fintrack</span>
        )}

        <div className="flex items-center gap-1">
          {onToggleCollapse && (
            <button
              type="button"
              onClick={onToggleCollapse}
              className={ICON_BUTTON}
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
              className={ICON_BUTTON}
              aria-label="Fechar menu"
            >
              <Cross2Icon className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      <NavigationMenu.Root
        orientation="vertical"
        className={clsx('flex flex-1 flex-col overflow-y-auto pt-1', collapsed ? 'px-2' : 'px-2.5')}
      >
        <NavigationMenu.List className="flex flex-1 flex-col gap-0.5">
          {navItems.map(({ to, label, icon: Icon }, i) => {
            // Also active on child routes, so opening one financing keeps
            // Financiamentos marked instead of leaving nothing selected.
            const isActive = pathname === to || pathname.startsWith(`${to}/`)
            // Configurações is not one of the ledgers, so it sinks to the foot
            // of the rail instead of trailing them as a seventh peer.
            const apart = i === navItems.length - 1 && to === '/configuracoes'
            return (
              <NavigationMenu.Item key={to} className={clsx(apart && 'mt-auto pb-1 pt-3')}>
                <NavigationMenu.Link asChild>
                  <Link
                    to={to}
                    onClick={onNavClick}
                    title={collapsed ? label : undefined}
                    className={clsx(
                      // The selection is a filled rounded rectangle behind the
                      // whole row — the macOS sidebar's own marker. The left
                      // accent bar it replaces is a web convention; Finder,
                      // Mail and Notes all fill the row.
                      'relative flex h-9 items-center rounded-lg text-base transition-colors duration-100',
                      collapsed ? 'justify-center px-0' : 'gap-2.5 px-2.5',
                      isActive
                        ? 'bg-fill-3 font-medium text-foreground'
                        : 'font-normal text-label-2 hover:bg-fill hover:text-foreground'
                    )}
                    aria-current={isActive ? 'page' : undefined}
                  >
                    <Icon
                      className={clsx(
                        'h-[18px] w-[18px] flex-shrink-0',
                        isActive ? 'text-primary' : 'text-label-3'
                      )}
                    />
                    {!collapsed && <span className="truncate">{label}</span>}
                  </Link>
                </NavigationMenu.Link>
              </NavigationMenu.Item>
            )
          })}
        </NavigationMenu.List>
      </NavigationMenu.Root>

      <div
        className={clsx(
          'flex flex-shrink-0 items-center gap-1 border-t border-separator py-2.5',
          collapsed ? 'flex-col px-2' : 'px-3'
        )}
      >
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

  // The large title collapses into the toolbar on scroll, the way a navigation
  // bar does. Without this the page would carry two titles at once: its own
  // 34pt one and a permanent duplicate in the chrome above it.
  const main = useRef<HTMLElement>(null)
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const el = main.current
    if (!el) return
    const onScroll = () => setScrolled(el.scrollTop > 28)
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => el.removeEventListener('scroll', onScroll)
  }, [])
  // A new page starts at the top. Scrolling the element back up fires the
  // handler above, which clears the flag — so this must not set state itself,
  // and `react-hooks/set-state-in-effect` is right to say so.
  useEffect(() => {
    main.current?.scrollTo({ top: 0 })
  }, [pathname])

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
        className={clsx('fixed inset-0 z-50 md:hidden', !mobileMenuOpen && 'pointer-events-none')}
        aria-hidden={!mobileMenuOpen}
      >
        <div
          className={clsx(
            'absolute inset-0 bg-black/35 transition-opacity duration-300',
            mobileMenuOpen ? 'opacity-100' : 'opacity-0'
          )}
          onClick={() => setMobileMenuOpen(false)}
        />

        <aside
          className={clsx(
            'absolute left-0 top-0 flex h-full w-64 flex-col',
            'sidebar-surface bg-sidebar shadow-sheet',
            'transition-transform duration-[350ms] ease-spring',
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
          'hidden flex-shrink-0 flex-col overflow-hidden md:flex',
          'sidebar-surface border-r border-separator bg-sidebar',
          'transition-[width] duration-300 ease-spring',
          sidebarCollapsed ? 'w-[60px]' : 'w-[232px]'
        )}
      >
        <SidebarContent
          {...sidebarProps}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
        />
      </aside>

      <div className="relative flex flex-1 flex-col overflow-hidden">
        {/*
         * The toolbar is a material: translucent, blurred, and it only grows
         * its hairline once something has scrolled under it. A chrome strip
         * that is always outlined reads as a header bar; one that earns its
         * edge reads as glass over the content.
         */}
        <header
          className={clsx(
            'absolute inset-x-0 top-0 z-30 flex h-14 flex-shrink-0 items-center justify-between gap-3 px-3 transition-[box-shadow,background-color] duration-200 sm:px-5',
            scrolled
              ? 'bg-material shadow-[0_0.5px_0_0_hsl(var(--separator)/var(--separator-opacity))] backdrop-blur-material'
              : 'bg-transparent'
          )}
        >
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className={clsx(ICON_BUTTON, 'md:hidden')}
              aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}
            >
              {mobileMenuOpen ? (
                <Cross2Icon className="h-4 w-4" />
              ) : (
                <HamburgerMenuIcon className="h-4 w-4" />
              )}
            </button>

            {financingId ? (
              // A trail is navigation, so it stays put instead of fading with
              // the scroll — it is the only way back from a detail view.
              <nav aria-label="Trilha de navegação" className="flex min-w-0 items-center gap-1">
                <Link
                  to="/financiamentos"
                  className="rounded text-base text-primary transition-colors hover:text-primary/80 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/40"
                >
                  Financiamentos
                </Link>
                <ChevronRightIcon aria-hidden className="h-3.5 w-3.5 flex-shrink-0 text-label-4" />
                <h2 className="min-w-0 truncate text-base font-semibold text-foreground">
                  <FinancingCrumb id={financingId} />
                </h2>
              </nav>
            ) : (
              <h2
                className={clsx(
                  'truncate text-base font-semibold text-foreground transition-[opacity,transform] duration-200 ease-spring',
                  scrolled ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-1 opacity-0'
                )}
                aria-hidden={!scrolled}
              >
                {navItems.find((n) => n.to === pathname)?.label ?? 'fintrack'}
              </h2>
            )}
          </div>

          {user?.email && <UserMenu email={user.email} onSignOut={handleSignOut} />}
        </header>

        {/* The content scrolls under the toolbar, which is the point of the
            material — so it is padded by the toolbar's height rather than
            pushed below it by a sibling. */}
        <main ref={main} className="flex-1 overflow-auto pt-14">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
