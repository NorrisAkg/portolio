export type MarkdownInlineNode =
  | { type: 'text'; value: string }
  | { type: 'strong'; children: MarkdownInlineNode[] }
  | { type: 'em'; children: MarkdownInlineNode[] }
  | { type: 'code'; value: string }
  | { type: 'link'; href: string; children: MarkdownInlineNode[] }

export type MarkdownBlockNode =
  | { type: 'heading'; depth: 1 | 2 | 3 | 4 | 5 | 6; id: string; text: string; children: MarkdownInlineNode[] }
  | { type: 'paragraph'; children: MarkdownInlineNode[] }
  | { type: 'code_block'; lang: string; code: string }
  | { type: 'blockquote'; children: MarkdownInlineNode[] }
  | { type: 'unordered_list'; items: MarkdownInlineNode[][] }
  | { type: 'ordered_list'; start: number; items: MarkdownInlineNode[][] }

function inlineText(nodes: MarkdownInlineNode[]): string {
  return nodes.map(node => 'value' in node ? node.value : inlineText(node.children)).join('')
}

export function stripInlineMarkdown(input: string): string {
  return inlineText(parseInlineMarkdown(input))
}

function slugifyText(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

export function slugifyHeading(text: string): string {
  return slugifyText(stripInlineMarkdown(text))
}

export function sanitizeMarkdownHref(rawHref: string): string | null {
  const trimmed = rawHref.trim()
  if (!trimmed) return null

  // Reject any ASCII control characters (0x00-0x1F, 0x7F), including \t, \r, \n
  for (let i = 0; i < trimmed.length; i++) {
    const code = trimmed.charCodeAt(i)
    if (code <= 0x1f || code === 0x7f) {
      return null
    }
  }

  // Reject protocol-relative URLs (//evil.example/phish) or backslash bypasses
  if (trimmed.startsWith('//') || trimmed.startsWith('\\\\') || trimmed.startsWith('/\\')) {
    return null
  }

  // Anchor links
  if (trimmed.startsWith('#')) {
    return trimmed
  }

  // Root-relative internal paths
  if (trimmed.startsWith('/')) {
    return trimmed
  }

  // Explicit schemes: only allow http:, https:, mailto:
  const lower = trimmed.toLowerCase()
  if (
    lower.startsWith('https://')
    || lower.startsWith('http://')
    || lower.startsWith('mailto:')
  ) {
    return trimmed
  }

  // Reject any other scheme or malformed URL
  return null
}

function appendTextNode(nodes: MarkdownInlineNode[], text: string): void {
  if (!text) return
  const last = nodes[nodes.length - 1]
  if (last && last.type === 'text') {
    last.value += text
  } else {
    nodes.push({ type: 'text', value: text })
  }
}

function findLinkEnd(input: string, hrefStart: number): number {
  let depth = 0
  for (let index = hrefStart; index < input.length; index++) {
    const char = input[index]
    if (char === '\\' && /[()\\]/.test(input[index + 1] ?? '')) {
      index += 1
    } else if (char === '(') {
      depth += 1
    } else if (char === ')') {
      if (depth === 0) return index
      depth -= 1
    }
  }
  return -1
}

export function parseInlineMarkdown(input: string): MarkdownInlineNode[] {
  const nodes: MarkdownInlineNode[] = []
  let i = 0

  while (i < input.length) {
    // 1. Inline code: `...`
    if (input[i] === '`') {
      const closeIdx = input.indexOf('`', i + 1)
      if (closeIdx !== -1 && closeIdx > i + 1) {
        nodes.push({ type: 'code', value: input.slice(i + 1, closeIdx) })
        i = closeIdx + 1
        continue
      }
    }

    // 2. Strong: **...**
    if (input[i] === '*' && input[i + 1] === '*') {
      const closeIdx = input.indexOf('**', i + 2)
      if (closeIdx !== -1 && closeIdx > i + 2) {
        nodes.push({
          type: 'strong',
          children: parseInlineMarkdown(input.slice(i + 2, closeIdx)),
        })
        i = closeIdx + 2
        continue
      }
    }

    // 3. Emphasis: *...*
    if (input[i] === '*' && input[i + 1] !== '*') {
      const closeIdx = input.indexOf('*', i + 1)
      if (closeIdx !== -1 && closeIdx > i + 1) {
        nodes.push({
          type: 'em',
          children: parseInlineMarkdown(input.slice(i + 1, closeIdx)),
        })
        i = closeIdx + 1
        continue
      }
    }

    // 4. Link: [label](href)
    if (input[i] === '[') {
      const closeBracket = input.indexOf(']', i + 1)
      if (closeBracket !== -1 && input[closeBracket + 1] === '(') {
        const closeParen = findLinkEnd(input, closeBracket + 2)
        if (closeParen !== -1) {
          const rawLabel = input.slice(i + 1, closeBracket)
          const rawHref = input.slice(closeBracket + 2, closeParen).replace(/\\([()\\])/g, '$1')
          const safeHref = sanitizeMarkdownHref(rawHref)
          const labelChildren = parseInlineMarkdown(rawLabel)

          if (safeHref !== null) {
            nodes.push({
              type: 'link',
              href: safeHref,
              children: labelChildren,
            })
          } else {
            for (const child of labelChildren) {
              if (child.type === 'text') {
                appendTextNode(nodes, child.value)
              } else {
                nodes.push(child)
              }
            }
          }
          i = closeParen + 1
          continue
        }
      }
    }

    // Fallback: accumulate single character as plain text (keeps raw HTML inert)
    appendTextNode(nodes, input[i] ?? '')
    i += 1
  }

  return nodes
}

function nextUniqueHeadingId(baseId: string, usedIds: Set<string>, nextSuffixes: Map<string, number>): string {
  const base = baseId || 'section'
  let id = base
  if (usedIds.has(id)) {
    let suffix = nextSuffixes.get(base) ?? 2
    do {
      id = `${base}-${suffix}`
      suffix += 1
    } while (usedIds.has(id))
    nextSuffixes.set(base, suffix)
  }
  usedIds.add(id)
  return id
}

const orderedListItem = /^(\d+)\.\s+(.+)$/

function isBlockStarter(line: string): boolean {
  const trimmed = line.trim()
  if (!trimmed) return true
  if (/^`{3,}/.test(trimmed)) return true
  if (/^#{1,6}\s+/.test(trimmed)) return true
  if (/^>\s?/.test(trimmed)) return true
  if (/^[-*]\s+/.test(trimmed)) return true
  if (orderedListItem.test(trimmed)) return true
  return false
}

export function parseMarkdown(markdown: string): MarkdownBlockNode[] {
  if (!markdown) return []

  const lines = markdown.replace(/\r\n?/g, '\n').split('\n')
  const blocks: MarkdownBlockNode[] = []
  const usedHeadingIds = new Set<string>()
  const nextHeadingSuffixes = new Map<string, number>()

  let idx = 0
  while (idx < lines.length) {
    const rawLine = lines[idx] ?? ''
    const trimmed = rawLine.trim()

    // Empty line
    if (!trimmed) {
      idx += 1
      continue
    }

    // Fenced code block: ```lang
    const fenceMatch = trimmed.match(/^(`{3,})([\w-]*)\s*$/)
    if (fenceMatch) {
      const fence = fenceMatch[1] ?? '```'
      const lang = fenceMatch[2] ?? ''
      const codeLines: string[] = []
      idx += 1
      while (idx < lines.length) {
        const candidate = lines[idx] ?? ''
        if (candidate.trim().startsWith(fence)) {
          idx += 1
          break
        }
        codeLines.push(candidate)
        idx += 1
      }
      blocks.push({
        type: 'code_block',
        lang,
        code: codeLines.join('\n'),
      })
      continue
    }

    // Heading: # .. ######
    const headingMatch = trimmed.match(/^(#{1,6})\s+(.+)$/)
    if (headingMatch) {
      const hashes = headingMatch[1] ?? '##'
      const rawText = (headingMatch[2] ?? '').trim()
      const depth = Math.min(6, Math.max(1, hashes.length)) as 1 | 2 | 3 | 4 | 5 | 6
      const children = parseInlineMarkdown(rawText)
      const text = inlineText(children).trim()
      const id = nextUniqueHeadingId(slugifyText(text), usedHeadingIds, nextHeadingSuffixes)
      blocks.push({
        type: 'heading',
        depth,
        id,
        text,
        children,
      })
      idx += 1
      continue
    }

    // Blockquote: > ...
    if (/^>\s?/.test(trimmed)) {
      const quoteLines: string[] = []
      while (idx < lines.length) {
        const currentTrimmed = (lines[idx] ?? '').trim()
        const quoteMatch = currentTrimmed.match(/^>\s?(.*)$/)
        if (!quoteMatch) break
        quoteLines.push(quoteMatch[1] ?? '')
        idx += 1
      }
      blocks.push({
        type: 'blockquote',
        children: parseInlineMarkdown(quoteLines.join(' ').trim()),
      })
      continue
    }

    // Unordered list: - item or * item
    if (/^[-*]\s+/.test(trimmed)) {
      const items: MarkdownInlineNode[][] = []
      while (idx < lines.length) {
        const currentTrimmed = (lines[idx] ?? '').trim()
        const itemMatch = currentTrimmed.match(/^[-*]\s+(.+)$/)
        if (!itemMatch) break
        items.push(parseInlineMarkdown((itemMatch[1] ?? '').trim()))
        idx += 1
      }
      blocks.push({
        type: 'unordered_list',
        items,
      })
      continue
    }

    // Ordered list: 1. item
    const firstOrderedItem = trimmed.match(orderedListItem)
    if (firstOrderedItem) {
      const start = Number(firstOrderedItem[1])
      const items: MarkdownInlineNode[][] = []
      while (idx < lines.length) {
        const currentTrimmed = (lines[idx] ?? '').trim()
        const itemMatch = currentTrimmed.match(orderedListItem)
        if (!itemMatch) break
        items.push(parseInlineMarkdown((itemMatch[2] ?? '').trim()))
        idx += 1
      }
      blocks.push({
        type: 'ordered_list',
        start: start <= 2_147_483_647 ? start : 1,
        items,
      })
      continue
    }

    // Paragraph: consecutive non-empty lines until next block starter
    const paragraphLines: string[] = [trimmed]
    idx += 1
    while (idx < lines.length) {
      const nextLine = lines[idx] ?? ''
      if (isBlockStarter(nextLine)) break
      paragraphLines.push(nextLine.trim())
      idx += 1
    }
    blocks.push({
      type: 'paragraph',
      children: parseInlineMarkdown(paragraphLines.join(' ')),
    })
  }

  return blocks
}
