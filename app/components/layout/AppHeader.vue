<script setup lang="ts">
defineProps<{
  isDark: boolean
  lang: string
}>()
defineEmits<{
  toggleDark: []
  toggleLang: []
  openMenu: []
}>()

const route = useRoute()
const localePath = useLocalePath()
</script>

<template>
  <header
    class="sticky top-0 z-40 h-[72px] max-sm:h-[68px] border-b border-border dark:border-dark-outline bg-white dark:bg-dark-surface"
  >
    <div class="max-w-[1160px] h-full mx-auto px-6 max-sm:px-5 flex items-center justify-between gap-6">
      <!-- Brand (clean, without subtitle; neutral monogram in dark mode) -->
      <NuxtLink
        :to="localePath('/')"
        class="flex items-center gap-3 min-h-[44px] rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange"
        title="Norris Akogbede"
      >
        <span
          class="w-10 h-10 max-sm:w-9 max-sm:h-9 rounded bg-navy text-white border border-navy dark:bg-dark-container dark:text-dark-strong dark:border-navy-outline font-['Montserrat'] font-semibold text-base max-sm:text-[15px] flex items-center justify-center shrink-0"
        >
          N.A.
        </span>
        <span class="font-['Montserrat'] font-semibold text-[15px] max-sm:text-[13px] text-navy dark:text-dark-strong leading-tight whitespace-nowrap">
          Norris Akogbede
        </span>
      </NuxtLink>

      <!-- Primary Navigation (desktop) -->
      <nav aria-label="Navigation principale" class="flex items-center gap-8 max-md:hidden">
        <NuxtLink
          :to="localePath('/')"
          :aria-current="route.path === localePath('/') ? 'page' : undefined"
          class="inline-flex items-center min-h-[44px] text-[13px] font-medium transition-colors duration-[120ms] ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange rounded"
          :class="route.path === localePath('/')
            ? 'text-navy dark:text-dark-strong border-b-2 border-orange rounded-none'
            : 'text-muted dark:text-dark-muted hover:text-navy dark:hover:text-dark-strong'"
        >
          {{ $t('nav.home') }}
        </NuxtLink>
        <NuxtLink
          :to="localePath('/projects')"
          :aria-current="route.path.startsWith(localePath('/projects')) ? 'page' : undefined"
          class="inline-flex items-center min-h-[44px] text-[13px] font-medium transition-colors duration-[120ms] ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange rounded"
          :class="route.path.startsWith(localePath('/projects'))
            ? 'text-navy dark:text-dark-strong border-b-2 border-orange rounded-none'
            : 'text-muted dark:text-dark-muted hover:text-navy dark:hover:text-dark-strong'"
        >
          {{ $t('nav.projects') }}
        </NuxtLink>
        <NuxtLink
          :to="localePath('/blog')"
          :aria-current="route.path.startsWith(localePath('/blog')) ? 'page' : undefined"
          class="inline-flex items-center min-h-[44px] text-[13px] font-medium transition-colors duration-[120ms] ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange rounded"
          :class="route.path.startsWith(localePath('/blog'))
            ? 'text-navy dark:text-dark-strong border-b-2 border-orange rounded-none'
            : 'text-muted dark:text-dark-muted hover:text-navy dark:hover:text-dark-strong'"
        >
          {{ $t('nav.blog') }}
        </NuxtLink>
        <a
          href="#contact"
          class="inline-flex items-center min-h-[44px] text-[13px] font-medium text-muted dark:text-dark-muted hover:text-navy dark:hover:text-dark-strong transition-colors duration-[120ms] ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange rounded"
        >
          {{ $t('nav.contact') }}
        </a>
      </nav>

      <!-- Utilities: Status, Lang, Theme (desktop) + Status & Menu (mobile) -->
      <div class="flex items-center gap-2 shrink-0">
        <!-- Status Badge (sober, no pulsing loop) -->
        <span
          role="status"
          class="inline-flex items-center gap-2 min-h-[44px] max-sm:min-h-[36px] px-4 max-sm:px-2.5 rounded-full border border-border dark:border-dark-outline bg-sidebar dark:bg-dark-container"
        >
          <span class="w-2 h-2 rounded-full bg-green shrink-0" aria-hidden="true" />
          <span class="text-[13px] font-medium text-navy dark:text-dark-strong">{{ $t('common.status') }}</span>
        </span>

        <!-- Segmented Language Switcher (desktop) -->
        <div
          class="inline-flex items-center rounded border border-border dark:border-dark-outline bg-sidebar dark:bg-dark-container p-1 max-md:hidden"
          role="group"
          aria-label="Choix de la langue"
        >
          <button
            type="button"
            :aria-pressed="lang === 'fr'"
            class="min-h-[36px] min-w-[40px] px-2 rounded-sm font-['JetBrains_Mono'] text-xs transition-colors duration-[120ms] ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange"
            :class="lang === 'fr'
              ? 'bg-white dark:bg-dark-surface text-navy dark:text-dark-strong'
              : 'text-muted dark:text-dark-muted hover:text-navy dark:hover:text-dark-strong'"
            @click="lang !== 'fr' && $emit('toggleLang')"
          >
            FR
          </button>
          <button
            type="button"
            :aria-pressed="lang === 'en'"
            class="min-h-[36px] min-w-[40px] px-2 rounded-sm font-['JetBrains_Mono'] text-xs transition-colors duration-[120ms] ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange"
            :class="lang === 'en'
              ? 'bg-white dark:bg-dark-surface text-navy dark:text-dark-strong'
              : 'text-muted dark:text-dark-muted hover:text-navy dark:hover:text-dark-strong'"
            @click="lang !== 'en' && $emit('toggleLang')"
          >
            EN
          </button>
        </div>

        <!-- Theme Toggle Icon (desktop) -->
        <button
          type="button"
          :aria-label="isDark ? 'Basculer vers le thème clair' : 'Basculer vers le thème sombre'"
          class="inline-flex items-center justify-center w-[44px] h-[44px] rounded border border-border dark:border-dark-outline bg-white dark:bg-dark-surface text-navy dark:text-dark-strong transition-colors duration-[120ms] ease-out hover:bg-sidebar dark:hover:bg-dark-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange max-md:hidden"
          @click="$emit('toggleDark')"
        >
          <AppIcon :name="isDark ? 'sun' : 'moon'" class="w-5 h-5" />
        </button>

        <!-- Burger (mobile / tablet) -->
        <button
          type="button"
          class="hidden max-md:inline-flex items-center justify-center w-[44px] h-[44px] rounded border border-border dark:border-dark-outline bg-white dark:bg-dark-surface text-navy dark:text-dark-strong transition-colors duration-[120ms] ease-out hover:bg-sidebar dark:hover:bg-dark-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange"
          aria-label="Ouvrir le menu de navigation"
          @click="$emit('openMenu')"
        >
          <AppIcon name="menu" class="w-5 h-5" />
        </button>
      </div>
    </div>
  </header>
</template>
