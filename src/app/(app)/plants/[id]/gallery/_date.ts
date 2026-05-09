const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10)
}

export function parseSelectedDate(raw: string | undefined): string {
  if (!raw || !ISO_DATE.test(raw)) return todayIso()
  const d = new Date(`${raw}T00:00:00Z`)
  if (Number.isNaN(d.getTime())) return todayIso()
  return raw
}
