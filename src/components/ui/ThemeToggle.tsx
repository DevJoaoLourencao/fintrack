import { MoonIcon, SunIcon } from '@radix-ui/react-icons'
import { useThemeStore } from '@/stores/themeStore'
import { ICON_BUTTON } from './iconButton'

/**
 * Switches the theme. One button showing where it takes you, rather than a
 * sun, a switch and a moon spelling out a binary three times over.
 */
export function ThemeToggle() {
  const { theme, toggle } = useThemeStore()
  const isDark = theme === 'dark'
  const label = isDark ? 'Mudar para tema claro' : 'Mudar para tema escuro'

  return (
    <button
      type="button"
      onClick={toggle}
      className={ICON_BUTTON}
      aria-label={label}
      title={label}
    >
      {isDark ? <SunIcon className="h-4 w-4" /> : <MoonIcon className="h-4 w-4" />}
    </button>
  )
}
