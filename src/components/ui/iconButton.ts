/**
 * The square icon control used for the quiet, secondary actions in the app
 * chrome: the pair in the sidebar footer, and the theme switch on the auth
 * pages.
 *
 * Shared rather than copied because the sidebar pair only reads as a pair
 * while the two stay identical. They had drifted into a thin icon next to a
 * filled switch pill, which made the least important control on screen the
 * loudest thing in the sidebar.
 */
export const ICON_BUTTON =
  'flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg ' +
  'text-muted-foreground transition-colors hover:bg-foreground/[0.06] hover:text-foreground ' +
  'focus:outline-none focus-visible:ring-2 focus-visible:ring-primary'
