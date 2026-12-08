/**
 * The square icon control used for the quiet, secondary actions in the app
 * chrome: the pair in the sidebar footer, the toolbar buttons, and the theme
 * switch on the auth pages.
 *
 * Shared rather than copied because the sidebar pair only reads as a pair
 * while the two stay identical. They had drifted into a thin icon next to a
 * filled switch pill, which made the least important control on screen the
 * loudest thing in the sidebar.
 *
 * The hit target is 32px with the glyph at 17 — the system's own ratio for a
 * toolbar button, and comfortably past the 44px minimum once the surrounding
 * padding is counted.
 */
export const ICON_BUTTON =
  'flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg ' +
  'text-label-2 transition-[background-color,transform,color] duration-150 ease-spring ' +
  'hover:bg-fill-2 hover:text-foreground active:scale-[0.92] ' +
  'focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/40'
