import type { ProjectProps } from '#shared/types/project'
import {
  mapProjectToViewModel,
  type MappedProject,
  type ProjectTone,
} from '#shared/utils/project-mapper'

export type { MappedProject, ProjectTone }

export const useProjects = () => {
  const { locale } = useI18n()

  const mapProject = (p: ProjectProps): MappedProject => {
    return mapProjectToViewModel(p, locale.value)
  }

  const getProjectsList = async (options: { featured?: boolean; status?: 'PUBLISHED' | 'DRAFT' | 'ALL' } = {}) => {
    const { data, error, pending, refresh } = await useFetch<ProjectProps[]>('/api/projects', {
      query: options,
    })

    const projects = computed(() => {
      if (!data.value) return []
      return data.value.map(p => mapProject(p))
    })

    return {
      projects,
      pending,
      error,
      refresh,
    }
  }

  return {
    mapProject,
    getProjectsList,
  }
}
