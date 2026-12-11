<script setup lang="ts">
defineProps<{
  open: boolean
  lang: string
  isDark: boolean
}>()
defineEmits<{
  close: []
  toggleDark: []
  toggleLang: []
}>()

const route = useRoute()
const localePath = useLocalePath()

const navLinks = computed(() => [
  { id: 'home', num: '01', to: '/', labelFr: 'Accueil', labelEn: 'Home' },
  { id: 'projects', num: '02', to: '/projects', labelFr: 'Projets', labelEn: 'Projects' },
  { id: 'blog', num: '03', to: '/blog', labelFr: 'Journal', labelEn: 'Journal' },
  { id: 'contact', num: '04', to: '#contact', labelFr: 'Contact', labelEn: 'Contact' },
])

const isActive = (to: string) => {
  if (to === '/') return route.path === localePath('/')
  if (to.startsWith('#')) return false
  return route.path.startsWith(localePath(to))
}
</script>

<template>
  <div
    role="dialog"
    aria-modal="true"
    aria-label="Menu de navigation mobile"
    class="fixed inset-0 z-50 flex flex-col justify-between bg-white dark:bg-dark-surface transition-transform duration-[220ms] ease-[cubic-bezier(0.2,0,0,1)] overflow-y-auto"
    :class="open ? 'translate-y-0' : '-translate-y-full pointer-events-none'"
  >
    <!-- Top Bar -->
    <div class="border-b border-border dark:border-dark-outline">
      <div class="px-5 h-[68px] flex items-center justify-between gap-2">
        <div class="flex items-center gap-2.5">
          <span class="w-9 h-9 rounded bg-navy text-white border border-navy dark:bg-dark-container dark:text-dark-strong dark:border-navy-outline font-['Montserrat'] font-semibold text-[15px] flex items-center justify-center shrink-0">
            N.A.
          </span>
          <span class="font-['Montserrat'] font-semibold text-[13px] text-navy dark:text-dark-strong">
            Norris Akogbede
          </span>
        </div>

        <button
          type="button"
          aria-label="Fermer le menu"
          class="inline-flex items-center justify-center w-[44px] h-[44px] rounded border border-border dark:border-dark-outline bg-white dark:bg-dark-surface text-navy dark:text-dark-strong hover:bg-sidebar dark:hover:bg-dark-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange"
          @click="$emit('close')"
        >
          <AppIcon name="close" class="w-5 h-5" />
        </button>
      </div>
    </div>

    <!-- Main Navigation & Settings -->
    <div class="px-5 py-8 flex-1 flex flex-col justify-between gap-8">
      <div class="flex flex-col gap-6">
        <div class="flex items-center justify-between gap-2">
          <span class="font-['JetBrains_Mono'] text-xs text-muted dark:text-dark-muted">
            {{ $t('common.navSectionLabel') }}
          </span>
          <span
            role="status"
            class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-border dark:border-dark-outline bg-sidebar dark:bg-dark-container"
          >
            <span class="w-2 h-2 rounded-full bg-green shrink-0" aria-hidden="true" />
            <span class="text-[13px] font-medium text-navy dark:text-dark-strong">{{ $t('common.status') }}</span>
          </span>
        </div>

        <nav aria-label="Menu plein écran" class="flex flex-col border-t border-border dark:border-dark-outline">
          <template v-for="link in navLinks" :key="link.id">
            <a
              v-if="link.to.startsWith('#')"
              :href="link.to"
              class="group min-h-[64px] flex items-center justify-between border-b border-border dark:border-dark-outline py-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange"
              @click="$emit('close')"
            >
              <span class="flex items-center gap-4">
                <span class="font-['JetBrains_Mono'] text-xs text-muted dark:text-dark-muted">{{ link.num }}</span>
                <span class="font-['Montserrat'] font-semibold text-2xl text-navy dark:text-dark-strong">
                  {{ lang === 'fr' ? link.labelFr : link.labelEn }}
                </span>
              </span>
              <AppIcon
                name="arrow"
                class="w-5 h-5 text-muted dark:text-dark-muted transition-transform duration-[120ms] ease-out group-hover:translate-x-1"
              />
            </a>
            <NuxtLink
              v-else
              :to="localePath(link.to)"
              :aria-current="isActive(link.to) ? 'page' : undefined"
              class="group min-h-[64px] flex items-center justify-between border-b border-border dark:border-dark-outline py-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange"
              @click="$emit('close')"
            >
              <span class="flex items-center gap-4">
                <span
                  class="font-['JetBrains_Mono'] text-xs"
                  :class="isActive(link.to)
                    ? 'px-1.5 py-0.5 rounded bg-orange-tint dark:bg-dark-accent-bg text-navy dark:text-orange'
                    : 'text-muted dark:text-dark-muted'"
                >
                  {{ link.num }}
                </span>
                <span class="font-['Montserrat'] font-semibold text-2xl text-navy dark:text-dark-strong">
                  {{ lang === 'fr' ? link.labelFr : link.labelEn }}
                </span>
              </span>
              <AppIcon
                name="arrow"
                class="w-5 h-5 transition-transform duration-[120ms] ease-out group-hover:translate-x-1"
                :class="isActive(link.to) ? 'text-navy dark:text-orange' : 'text-muted dark:text-dark-muted'"
              />
            </NuxtLink>
          </template>
        </nav>
      </div>

      <!-- Language + Theme + Primary CTA -->
      <div class="flex flex-col gap-6">
        <div class="grid grid-cols-2 gap-2.5">
          <div class="flex flex-col gap-1.5">
            <span class="font-['JetBrains_Mono'] text-xs text-muted dark:text-dark-muted">{{ $t('common.langLabel') }}</span>
            <div
              class="grid grid-cols-2 rounded border border-border dark:border-dark-outline bg-sidebar dark:bg-dark-container p-1"
              role="group"
              aria-label="Choix de la langue"
            >
              <button
                type="button"
                :aria-pressed="lang === 'fr'"
                class="min-h-[36px] rounded-sm font-['JetBrains_Mono'] text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange"
                :class="lang === 'fr'
                  ? 'bg-white dark:bg-dark-surface text-navy dark:text-dark-strong'
                  : 'text-muted dark:text-dark-muted'"
                @click="lang !== 'fr' && $emit('toggleLang')"
              >
                FR
              </button>
              <button
                type="button"
                :aria-pressed="lang === 'en'"
                class="min-h-[36px] rounded-sm font-['JetBrains_Mono'] text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange"
                :class="lang === 'en'
                  ? 'bg-white dark:bg-dark-surface text-navy dark:text-dark-strong'
                  : 'text-muted dark:text-dark-muted'"
                @click="lang !== 'en' && $emit('toggleLang')"
              >
                EN
              </button>
            </div>
          </div>

          <div class="flex flex-col gap-1.5">
            <span class="font-['JetBrains_Mono'] text-xs text-muted dark:text-dark-muted">{{ $t('common.themeSectionLabel') }}</span>
            <button
              type="button"
              class="min-h-[44px] flex items-center justify-center gap-2 px-3 rounded border border-border dark:border-dark-outline bg-sidebar dark:bg-dark-container text-navy dark:text-dark-strong text-[13px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange"
              @click="$emit('toggleDark')"
            >
              <AppIcon :name="isDark ? 'sun' : 'moon'" class="w-4 h-4" />
              <span>{{ $t('common.themeLabel') }}</span>
            </button>
          </div>
        </div>

        <a
          href="#contact"
          class="inline-flex items-center justify-center min-h-[48px] w-full px-6 py-2 rounded bg-navy dark:bg-orange text-white dark:text-dark-surface font-semibold text-[15px] transition-all duration-[120ms] ease-out active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange"
          @click="$emit('close')"
        >
          {{ $t('home.ctaPrimary') }}
        </a>
      </div>
    </div>

    <!-- Footer Metadata -->
    <div class="border-t border-border dark:border-dark-outline px-5 py-4 flex items-center justify-between">
      <span class="font-['JetBrains_Mono'] text-xs text-muted dark:text-dark-muted">{{ $t('common.footTag') }}</span>
      <span class="font-['JetBrains_Mono'] text-xs text-muted dark:text-dark-muted">© 2026</span>
    </div>
  </div>
</template>
