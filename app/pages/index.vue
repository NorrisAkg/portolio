<script setup lang="ts">
const { locale } = useI18n()
const localePath = useLocalePath()

useSeoMeta({
  title: computed(() => locale.value === 'fr'
    ? 'Développeur Web & Mobile Freelance'
    : 'Freelance Web & Mobile Developer'),
  description: computed(() => locale.value === 'fr'
    ? 'Développeur web & mobile freelance basé à Cotonou. Nuxt.js, NestJS, React Native, Solidity. Disponible pour missions Web2 & Web3.'
    : 'Freelance web & mobile developer based in Cotonou. Nuxt.js, NestJS, React Native, Solidity. Available for Web2 & Web3 projects.'),
  ogTitle: computed(() => locale.value === 'fr'
    ? 'Norris Akogbede — Développeur Web & Mobile Freelance'
    : 'Norris Akogbede — Freelance Web & Mobile Developer'),
  ogDescription: computed(() => locale.value === 'fr'
    ? 'Développeur web & mobile freelance basé à Cotonou. Nuxt.js, NestJS, React Native, Solidity.'
    : 'Freelance web & mobile developer based in Cotonou. Nuxt.js, NestJS, React Native, Solidity.'),
  ogUrl: computed(() => `https://norrisakogbede.com${locale.value === 'en' ? '/en' : ''}`),
  twitterTitle: computed(() => locale.value === 'fr'
    ? 'Norris Akogbede — Développeur Freelance'
    : 'Norris Akogbede — Freelance Developer'),
  twitterDescription: computed(() => locale.value === 'fr'
    ? 'Développeur web & mobile freelance. Nuxt.js, NestJS, React Native, Solidity.'
    : 'Freelance web & mobile developer. Nuxt.js, NestJS, React Native, Solidity.'),
})

const { getProjectsList } = useProjects()
const { projects } = await getProjectsList({ featured: true })

const featuredProject = computed(() => projects.value[0] ?? null)
const secondaryProjects = computed(() => projects.value.slice(1, 3))

const { getArticlesList } = useArticles()
const { articles } = await getArticlesList({ limit: 3 })
const featuredArticle = computed(() => articles.value[0] ?? null)
const secondaryArticles = computed(() => articles.value.slice(1, 3))

const mainStack = ['Nuxt', 'Vue', 'NestJS', 'React Native', 'TypeScript']
</script>

<template>
  <div>
    <!-- ── SECTION 1: HERO ─────────────────────────────────── -->
    <section id="top" class="border-b border-border dark:border-dark-outline">
      <div class="max-w-[1160px] mx-auto px-6 max-sm:px-5 py-12 max-sm:py-8">
        <div class="grid grid-cols-12 gap-8 items-center max-md:grid-cols-1">
          <!-- Left Column: Positioning & CTAs -->
          <div class="col-span-7 max-md:col-span-1 flex flex-col gap-6">
            <div class="flex items-center gap-2">
              <span class="w-6 h-1 bg-orange shrink-0" aria-hidden="true" />
              <span class="font-['JetBrains_Mono'] text-[13px] max-sm:text-xs font-medium text-muted dark:text-dark-muted">
                {{ $t('home.eyebrow') }}
              </span>
            </div>

            <h1 class="font-['Montserrat'] font-bold text-[42px] leading-[50px] tracking-[-0.65px] max-sm:text-[32px] max-sm:leading-[38px] max-sm:tracking-[-0.5px] text-navy dark:text-dark-strong text-balance m-0">
              {{ $t('home.headlineA') }} {{ $t('home.headlineB') }} {{ $t('home.headlineC') }}
            </h1>

            <p class="text-lg max-sm:text-base leading-7 max-sm:leading-6 text-[#2D2D2D] dark:text-dark-text max-w-prose text-pretty m-0">
              {{ $t('home.lede') }}
            </p>

            <div class="flex flex-wrap items-center gap-4 pt-1 max-sm:flex-col max-sm:items-stretch max-sm:gap-2.5">
              <a
                href="#contact"
                class="inline-flex items-center justify-center min-h-[44px] px-6 py-2 rounded bg-navy dark:bg-orange text-white dark:text-dark-surface font-semibold text-[15px] transition-all duration-[120ms] ease-out hover:opacity-90 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange focus-visible:ring-offset-2"
              >
                {{ $t('home.ctaPrimary') }}
              </a>

              <a
                href="#projets-phares"
                class="group inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2 rounded border border-border dark:border-dark-outline bg-white dark:bg-dark-surface text-navy dark:text-dark-strong font-semibold text-[15px] transition-colors duration-[120ms] ease-out hover:bg-sidebar dark:hover:bg-dark-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange focus-visible:ring-offset-2"
              >
                <span>{{ $t('home.ctaSecondary') }}</span>
                <AppIcon
                  name="arrow"
                  class="w-4 h-4 transition-transform duration-[120ms] ease-out group-hover:translate-x-1"
                />
              </a>
            </div>
          </div>

          <!-- Right Column: Editorial 4:5 Portrait -->
          <div class="col-span-5 max-md:col-span-1 flex flex-col items-end max-md:items-center">
            <HeroPortrait />
          </div>
        </div>
      </div>
    </section>

    <!-- ── SECTION 2: 01 / APPROCHE ────────────────────────── -->
    <section id="about" class="border-b border-border dark:border-dark-outline bg-sidebar dark:bg-dark-container">
      <div class="max-w-[1160px] mx-auto px-6 max-sm:px-5 py-16 max-sm:py-8">
        <div class="grid grid-cols-12 gap-8 items-start max-lg:grid-cols-1">
          <!-- Left: Editorial narrative & Amber-ruled quote -->
          <div class="col-span-5 max-lg:col-span-1 flex flex-col gap-8">
            <AppReveal>
              <div class="flex flex-col gap-4">
                <span class="font-['JetBrains_Mono'] text-xs text-muted dark:text-dark-muted uppercase">
                  01 / {{ $t('about.label') }}
                </span>
                <h2 class="font-['Montserrat'] font-bold text-[32px] max-sm:text-2xl leading-[1.25] tracking-[-0.015em] text-navy dark:text-dark-strong text-balance m-0">
                  {{ $t('about.heading') }}
                </h2>
                <p class="text-base leading-6 text-[#2D2D2D] dark:text-dark-text text-pretty m-0">
                  {{ $t('about.p1') }}
                </p>
              </div>
            </AppReveal>

            <AppReveal :delay="60">
              <blockquote class="border-l-2 border-orange pl-6 py-1 m-0">
                <p class="font-['Montserrat'] font-semibold text-xl max-sm:text-lg leading-7 text-navy dark:text-dark-strong text-balance m-0">
                  « {{ $t('about.pull') }} »
                </p>
              </blockquote>
            </AppReveal>
          </div>

          <!-- Right: Asymmetric Bento Metrics & Stack (70% emphasized in amber) -->
          <div class="col-span-7 max-lg:col-span-1 grid grid-cols-12 max-sm:grid-cols-2 gap-4 max-sm:gap-2.5">
            <!-- Metric 1: Experience -->
            <article class="col-span-7 max-sm:col-span-2 p-6 max-sm:p-4 rounded-xl border border-border dark:border-dark-outline bg-white dark:bg-dark-surface flex flex-col justify-between gap-4 max-sm:flex-row max-sm:items-center">
              <span class="font-['JetBrains_Mono'] text-xs text-muted dark:text-dark-muted max-sm:hidden">
                {{ $t('about.statsExpLabel') }}
              </span>
              <div class="max-sm:flex max-sm:items-center max-sm:justify-between max-sm:w-full max-sm:gap-2">
                <p class="font-['Montserrat'] font-bold text-[42px] max-sm:text-[32px] leading-none text-navy dark:text-dark-strong tabular-nums m-0">
                  4+ ans
                </p>
                <p class="text-base max-sm:text-sm text-muted dark:text-dark-muted mt-1.5 max-sm:mt-0 m-0">
                  {{ $t('about.statsExpDesc') }}
                </p>
              </div>
            </article>

            <!-- Metric 2: Deliveries (cool gray) -->
            <article class="col-span-5 max-sm:col-span-1 p-6 max-sm:p-4 rounded-xl border border-border dark:border-dark-outline bg-surface-cool dark:bg-dark-surface flex flex-col justify-between gap-4 max-sm:gap-1">
              <span class="font-['JetBrains_Mono'] text-xs text-navy dark:text-dark-muted max-sm:hidden">
                {{ $t('about.statsDelivLabel') }}
              </span>
              <div>
                <p class="font-['Montserrat'] font-bold text-[42px] max-sm:text-[32px] leading-none text-navy dark:text-dark-strong tabular-nums m-0">
                  22
                </p>
                <p class="text-base max-sm:text-sm text-navy dark:text-dark-muted mt-1.5 m-0">
                  {{ $t('about.statsDelivDesc') }}
                </p>
              </div>
            </article>

            <!-- Metric 3: 70% Referral (Amber accent-container priority B2B trust proof) -->
            <article class="col-span-5 max-sm:col-span-1 p-6 max-sm:p-4 rounded-xl border border-border dark:border-dark-outline bg-orange-tint dark:bg-dark-accent-bg flex flex-col justify-between gap-4 max-sm:gap-1">
              <span class="font-['JetBrains_Mono'] text-xs text-navy dark:text-orange max-sm:hidden">
                {{ $t('about.statsRefLabel') }}
              </span>
              <div>
                <p class="font-['Montserrat'] font-bold text-[42px] max-sm:text-[32px] leading-none text-navy dark:text-orange tabular-nums m-0">
                  70 %
                </p>
                <p class="text-base max-sm:text-sm text-navy dark:text-orange mt-1.5 m-0">
                  {{ $t('about.statsRefDesc') }}
                </p>
              </div>
            </article>

            <!-- Main Stack Card -->
            <article class="col-span-7 max-sm:col-span-2 p-6 max-sm:p-4 rounded-xl border border-border dark:border-dark-outline bg-white dark:bg-dark-surface flex flex-col justify-between gap-4">
              <div class="flex items-center justify-between gap-2">
                <span class="font-['JetBrains_Mono'] text-xs text-muted dark:text-dark-muted">
                  {{ $t('about.stackPrimaryLabel') }}
                </span>
                <span class="font-['JetBrains_Mono'] text-xs text-muted dark:text-dark-muted max-sm:hidden">
                  WEB · SAAS · MOBILE
                </span>
              </div>
              <div class="flex flex-wrap gap-2">
                <span
                  v-for="tech in mainStack"
                  :key="tech"
                  class="px-3 py-1 rounded border border-border dark:border-dark-outline bg-sidebar dark:bg-dark-container font-['JetBrains_Mono'] text-[13px] max-sm:text-xs font-medium text-navy dark:text-dark-strong"
                >
                  {{ tech }}
                </span>
              </div>
            </article>
          </div>
        </div>
      </div>
    </section>

    <!-- ── SECTION 3: 02 / PROJETS PHARES (1 featured + 2 side-by-side) -->
    <section id="projets-phares" class="border-b border-border dark:border-dark-outline">
      <div class="max-w-[1160px] mx-auto px-6 max-sm:px-5 py-16 max-sm:py-8 flex flex-col gap-8">
        <div class="flex items-end justify-between gap-4 border-b border-border dark:border-dark-outline pb-6 max-sm:flex-col max-sm:items-start">
          <div class="flex flex-col gap-1 w-full">
            <div class="flex items-center justify-between gap-2">
              <span class="font-['JetBrains_Mono'] text-xs text-muted dark:text-dark-muted uppercase">
                02 / {{ $t('projects.pageLabel') }}
              </span>
              <NuxtLink
                :to="localePath('/projects')"
                class="hidden max-sm:inline-flex group items-center gap-1 min-h-[44px] text-[13px] font-medium text-navy dark:text-dark-strong underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange rounded"
              >
                <span>{{ $t('projects.seeAll') }}</span>
                <AppIcon name="arrow" class="w-4 h-4 transition-transform duration-[120ms] ease-out group-hover:translate-x-1" />
              </NuxtLink>
            </div>
            <h2 class="font-['Montserrat'] font-bold text-[32px] max-sm:text-2xl leading-[1.25] tracking-[-0.015em] text-navy dark:text-dark-strong m-0">
              {{ $t('projects.sectionHeading') }}
            </h2>
          </div>

          <NuxtLink
            :to="localePath('/projects')"
            class="max-sm:hidden group inline-flex items-center gap-1.5 min-h-[44px] shrink-0 text-[15px] font-semibold text-navy dark:text-dark-strong hover:text-orange transition-colors duration-[120ms] ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange rounded px-2"
          >
            <span>{{ $t('projects.seeAll') }}</span>
            <AppIcon name="arrow" class="w-4 h-4 transition-transform duration-[120ms] ease-out group-hover:translate-x-1" />
          </NuxtLink>
        </div>

        <div class="grid grid-cols-12 gap-6">
          <!-- Featured Project: Full-width 50/50 -->
          <NuxtLink
            v-if="featuredProject"
            :to="localePath('/projects')"
            class="col-span-12 group grid grid-cols-12 max-md:grid-cols-1 rounded-2xl border border-border dark:border-dark-outline bg-white dark:bg-dark-surface overflow-hidden transition-colors duration-[120ms] ease-out hover:border-navy dark:hover:border-orange focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange"
          >
            <div class="col-span-6 max-md:col-span-1 bg-orange-tint dark:bg-dark-accent-bg p-8 max-sm:p-4 flex items-center justify-center md:border-r max-md:border-b border-border dark:border-dark-outline">
              <div class="w-full">
                <ProjectImage :tone="featuredProject.tone" :label="featuredProject.label" />
              </div>
            </div>
            <div class="col-span-6 max-md:col-span-1 p-8 max-sm:p-4 flex flex-col justify-between gap-6">
              <div class="flex flex-col gap-3">
                <span class="font-['JetBrains_Mono'] text-xs text-muted dark:text-dark-muted uppercase">
                  {{ featuredProject.year }} · {{ featuredProject.dur }}
                </span>
                <h3 class="font-['Montserrat'] font-semibold text-2xl max-sm:text-xl leading-8 text-navy dark:text-dark-strong group-hover:underline m-0">
                  {{ featuredProject.name }}
                </h3>
                <p class="text-base max-sm:text-sm leading-6 text-[#2D2D2D] dark:text-dark-text text-pretty m-0">
                  {{ featuredProject.problem }}
                </p>
              </div>
              <div class="flex items-center justify-between gap-4 pt-4 border-t border-border dark:border-dark-outline">
                <span class="font-['JetBrains_Mono'] text-xs text-muted dark:text-dark-muted truncate">
                  {{ featuredProject.label }}
                </span>
                <span class="inline-flex items-center gap-1.5 shrink-0 text-[13px] font-medium text-navy dark:text-dark-strong">
                  <span>{{ $t('projects.readCase') }}</span>
                  <AppIcon name="arrow" class="w-4 h-4 transition-transform duration-[120ms] ease-out group-hover:translate-x-1" />
                </span>
              </div>
            </div>
          </NuxtLink>

          <!-- Two Secondary Projects: Side-by-side 6/6 -->
          <NuxtLink
            v-for="(p, idx) in secondaryProjects"
            :key="p.name"
            :to="localePath('/projects')"
            class="col-span-6 max-md:col-span-12 group flex flex-col rounded-2xl border border-border dark:border-dark-outline bg-white dark:bg-dark-surface overflow-hidden transition-colors duration-[120ms] ease-out hover:border-navy dark:hover:border-orange focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange"
          >
            <div
              class="p-6 max-sm:p-4 border-b border-border dark:border-dark-outline"
              :class="idx === 0 ? 'bg-surface-cool dark:bg-dark-container' : 'bg-navy'"
            >
              <ProjectImage :tone="p.tone" :label="p.label" />
            </div>
            <div class="p-6 max-sm:p-4 flex-1 flex flex-col justify-between gap-4">
              <div class="flex flex-col gap-2">
                <span class="font-['JetBrains_Mono'] text-xs text-muted dark:text-dark-muted uppercase">
                  {{ p.year }} · {{ p.dur }}
                </span>
                <h3 class="font-['Montserrat'] font-semibold text-xl leading-7 text-navy dark:text-dark-strong group-hover:underline m-0">
                  {{ p.name }}
                </h3>
                <p class="text-sm leading-5 text-[#2D2D2D] dark:text-dark-text text-pretty m-0">
                  {{ p.problem }}
                </p>
              </div>
              <div class="flex items-center justify-between gap-2 pt-4 border-t border-border dark:border-dark-outline">
                <span class="font-['JetBrains_Mono'] text-xs text-muted dark:text-dark-muted truncate">
                  {{ p.label }}
                </span>
                <span class="inline-flex items-center gap-1 shrink-0 text-[13px] font-medium text-navy dark:text-dark-strong">
                  <span>{{ $t('projects.readCase') }}</span>
                  <AppIcon name="arrow" class="w-4 h-4 transition-transform duration-[120ms] ease-out group-hover:translate-x-1" />
                </span>
              </div>
            </div>
          </NuxtLink>
        </div>
      </div>
    </section>

    <!-- ── SECTION 4: 03 / JOURNAL (Compact featured + 2 secondary) -->
    <section id="journal" class="border-b border-border dark:border-dark-outline bg-sidebar dark:bg-dark-container">
      <div class="max-w-[1160px] mx-auto px-6 max-sm:px-5 py-16 max-sm:py-8 flex flex-col gap-8 max-sm:gap-5">
        <div class="flex items-end justify-between gap-4 border-b border-border dark:border-dark-outline pb-6 max-sm:pb-4 max-sm:flex-col max-sm:items-start">
          <div class="flex flex-col gap-1 w-full">
            <div class="flex items-center justify-between gap-2">
              <span class="font-['JetBrains_Mono'] text-xs text-muted dark:text-dark-muted uppercase">
                03 / {{ $t('blog.pageLabel') }}
              </span>
              <NuxtLink
                :to="localePath('/blog')"
                class="hidden max-sm:inline-flex items-center min-h-[44px] px-1 text-[13px] font-medium text-navy dark:text-dark-strong underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange rounded"
              >
                {{ $t('blog.seeAll') }}
              </NuxtLink>
            </div>
            <h2 class="font-['Montserrat'] font-bold text-[32px] max-sm:text-2xl leading-[1.25] tracking-[-0.015em] text-navy dark:text-dark-strong m-0">
              {{ $t('blog.sectionHeading') }}
            </h2>
          </div>

          <NuxtLink
            :to="localePath('/blog')"
            class="max-sm:hidden group inline-flex items-center gap-1.5 min-h-[44px] shrink-0 text-[15px] font-semibold text-navy dark:text-dark-strong hover:text-orange transition-colors duration-[120ms] ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange rounded px-2"
          >
            <span>{{ $t('blog.seeAll') }}</span>
            <AppIcon name="arrow" class="w-4 h-4 transition-transform duration-[120ms] ease-out group-hover:translate-x-1" />
          </NuxtLink>
        </div>

        <!-- Featured Latest Article (Compact Full-Width) -->
        <NuxtLink
          v-if="featuredArticle"
          :to="localePath(`/blog/${featuredArticle.slug}`)"
          class="group rounded-2xl border border-border dark:border-dark-outline bg-white dark:bg-dark-surface p-8 max-sm:p-4 flex flex-col gap-4 transition-colors duration-[120ms] ease-out hover:border-navy dark:hover:border-orange focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange"
        >
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="px-2.5 py-1 rounded bg-orange-tint dark:bg-dark-accent-bg font-['JetBrains_Mono'] text-xs text-navy dark:text-orange uppercase">
              {{ featuredArticle.tag }}
            </span>
            <span class="font-['JetBrains_Mono'] text-xs text-muted dark:text-dark-muted uppercase">
              {{ featuredArticle.date }} · {{ featuredArticle.read }}
            </span>
          </div>
          <h3 class="font-['Montserrat'] font-semibold text-2xl max-sm:text-lg leading-8 max-sm:leading-6 text-navy dark:text-dark-strong group-hover:underline m-0">
            {{ featuredArticle.title }}
          </h3>
          <div class="flex items-end justify-between gap-6 max-sm:flex-col max-sm:items-start pt-3 border-t border-border dark:border-dark-outline">
            <p class="text-base max-sm:text-sm leading-6 text-[#2D2D2D] dark:text-dark-text max-w-prose text-pretty m-0">
              {{ featuredArticle.excerpt }}
            </p>
            <span class="inline-flex items-center gap-1.5 shrink-0 text-[13px] font-medium text-navy dark:text-dark-strong">
              <span>{{ $t('blog.seeAll') }}</span>
              <AppIcon name="arrow" class="w-4 h-4 transition-transform duration-[120ms] ease-out group-hover:translate-x-1" />
            </span>
          </div>
        </NuxtLink>

        <!-- Two Secondary Articles Grid -->
        <div class="grid grid-cols-2 max-sm:grid-cols-1 gap-6 max-sm:gap-4 items-stretch">
          <NuxtLink
            v-for="b in secondaryArticles"
            :key="b.slug"
            :to="localePath(`/blog/${b.slug}`)"
            class="group h-full p-8 max-sm:p-4 rounded-2xl border border-border dark:border-dark-outline bg-white dark:bg-dark-surface flex flex-col justify-between gap-4 transition-colors duration-[120ms] ease-out hover:border-navy dark:hover:border-orange focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange"
          >
            <div class="flex flex-col gap-2">
              <div class="flex items-center justify-between gap-2">
                <span class="font-['JetBrains_Mono'] text-xs text-muted dark:text-dark-muted uppercase">{{ b.tag }}</span>
                <span class="font-['JetBrains_Mono'] text-xs text-muted dark:text-dark-muted uppercase">{{ b.date }} · {{ b.read }}</span>
              </div>
              <h3 class="font-['Montserrat'] font-semibold text-xl max-sm:text-lg leading-7 text-navy dark:text-dark-strong group-hover:underline m-0">
                {{ b.title }}
              </h3>
            </div>
            <span class="inline-flex items-center gap-1.5 text-[13px] font-medium text-navy dark:text-dark-strong">
              <span>{{ locale === 'fr' ? 'Lire la suite' : 'Read more' }}</span>
              <AppIcon name="arrow" class="w-4 h-4 transition-transform duration-[120ms] ease-out group-hover:translate-x-1" />
            </span>
          </NuxtLink>
        </div>
      </div>
    </section>
  </div>
</template>
