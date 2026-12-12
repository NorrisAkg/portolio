import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { test } from 'node:test'
import { extractTOC } from '../../../shared/utils/article-mapper.ts'
import {
  parseMarkdown,
  parseInlineMarkdown,
  sanitizeMarkdownHref,
  slugifyHeading,
  stripInlineMarkdown,
} from '../../../shared/utils/markdown.ts'

function collectInlineNodes(inlines) {
  const flat = []
  for (const node of inlines ?? []) {
    flat.push(node)
    if (Array.isArray(node.children)) {
      flat.push(...collectInlineNodes(node.children))
    }
  }
  return flat
}

function collectAllInlines(blocks) {
  const flat = []
  for (const block of blocks) {
    if (Array.isArray(block.children)) {
      flat.push(...collectInlineNodes(block.children))
    }
    if (Array.isArray(block.items)) {
      for (const item of block.items) {
        if (Array.isArray(item)) {
          flat.push(...collectInlineNodes(item))
        } else if (item && Array.isArray(item.children)) {
          flat.push(...collectInlineNodes(item.children))
        }
      }
    }
  }
  return flat
}

test('slugifyHeading and stripInlineMarkdown normalize accents, apostrophes, and inline formatting (S1-03)', () => {
  assert.equal(stripInlineMarkdown('**Étape 1** : *Cadrage* `API` & [Doc](https://nuxt.com)'), 'Étape 1 : Cadrage API & Doc')
  assert.equal(slugifyHeading('Étude & cadrage d\'été !'), 'etude-cadrage-dete')
  assert.equal(slugifyHeading('Étude & cadrage d’été !'), 'etude-cadrage-dete')
})

test('parseMarkdown parses Markdown blocks, inline emphasis/code/links, and ignores headings inside fenced code blocks (S1-03)', () => {
  const md = [
    '## Section Principale',
    '',
    '### Sous-section technique',
    '',
    'Première ligne du paragraphe',
    'seconde ligne avec **gras**, *italique*, `code inline`,',
    '[interne](/projects), [ancre](#sec) et [externe](https://nuxt.com).',
    '',
    '```ts',
    'const answer = 42',
    '## faux titre dans un bloc de code',
    '```',
    '',
    '> Citation importante sur la Clean Architecture',
    '',
    '- Premier élément',
    '- Second élément avec `code`',
    '',
    '1. Première étape',
    '2. Deuxième étape',
  ].join('\n')

  const blocks = parseMarkdown(md)

  const headings = blocks.filter(b => b.type === 'heading')
  assert.equal(headings.length, 2, 'fenced code comment ## must not produce a heading')
  assert.equal(headings[0].depth, 2)
  assert.equal(headings[0].id, 'section-principale')
  assert.equal(headings[1].depth, 3)
  assert.equal(headings[1].id, 'sous-section-technique')

  assert.deepEqual(extractTOC(md), [
    { id: 'section-principale', label: 'Section Principale' },
  ])

  const paragraphs = blocks.filter(b => b.type === 'paragraph')
  assert.equal(paragraphs.length, 1)

  const codeBlocks = blocks.filter(b => b.type === 'code_block' || b.type === 'code')
  assert.equal(codeBlocks.length, 1)
  assert.equal(codeBlocks[0].lang ?? codeBlocks[0].language, 'ts')
  const codeText = codeBlocks[0].code ?? codeBlocks[0].value ?? codeBlocks[0].text ?? ''
  assert.match(codeText, /const answer = 42/)
  assert.match(codeText, /## faux titre dans un bloc de code/)

  const blockquotes = blocks.filter(b => b.type === 'blockquote')
  assert.equal(blockquotes.length, 1)

  const unorderedLists = blocks.filter(b => b.type === 'unordered_list')
  assert.equal(unorderedLists.length, 1)
  assert.equal(unorderedLists[0].items.length, 2)

  const orderedLists = blocks.filter(b => b.type === 'ordered_list')
  assert.equal(orderedLists.length, 1)
  assert.equal(orderedLists[0].items.length, 2)

  const inlines = collectAllInlines(blocks)
  assert.ok(inlines.some(n => n.type === 'strong'), 'expected strong inline node for **gras**')
  assert.ok(inlines.some(n => n.type === 'em' || n.type === 'emphasis'), 'expected em inline node for *italique*')
  assert.ok(
    inlines.some(n => (n.type === 'code' || n.type === 'inline_code') && (n.value === 'code inline' || n.text === 'code inline')),
    'expected inline code node for `code inline`',
  )

  const links = inlines.filter(n => n.type === 'link')
  assert.deepEqual(
    links.map(l => l.href),
    ['/projects', '#sec', 'https://nuxt.com'],
  )
})

test('parseMarkdown heading ids strictly match extractTOC ids including French accents, apostrophes, and duplicate headings (S1-03)', () => {
  const md = [
    '## Étape d\'été : l’architecture & coûts !',
    'Texte introductif.',
    '```md',
    '## Conclusion',
    '```',
    '## Conclusion',
    'Premier bilan.',
    '### Détail intermédiaire',
    '## Conclusion',
    'Second bilan.',
  ].join('\n')

  const toc = extractTOC(md)
  const parsedH2Ids = parseMarkdown(md)
    .filter(node => node.type === 'heading' && node.depth === 2)
    .map(node => node.id)

  assert.deepEqual(toc.map(item => item.id), [
    'etape-dete-larchitecture-couts',
    'conclusion',
    'conclusion-2',
  ])
  assert.deepEqual(parsedH2Ids, toc.map(item => item.id))
})

test('sanitizeMarkdownHref and parseMarkdown neutralize XSS raw HTML and malicious URI schemes (S1-03)', () => {
  const maliciousUrls = [
    'javascript:alert(1)',
    'JaVaScRiPt:alert(1)',
    'java\tscript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'vbscript:msgbox(1)',
    '//evil.example/phish',
  ]
  for (const url of maliciousUrls) {
    assert.equal(sanitizeMarkdownHref(url), null, `Expected sanitizeMarkdownHref to reject ${JSON.stringify(url)}`)
  }

  const safeUrls = [
    'https://example.com',
    'http://example.com',
    'mailto:hello@example.com',
    '/projects',
    '#section',
  ]
  for (const url of safeUrls) {
    assert.equal(sanitizeMarkdownHref(url), url, `Expected sanitizeMarkdownHref to allow ${url}`)
  }

  const xssMd = [
    '<script>alert(\'xss\')</script>',
    '',
    'Texte avec <img src="x" onerror="alert(1)"> et [Piège](javascript:alert(1)) plus [Sûr](https://example.com).',
  ].join('\n')

  const blocks = parseMarkdown(xssMd)
  for (const block of blocks) {
    assert.notEqual(block.type, 'html', 'Raw HTML block nodes must never be emitted')
    assert.notEqual(block.type, 'raw_html', 'Raw HTML block nodes must never be emitted')
  }

  const inlines = collectAllInlines(blocks)
  for (const node of inlines) {
    assert.notEqual(node.type, 'html', 'Raw HTML inline nodes must never be emitted')
    assert.notEqual(node.type, 'raw_html', 'Raw HTML inline nodes must never be emitted')
    if (node.type === 'link') {
      assert.doesNotMatch(node.href, /^javascript:/i, 'Dangerous javascript: href must never be emitted on link nodes')
      assert.equal(node.href, 'https://example.com')
    }
  }

  const combinedText = inlines
    .filter(n => n.type === 'text')
    .map(n => n.value ?? n.text ?? '')
    .join(' ')
  assert.ok(combinedText.includes('<script>alert(\'xss\')</script>'), 'Raw <script> tag must remain plain text')
  assert.ok(combinedText.includes('<img src="x" onerror="alert(1)">'), 'Raw <img> tag must remain plain text')
})

test('heading anchors are unique even when a natural slug matches a generated suffix', () => {
  for (const titles of [
    ['Aperçu', 'Aperçu', 'Aperçu 2'],
    ['Aperçu', 'Aperçu 2', 'Aperçu'],
  ]) {
    const markdown = [...titles.map(title => `## ${title}`), '### Aperçu'].join('\n')
    const headingIds = parseMarkdown(markdown).map(heading => heading.id)
    assert.equal(new Set(headingIds).size, headingIds.length)
    assert.deepEqual(extractTOC(markdown).map(item => item.id), headingIds.slice(0, 3))
  }
})

test('links preserve balanced and escaped parentheses and headings use their visible labels', () => {
  const href = 'https://example.com/guide_(vue_(nuxt))'
  for (const destination of [href, String.raw`https://example.com/guide_\(vue_\(nuxt\)\)`]) {
    const link = `[Guide](${destination})`
    assert.deepEqual(parseInlineMarkdown(`${link}.`), [
      { type: 'link', href, children: [{ type: 'text', value: 'Guide' }] },
      { type: 'text', value: '.' },
    ])
    assert.deepEqual(extractTOC(`## ${link}`), [{ id: 'guide', label: 'Guide' }])
  }

  const unfinished = '[Guide](https://example.com/guide_(vue)'
  assert.deepEqual(parseInlineMarkdown(unfinished), [{ type: 'text', value: unfinished }])
})

test('each ordered list keeps the number of its first item, including zero', () => {
  const markdown = '3. Troisième étape\n4. Dernière étape\n\n0. Introduction\n1. Début'
  const lists = parseMarkdown(markdown)
  assert.deepEqual(lists.map(list => [list.type, list.start, list.items.length]), [
    ['ordered_list', 3, 2],
    ['ordered_list', 0, 2],
  ])
})

test('MDC.vue exists and renders structured AST without any v-html or DOM HTML injection sink (S1-03)', () => {
  const mdcPath = resolve(import.meta.dirname, '../../app/components/ui/MDC.vue')
  assert.equal(existsSync(mdcPath), true, 'Expected frontend/app/components/ui/MDC.vue to exist')

  const source = readFileSync(mdcPath, 'utf8')
  assert.doesNotMatch(source, /\bv-html\b/, 'MDC.vue must never use v-html')
  assert.doesNotMatch(source, /\binnerHTML\b/, 'MDC.vue must never use innerHTML')
  assert.doesNotMatch(source, /\bouterHTML\b/, 'MDC.vue must never use outerHTML')
  assert.doesNotMatch(source, /\binsertAdjacentHTML\b/, 'MDC.vue must never use insertAdjacentHTML')
})
