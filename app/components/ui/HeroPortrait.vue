<template>
  <figure class="w-full max-w-[360px] flex flex-col gap-4 m-0">
    <div class="relative w-full pb-4 pr-4">
      <!-- Offset amber accent block -->
      <div
        class="absolute inset-0 top-4 left-4 rounded-2xl bg-orange-tint dark:bg-dark-accent-bg border border-border dark:border-dark-outline"
        aria-hidden="true"
      />
      <!-- Editorial 4:5 Portrait Frame -->
      <div
        class="relative aspect-[4/5] w-full rounded-2xl bg-navy overflow-hidden border border-border dark:border-dark-outline flex items-end justify-center"
      >
        <AppPortrait :size="340" />
      </div>
    </div>
    <figcaption class="flex items-center justify-between gap-2 border-t border-border dark:border-dark-outline pt-2 pr-4">
      <span class="font-['JetBrains_Mono'] text-[13px] font-medium text-navy dark:text-dark-strong">
        {{ $t('common.footTag') }}
      </span>
      <span class="font-['JetBrains_Mono'] text-xs text-muted dark:text-dark-muted">
        FR / EN
      </span>
    </figcaption>
  </figure>
</template>
