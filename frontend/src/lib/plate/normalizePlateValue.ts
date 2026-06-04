import type { Value } from '@udecode/plate'

export const EMPTY_PLATE_VALUE: Value = [{ type: 'p', children: [{ text: '' }] }]

const MARK_KEYS = new Set(['bold', 'italic', 'underline', 'strikethrough', 'code'])

const TOP_LEVEL_BLOCK_TYPES = new Set([
  'p',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'ul',
  'ol',
])

const INLINE_BLOCK_TYPES = new Set(['a'])

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Detects a serialized Plate/Slate editor instance saved by mistake. */
export function isEditorSnapshot(value: unknown): boolean {
  if (!isRecord(value)) return false

  if ('pluginList' in value || ('api' in value && 'tf' in value)) return true
  if ('value' in value && Array.isArray(value.value) && 'selection' in value) {
    return true
  }
  if (
    'selection' in value &&
    Array.isArray(value.children) &&
    ('operations' in value || 'history' in value || 'id' in value)
  ) {
    return true
  }

  return false
}

function isTextNode(value: unknown): value is Record<string, unknown> & { text: string } {
  return isRecord(value) && typeof value.text === 'string' && !('type' in value)
}

function isElementNode(value: unknown): value is Record<string, unknown> & {
  type: string
  children: unknown[]
} {
  return (
    isRecord(value) &&
    typeof value.type === 'string' &&
    Array.isArray(value.children)
  )
}

function sanitizeTextNode(node: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = { text: String(node.text ?? '') }

  for (const key of MARK_KEYS) {
    if (node[key] === true) {
      result[key] = true
    }
  }

  return result
}

function flattenToTextChildren(nodes: unknown): Array<Record<string, unknown>> {
  if (!Array.isArray(nodes)) return [{ text: '' }]

  const parts: string[] = []

  const visit = (items: unknown[]) => {
    for (const item of items) {
      if (isTextNode(item)) {
        parts.push(item.text)
      } else if (isElementNode(item)) {
        visit(item.children)
      }
    }
  }

  visit(nodes)
  return [{ text: parts.join('') || '' }]
}

function sanitizeInlineChildren(nodes: unknown): Array<Record<string, unknown>> {
  if (!Array.isArray(nodes)) return [{ text: '' }]

  const inline: Array<Record<string, unknown>> = []

  for (const node of nodes) {
    if (isTextNode(node)) {
      inline.push(sanitizeTextNode(node))
      continue
    }

    if (isElementNode(node) && node.type === 'a') {
      const children = sanitizeInlineChildren(node.children)
      const link: Record<string, unknown> = { type: 'a', children }
      if (typeof node.url === 'string') link.url = node.url
      if (typeof node.target === 'string') link.target = node.target
      inline.push(link)
      continue
    }

    if (isElementNode(node)) {
      inline.push(...flattenToTextChildren(node.children))
    }
  }

  return inline.length > 0 ? inline : [{ text: '' }]
}

function sanitizeListChildren(nodes: unknown): Array<Record<string, unknown>> {
  if (!Array.isArray(nodes)) return [{ type: 'li', children: [{ type: 'lic', children: [{ text: '' }] }] }]

  const items: Array<Record<string, unknown>> = []

  for (const node of nodes) {
    if (isElementNode(node) && node.type === 'li') {
      const licChildren = sanitizeInlineChildren(
        node.children.flatMap((child) => {
          if (isElementNode(child) && child.type === 'lic') {
            return child.children
          }
          return [child]
        })
      )
      items.push({
        type: 'li',
        children: [{ type: 'lic', children: licChildren }],
      })
      continue
    }

    if (isElementNode(node)) {
      items.push({
        type: 'li',
        children: [{ type: 'lic', children: sanitizeInlineChildren(node.children) }],
      })
    } else if (isTextNode(node)) {
      items.push({
        type: 'li',
        children: [{ type: 'lic', children: [sanitizeTextNode(node)] }],
      })
    }
  }

  return items.length > 0
    ? items
    : [{ type: 'li', children: [{ type: 'lic', children: [{ text: '' }] }] }]
}

function sanitizeBlockElement(
  node: Record<string, unknown>
): Array<Record<string, unknown>> {
  const type = node.type as string
  const rawChildren = node.children

  if (type === 'ul' || type === 'ol') {
    return [{ type, children: sanitizeListChildren(rawChildren) }]
  }

  if (TOP_LEVEL_BLOCK_TYPES.has(type)) {
    const inline: Array<Record<string, unknown>> = []
    const hoisted: Array<Record<string, unknown>> = []

    if (Array.isArray(rawChildren)) {
      for (const child of rawChildren) {
        if (isTextNode(child)) {
          inline.push(sanitizeTextNode(child))
        } else if (isElementNode(child) && INLINE_BLOCK_TYPES.has(child.type)) {
          inline.push(...sanitizeInlineChildren([child]))
        } else if (
          isElementNode(child) &&
          (TOP_LEVEL_BLOCK_TYPES.has(child.type) || child.type === 'li' || child.type === 'lic')
        ) {
          hoisted.push(...sanitizeBlockNode(child))
        } else if (isElementNode(child)) {
          inline.push(...flattenToTextChildren(child.children))
        }
      }
    }

    const block = {
      type,
      children: inline.length > 0 ? inline : [{ text: '' }],
    }

    return [block, ...hoisted]
  }

  return [{ type: 'p', children: flattenToTextChildren(rawChildren) }]
}

function sanitizeBlockNode(node: unknown): Array<Record<string, unknown>> {
  if (isTextNode(node)) {
    return [{ type: 'p', children: [sanitizeTextNode(node)] }]
  }

  if (!isElementNode(node)) {
    return []
  }

  const type = node.type

  if (type === 'lic') {
    return [
      {
        type: 'p',
        children: sanitizeInlineChildren(node.children),
      },
    ]
  }

  if (type === 'li') {
    return [
      {
        type: 'ul',
        children: sanitizeListChildren([node]),
      },
    ]
  }

  if (TOP_LEVEL_BLOCK_TYPES.has(type) || type === 'a') {
    return sanitizeBlockElement(node)
  }

  return [{ type: 'p', children: flattenToTextChildren(node.children) }]
}

function sanitizeTopLevelNodes(nodes: unknown): Value {
  if (!Array.isArray(nodes)) return EMPTY_PLATE_VALUE

  const blocks: Array<Record<string, unknown>> = []

  for (const node of nodes) {
    if (isEditorSnapshot(node)) {
      blocks.push(...sanitizeTopLevelNodes(extractDocumentNodes(node)))
      continue
    }

    blocks.push(...sanitizeBlockNode(node))
  }

  const valid = blocks.filter(
    (block) => isElementNode(block) && TOP_LEVEL_BLOCK_TYPES.has(block.type as string)
  ) as Value

  return valid.length > 0 ? valid : EMPTY_PLATE_VALUE
}

function extractDocumentNodes(content: unknown): unknown[] | null {
  if (Array.isArray(content)) return content
  if (!isRecord(content)) return null

  if (Array.isArray(content.value)) return content.value
  if (Array.isArray(content.children)) return content.children

  return null
}

/**
 * Coerce API / corrupted saves into a valid Plate document (top-level block array).
 */
export function normalizePlateValue(content: unknown): Value {
  if (content == null) return EMPTY_PLATE_VALUE

  if (isEditorSnapshot(content)) {
    return sanitizeTopLevelNodes(extractDocumentNodes(content))
  }

  const blocks = extractDocumentNodes(content)
  if (!blocks || blocks.length === 0) return EMPTY_PLATE_VALUE

  if (blocks.length === 1 && isEditorSnapshot(blocks[0])) {
    return sanitizeTopLevelNodes(extractDocumentNodes(blocks[0]))
  }

  return sanitizeTopLevelNodes(blocks)
}
