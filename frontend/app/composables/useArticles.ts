import type { ArticleProps, PaginatedResult } from '#shared/types/article'
import {
  computeStableArticleIndex,
  mapArticleToViewModel,
  type ArticleTocItem,
  type ArticleTone,
  type MappedArticle,
} from '#shared/utils/article-mapper'

export type { ArticleTocItem, ArticleTone, MappedArticle }
export type TocItem = ArticleTocItem

export const useArticles = () => {
  const { locale } = useI18n()

  // Map database article to UI model
  const mapArticle = (article: ArticleProps, index: number, loc: string = locale.value): MappedArticle => {
    return mapArticleToViewModel(article, index, loc)
  }

  // Fetch paginated list
  const getArticlesList = async (options: { page?: number; limit?: number; status?: 'DRAFT' | 'PUBLISHED' } = {}) => {
    const query: Record<string, string | number> = {
      page: options.page ?? 1,
      limit: options.limit ?? 10,
    }
    if (options.status) query.status = options.status

    const { data, error, pending, refresh } = await useFetch<PaginatedResult<ArticleProps>>('/api/articles', {
      query,
    })

    const articles = computed(() => {
      if (!data.value) return []
      return data.value.data.map((item, idx) => mapArticle(item, idx))
    })

    const meta = computed(() => data.value?.meta || { total: 0, page: 1, limit: 10, totalPages: 1 })

    return {
      articles,
      meta,
      pending,
      error,
      refresh,
    }
  }

  // Fetch one article by slug
  const getArticleBySlug = async (slug: string) => {
    const { data, error, pending, refresh } = await useFetch<ArticleProps>(`/api/articles/${slug}`)

    const article = computed(() => {
      if (!data.value) return null
      // We don't have index here, but we can generate one from id hash to keep tone stable
      return mapArticle(data.value, computeStableArticleIndex(data.value.id))
    })

    return {
      article,
      pending,
      error,
      refresh,
    }
  }

  return {
    mapArticle,
    getArticlesList,
    getArticleBySlug,
  }
}
