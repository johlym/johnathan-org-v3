/** Approximate reading time from body JSON or plain text. */
export function readingMinutes(body: unknown, wordsPerMinute = 200): number {
  const rawText = JSON.stringify(body ?? '').replace(/[#*`[\]()>_~|!{}",:]+/g, ' ')
  const words = rawText.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean).length
  return Math.max(1, Math.round(words / wordsPerMinute))
}

export function formatPostDate(date: Date) {
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export function formatShortDate(date: Date) {
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  })
}

/** Publication sequence, padded to at least three digits: 1 → BLOG-001, 100 → BLOG-100. */
export function formatBlogCode(sequence: number): string {
  return `BLOG-${String(sequence).padStart(3, '0')}`
}

/** Same padding as post numbers: 1 → PROJ-001, 100 → PROJ-100. */
export function formatProjectCode(sequence: number): string {
  return `PROJ-${String(sequence).padStart(3, '0')}`
}

/**
 * A blank end year means the project is still live.
 * Returns nothing when neither year is set.
 */
export function formatProjectSpan(
  yearStart?: number | null,
  yearEnd?: number | null,
): string | undefined {
  const start = typeof yearStart === 'number' && Number.isFinite(yearStart) ? yearStart : null
  const end = typeof yearEnd === 'number' && Number.isFinite(yearEnd) ? yearEnd : null
  if (start == null && end == null) return undefined
  if (start != null && end == null) return `${start} — currently live`
  if (start == null && end != null) return String(end)
  if (start === end) return String(start)
  return `${start}–${end}`
}

export function formatMonthYear(date: Date) {
  return date.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  })
}
