export function formatMonth(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

export function parseMonth(month: string): Date {
  const [y, m] = month.split('-').map(Number)
  return new Date(y, m - 1, 1)
}

// Days in the month that is `offset` months away from (year, monthIndex).
function daysInMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate()
}

// Adds `n` months, clamping the day to the last day of the target month.
// Plain `setMonth` overflows (31/01 + 1 month => 03/03), which silently skips a
// month in installment and recurring schedules.
export function addMonths(date: Date, n: number): Date {
  const year = date.getFullYear()
  const monthIndex = date.getMonth() + n
  const day = Math.min(date.getDate(), daysInMonth(year, monthIndex))
  const d = new Date(date)
  d.setDate(1)
  d.setMonth(date.getMonth() + n)
  d.setDate(day)
  return d
}

// Builds a YYYY-MM-DD string `monthOffset` months after `year`/`month`,
// clamping `day` to the target month's length.
export function isoDate(year: number, month: number, day: number, monthOffset = 0): string {
  const target = addMonths(new Date(year, month - 1, 1), monthOffset)
  const ty = target.getFullYear()
  const tm = target.getMonth()
  const td = Math.min(day, daysInMonth(ty, tm))
  return `${ty}-${String(tm + 1).padStart(2, '0')}-${String(td).padStart(2, '0')}`
}

// Shifts a YYYY-MM-DD string by `monthOffset` months, keeping (and clamping) the day.
export function shiftMonths(dateStr: string, monthOffset: number): string {
  const [y, m, d] = dateStr.split('-').map(Number)
  return isoDate(y, m, d, monthOffset)
}

export function formatMonthLabel(month: string): string {
  const [y, m] = month.split('-').map(Number)
  const names = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']
  return `${names[m - 1]}/${String(y).slice(2)}`
}

export function formatDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number)
  return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`
}

export function formatDateShort(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number)
  return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${String(y).slice(-2)}`
}

export function formatTime(isoStr: string): string {
  const d = new Date(isoStr)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value)
}

// Whole-month distance between two YYYY-MM strings (negative when `to` is earlier).
export function monthsBetween(fromMonth: string, toMonth: string): number {
  const [fy, fm] = fromMonth.split('-').map(Number)
  const [ty, tm] = toMonth.split('-').map(Number)
  return (ty - fy) * 12 + (tm - fm)
}

export function monthOf(dateStr: string): string {
  return dateStr.slice(0, 7)
}

// Today as YYYY-MM-DD in the *local* timezone. `toISOString()` is UTC, so in
// BRT it rolls over to tomorrow after 21:00 and disagrees with currentMonth().
export function todayISO(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function currentMonth(): string {
  return formatMonth(new Date())
}
