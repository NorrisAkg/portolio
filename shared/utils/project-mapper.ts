import type { ProjectProps, TechnologyProps } from '../types/project'

export type ProjectTone = 'warm' | 'cool' | 'navy'

export interface MappedProject {
  id: string
  name: string
  year: string
  dur: string
  problem: string
  bullets: [string, string][]
  tone: ProjectTone
  label?: string
  githubUrl?: string | null
  liveUrl?: string | null
  slug: string
  featured: boolean
  status: 'DRAFT' | 'PUBLISHED'
  publishedAt?: string | null
}

export function formatProjectTechString(technologies?: TechnologyProps[]): string {
  return technologies?.map(t => t.name).join(' · ') || 'Web'
}

export function mapProjectToViewModel(p: ProjectProps, loc: string): MappedProject {
  const trans = p.translations.find(t => t.locale === loc) || p.translations[0] || {
    title: '',
    slug: '',
    description: '',
    outcome: '',
    durationLabel: '',
  }

  const techString = formatProjectTechString(p.technologies)

  return {
    id: p.id,
    name: trans.title,
    year: p.year,
    dur: p.dur,
    problem: trans.description,
    bullets: [
      ['TECH', techString],
      ['OUTCOME', trans.outcome],
      ['DURATION', trans.durationLabel],
    ],
    tone: p.tone || 'cool',
    label: p.image || undefined,
    githubUrl: p.githubUrl,
    liveUrl: p.liveUrl,
    slug: trans.slug,
    featured: p.featured,
    status: p.status || 'DRAFT',
    publishedAt: p.publishedAt,
  }
}
