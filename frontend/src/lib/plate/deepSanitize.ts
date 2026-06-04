import { isEditorSnapshot } from '@/lib/plate/normalizePlateValue'

const EMPTY_CONTENT = [{ type: 'p', children: [{ text: '' }] }]

const BLOCK_TYPES = [
  'p',
  'h1',
  'h2',
  'h3',
  'ul',
  'ol',
  'li',
  'lic',
  'blockquote',
]

const TOP_LEVEL_BLOCK_TYPES = new Set(['p', 'h1', 'h2', 'h3', 'ul', 'ol', 'blockquote'])

function coerceToArray(content: unknown): any[] {
  if (content == null) return []
  if (Array.isArray(content)) return content
  if (isEditorSnapshot(content)) {
    const record = content as Record<string, unknown>
    if (Array.isArray(record.value)) return record.value as any[]
    if (Array.isArray(record.children)) return record.children as any[]
  }
  if (typeof content === 'object' && Array.isArray((content as any).children)) {
    return (content as any).children
  }
  return []
}

function sanitizeTextNode(node: any): any {
  if (typeof node === 'string') return { text: node }
  if (node?.text !== undefined) {
    return {
      text: String(node.text || ''),
      ...(node.bold ? { bold: true } : {}),
      ...(node.italic ? { italic: true } : {}),
      ...(node.underline ? { underline: true } : {}),
    }
  }
  return { text: '' }
}

function extractTexts(node: any): any[] {
  if (!node) return [{ text: '' }]
  if (node.text !== undefined) return [sanitizeTextNode(node)]
  if (!node.children) return [{ text: '' }]
  const results: any[] = []
  for (const child of node.children) {
    results.push(...extractTexts(child))
  }
  return results.length > 0 ? results : [{ text: '' }]
}

function sanitizeChildren(children: any[]): any[] {
  if (!children || !Array.isArray(children)) return [{ text: '' }]
  const result: any[] = []
  for (const child of children) {
    if (!child) continue
    if (child.text !== undefined) {
      result.push(sanitizeTextNode(child))
    } else if (child.type === 'a' && child.url) {
      const linkChildren = (child.children || [])
        .filter((c: any) => c?.text !== undefined || typeof c === 'string')
        .map(sanitizeTextNode)
      if (linkChildren.length > 0) {
        result.push({
          type: 'a',
          url: child.url,
          ...(child.target ? { target: child.target } : {}),
          children: linkChildren,
        })
      }
    } else if (BLOCK_TYPES.includes(child.type)) {
      const texts = extractTexts(child)
      result.push(...texts)
    }
  }
  return result.length > 0 ? result : [{ text: '' }]
}

function sanitizeBlock(node: any): any {
  const type = node.type || 'p'
  if (!BLOCK_TYPES.includes(type)) {
    return { type: 'p', children: sanitizeChildren(node.children || []) }
  }
  if (type === 'ul' || type === 'ol') {
    const listItems = (node.children || []).map((li: any) => ({
      type: 'li',
      children: [
        {
          type: 'lic',
          children: sanitizeChildren(
            li.children?.flatMap((lic: any) =>
              lic?.type === 'lic' ? lic.children || [] : [lic]
            ) || []
          ),
        },
      ],
    }))
    return {
      type,
      children:
        listItems.length > 0
          ? listItems
          : [
              {
                type: 'li',
                children: [{ type: 'lic', children: [{ text: '' }] }],
              },
            ],
    }
  }
  return { type, children: sanitizeChildren(node.children || []) }
}

/** Hoist block nodes wrongly nested inside a single heading/paragraph. */
function flattenTopLevel(content: any[]): any[] {
  const flattened: any[] = []

  for (const node of content) {
    if (!node) continue

    if (!node.type || !TOP_LEVEL_BLOCK_TYPES.has(node.type)) {
      if (node.text !== undefined) {
        flattened.push({ type: 'p', children: [sanitizeTextNode(node)] })
      }
      continue
    }

    const children = node.children
    if (!Array.isArray(children)) {
      flattened.push(sanitizeBlock(node))
      continue
    }

    const nestedBlocks = children.filter(
      (child: any) => child?.type && TOP_LEVEL_BLOCK_TYPES.has(child.type)
    )

    if (nestedBlocks.length > 0) {
      const inlineChildren = sanitizeChildren(
        children.filter(
          (child: any) =>
            !child?.type || !TOP_LEVEL_BLOCK_TYPES.has(child.type)
        )
      )
      if (inlineChildren.some((c) => c.text !== '' || c.type === 'a')) {
        flattened.push({ type: node.type, children: inlineChildren })
      }
      for (const block of nestedBlocks) {
        flattened.push(sanitizeBlock(block))
      }
    } else {
      flattened.push(sanitizeBlock(node))
    }
  }

  return flattened
}

/**
 * Deep sanitizer for Plate content from DB / paste — flat top-level blocks only.
 */
export function deepSanitize(content: unknown): any[] {
  const array = coerceToArray(content)

  if (!array || array.length === 0) {
    return EMPTY_CONTENT
  }

  const flattened = flattenTopLevel(array)
  const result: any[] = []

  for (const node of flattened) {
    if (!node) continue
    if (BLOCK_TYPES.includes(node.type)) {
      result.push(sanitizeBlock(node))
    } else if (node.text !== undefined) {
      result.push({ type: 'p', children: [sanitizeTextNode(node)] })
    } else {
      result.push({ type: 'p', children: [{ text: '' }] })
    }
  }

  return result.length > 0 ? result : EMPTY_CONTENT
}
