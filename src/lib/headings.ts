export type PostHeading = { id: string; text: string; depth: number }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function spanText(children: unknown): string {
  if (!Array.isArray(children)) return ''
  return children
    .map((child) => (isRecord(child) && typeof child.text === 'string' ? child.text : ''))
    .join('')
    .replace(/\s+/g, ' ')
    .trim()
}

function slug(text: string): string {
  const base = text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return base || 'section'
}

function uniqueId(text: string, seen: Map<string, number>): string {
  const base = slug(text)
  const count = seen.get(base) ?? 0
  seen.set(base, count + 1)
  return count === 0 ? base : `${base}-${count + 1}`
}

const HEADING_STYLES = new Set(['h2', 'h3', 'h4'])

/** Copy body blocks, stamp a stable id on h2–h4, and return the outline. */
export function splitHeadings(content: unknown): { value: unknown[]; headings: PostHeading[] } {
  const blocks = Array.isArray(content) ? content : []
  const seen = new Map<string, number>()
  const headings: PostHeading[] = []
  const value = blocks.map((block) => {
    if (!isRecord(block) || block._type !== 'block') return block
    const style = typeof block.style === 'string' ? block.style : ''
    if (!HEADING_STYLES.has(style)) return block
    const text = spanText(block.children)
    if (!text) return block
    const id = uniqueId(text, seen)
    headings.push({ id, text, depth: Number(style.slice(1)) })
    return { ...block, _headingId: id }
  })
  return { value, headings }
}
