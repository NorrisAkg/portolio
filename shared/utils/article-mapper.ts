import type { ArticleProps } from '../types/article'

export type ArticleTone = 'warm' | 'cool' | 'navy'

export interface ArticleTocItem {
  id: string
  label: string
}

export interface MappedArticle {
  id: string
  idx: number
  slug: string
  tag: string
  tone: ArticleTone
  date: string
  read: string
  title: string
  excerpt: string
  cover: string
  toc: ArticleTocItem[]
  content: string
}

const ARTICLE_TONES: readonly ArticleTone[] = ['warm', 'cool', 'navy']

export function formatArticleDate(dateStr: string | null, loc: string): string {
  if (!dateStr) return ''
  const date = new Date(dateStr)
  return date.toLocaleDateString(loc === 'fr' ? 'fr-FR' : 'en-US', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

export function calculateReadTime(content: string, loc: string): string {
  const trimmed = content.trim()
  const words = trimmed ? trimmed.split(/\s+/).length : 0
  const minutes = Math.max(1, Math.ceil(words / 200))
  return loc === 'fr' ? `${minutes} min` : `${minutes} min read`
}

export function getArticleTag(slug: string, loc: string): string {
  const s = slug.toLowerCase()
  if (s.includes('blockchain') || s.includes('estimate') || s.includes('brief')) {
    return loc === 'fr' ? 'STRATÉGIE' : 'STRATEGY'
  }
  if (s.includes('react') || s.includes('nuxt')) {
    return 'TECH'
  }
  return loc === 'fr' ? 'GÉNÉRAL' : 'GENERAL'
}

export function extractTOC(content: string): ArticleTocItem[] {
  const headings: ArticleTocItem[] = []
  const lines = content.split('\n')
  for (const line of lines) {
    const match = line.match(/^##\s+(.+)$/)
    if (match) {
      const label = (match[1] || '').trim()
      const id = label
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/['’]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '')
      headings.push({ id, label })
    }
  }
  return headings
}

export function computeStableArticleIndex(id: string): number {
  return id.split('').reduce((sum, char) => sum + char.charCodeAt(0), 0)
}

export function mapArticleToViewModel(
  article: ArticleProps,
  index: number,
  loc: string,
): MappedArticle {
  const translation = article.translations.find(t => t.locale === loc) || article.translations[0]

  const title = translation?.title || ''
  const slug = translation?.slug || article.id
  const excerpt = translation?.description || ''
  const content = translation?.content || ''

  const tone = ARTICLE_TONES[index % ARTICLE_TONES.length] ?? 'warm'

  return {
    id: article.id,
    idx: index,
    slug,
    tag: getArticleTag(slug, loc),
    tone,
    date: formatArticleDate(article.publishedAt || article.createdAt, loc),
    read: calculateReadTime(content, loc),
    title,
    excerpt,
    cover: article.image || 'seed-article-1.PNG',
    toc: extractTOC(content),
    content,
  }
}
