<script setup lang="ts">
defineProps<{ lang: string }>()

const localePath = useLocalePath()
</script>

<template>
  <footer class="border-t border-border dark:border-dark-outline bg-white dark:bg-dark-surface">
    <div class="max-w-[1160px] mx-auto px-6 max-sm:px-5 py-12 max-sm:py-8 flex flex-wrap items-center justify-between gap-6">
      <div class="flex items-center gap-4">
        <span class="font-['Montserrat'] font-semibold text-[15px] text-navy dark:text-dark-strong">N.A.</span>
        <span class="text-sm text-muted dark:text-dark-muted">{{ $t('common.footCopy') }}</span>
      </div>

      <nav aria-label="Navigation pied de page" class="flex flex-wrap items-center gap-x-6 gap-y-2">
        <NuxtLink
          :to="localePath('/')"
          class="min-h-[44px] inline-flex items-center text-[13px] font-medium text-muted dark:text-dark-muted hover:text-navy dark:hover:text-dark-strong transition-colors duration-[120ms] ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange rounded"
        >
          {{ $t('nav.home') }}
        </NuxtLink>
        <NuxtLink
          :to="localePath('/projects')"
          class="min-h-[44px] inline-flex items-center text-[13px] font-medium text-muted dark:text-dark-muted hover:text-navy dark:hover:text-dark-strong transition-colors duration-[120ms] ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange rounded"
        >
          {{ $t('nav.projects') }}
        </NuxtLink>
        <NuxtLink
          :to="localePath('/blog')"
          class="min-h-[44px] inline-flex items-center text-[13px] font-medium text-muted dark:text-dark-muted hover:text-navy dark:hover:text-dark-strong transition-colors duration-[120ms] ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange rounded"
        >
          {{ $t('nav.blog') }}
        </NuxtLink>
        <a
          href="#contact"
          class="min-h-[44px] inline-flex items-center text-[13px] font-medium text-muted dark:text-dark-muted hover:text-navy dark:hover:text-dark-strong transition-colors duration-[120ms] ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange rounded"
        >
          {{ $t('nav.contact') }}
        </a>
        <a
          href="/cv-norris-akogbede.pdf"
          download
          class="min-h-[44px] inline-flex items-center font-['JetBrains_Mono'] text-xs text-muted dark:text-dark-muted hover:text-orange transition-colors duration-[120ms] ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange rounded"
        >
          CV · PDF
        </a>
        <a
          href="https://github.com/norris-akogbede"
          target="_blank"
          rel="noopener noreferrer"
          class="min-h-[44px] inline-flex items-center font-['JetBrains_Mono'] text-xs text-muted dark:text-dark-muted hover:text-orange transition-colors duration-[120ms] ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange rounded"
        >
          GitHub
        </a>
        <a
          href="https://linkedin.com/in/norris-akogbede"
          target="_blank"
          rel="noopener noreferrer"
          class="min-h-[44px] inline-flex items-center font-['JetBrains_Mono'] text-xs text-muted dark:text-dark-muted hover:text-orange transition-colors duration-[120ms] ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange rounded"
        >
          LinkedIn
        </a>
      </nav>
    </div>
  </footer>
</template>
