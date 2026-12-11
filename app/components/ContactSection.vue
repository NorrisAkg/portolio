<script setup lang="ts">
const { t } = useI18n()
const toast = useToast()

const needs = computed(() => [
  { id: 'webSaas', label: t('contact.needs.webSaas') },
  { id: 'mobile', label: t('contact.needs.mobile') },
  { id: 'audit', label: t('contact.needs.audit') },
  { id: 'other', label: t('contact.needs.other') },
])

const selectedNeed = ref('webSaas')
const name = ref('')
const email = ref('')
const message = ref('')
const submitting = ref(false)
const submitted = ref(false)
const copied = ref(false)

const contactEmail = 'contact@norrisakogbede.dev'

const copyEmail = async () => {
  if (!import.meta.client || !navigator.clipboard) return
  try {
    await navigator.clipboard.writeText(contactEmail)
    copied.value = true
    setTimeout(() => { copied.value = false }, 2000)
  } catch {
    // Fallback ignored silently
  }
}

const handleSubmit = async (e: Event) => {
  e.preventDefault()
  submitting.value = true
  submitted.value = false
  const needLabel = needs.value.find(n => n.id === selectedNeed.value)?.label ?? ''
  const formattedMessage = needLabel ? `[${needLabel}] ${message.value}` : message.value
  try {
    await $fetch('/api/contact', {
      method: 'POST',
      body: {
        name: name.value,
        email: email.value,
        message: formattedMessage,
      },
    })
    name.value = ''
    email.value = ''
    message.value = ''
    submitted.value = true
    toast.add({ title: t('contact.heading'), description: t('contact.confirmation') })
  } catch {
    toast.add({ title: 'Erreur', description: 'Impossible d\'envoyer le message. Veuillez réessayer.' })
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <section id="contact" class="py-16 max-sm:py-8">
    <div class="max-w-[1160px] mx-auto px-6 max-sm:px-5">
      <div class="relative overflow-hidden rounded-[20px] bg-navy text-white p-12 max-sm:p-6 border border-navy-outline">
        <!-- Subtle N.A. Watermark -->
        <div
          class="pointer-events-none select-none absolute -bottom-8 -right-4 max-sm:-bottom-4 max-sm:-right-2 font-['Montserrat'] text-[180px] max-sm:text-[100px] leading-none font-bold text-white opacity-5"
          aria-hidden="true"
        >
          N.A.
        </div>

        <div class="relative z-10 grid grid-cols-12 gap-12 max-lg:grid-cols-1 max-lg:gap-8 items-start">
          <!-- Form Column -->
          <div class="col-span-7 max-lg:col-span-1 flex flex-col gap-6">
            <div class="flex flex-col gap-1">
              <span class="font-['JetBrains_Mono'] text-xs text-orange uppercase">04 / {{ $t('contact.label') }}</span>
              <h2 class="font-['Montserrat'] font-bold text-[32px] max-sm:text-2xl leading-[1.25] tracking-[-0.015em] text-white text-balance m-0">
                {{ $t('contact.heading') }}
              </h2>
            </div>

            <form class="flex flex-col gap-4" @submit="handleSubmit">
              <!-- Quick Need Selector -->
              <div class="flex flex-col gap-1.5">
                <span class="text-[13px] font-medium text-white">{{ $t('contact.needLabel') }}</span>
                <div class="flex flex-wrap gap-2" role="group" :aria-label="$t('contact.needLabel')">
                  <button
                    v-for="need in needs"
                    :key="need.id"
                    type="button"
                    :aria-pressed="selectedNeed === need.id"
                    class="min-h-[44px] px-4 rounded-full border text-[13px] font-medium transition-colors duration-[120ms] ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange"
                    :class="selectedNeed === need.id
                      ? 'border-orange bg-dark-accent-bg text-orange'
                      : 'border-navy-outline bg-dark-container text-white hover:border-orange'"
                    @click="selectedNeed = need.id"
                  >
                    {{ need.label }}
                  </button>
                </div>
              </div>

              <div class="grid grid-cols-2 max-sm:grid-cols-1 gap-4">
                <label class="flex flex-col gap-1">
                  <span class="text-[13px] font-medium text-white">
                    {{ $t('contact.formName') }} <span class="text-orange" aria-hidden="true">*</span>
                  </span>
                  <input
                    v-model="name"
                    type="text"
                    name="name"
                    required
                    :placeholder="$t('contact.formNamePlaceholder')"
                    class="min-h-[44px] w-full rounded border border-navy-outline bg-dark-container px-4 py-2 text-base text-dark-text placeholder:text-dark-muted focus:border-orange focus:outline-none focus:ring-2 focus:ring-orange"
                  />
                </label>
                <label class="flex flex-col gap-1">
                  <span class="text-[13px] font-medium text-white">
                    {{ $t('contact.formEmail') }} <span class="text-orange" aria-hidden="true">*</span>
                  </span>
                  <input
                    v-model="email"
                    type="email"
                    name="email"
                    required
                    inputmode="email"
                    :placeholder="$t('contact.formEmailPlaceholder')"
                    class="min-h-[44px] w-full rounded border border-navy-outline bg-dark-container px-4 py-2 text-base text-dark-text placeholder:text-dark-muted focus:border-orange focus:outline-none focus:ring-2 focus:ring-orange"
                  />
                </label>
              </div>

              <label class="flex flex-col gap-1">
                <span class="text-[13px] font-medium text-white">
                  {{ $t('contact.formMessage') }} <span class="text-orange" aria-hidden="true">*</span>
                </span>
                <textarea
                  v-model="message"
                  name="message"
                  required
                  rows="4"
                  :placeholder="$t('contact.formMessagePlaceholder')"
                  class="w-full rounded border border-navy-outline bg-dark-container px-4 py-2 text-base text-dark-text placeholder:text-dark-muted focus:border-orange focus:outline-none focus:ring-2 focus:ring-orange resize-y"
                />
              </label>

              <div class="flex flex-wrap items-center justify-between gap-4 pt-1">
                <button
                  type="submit"
                  :disabled="submitting"
                  class="inline-flex items-center justify-center min-h-[44px] max-sm:w-full px-8 py-2 rounded bg-orange text-dark-surface font-semibold text-[15px] transition-all duration-[120ms] ease-out hover:opacity-90 active:scale-[0.98] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-navy"
                >
                  {{ $t('contact.submit') }}
                </button>
                <span class="font-['JetBrains_Mono'] text-xs text-dark-muted">{{ $t('contact.requiredHint') }}</span>
              </div>

              <!-- Conditional confirmation state -->
              <div
                v-if="submitted"
                role="status"
                class="flex items-center gap-2 px-4 py-2.5 rounded border border-navy-outline bg-dark-container"
              >
                <span class="w-2 h-2 rounded-full bg-green shrink-0" aria-hidden="true" />
                <span class="text-sm text-dark-text">{{ $t('contact.confirmation') }}</span>
              </div>
            </form>
          </div>

          <!-- Direct Channels Column -->
          <div class="col-span-5 max-lg:col-span-1 flex flex-col justify-between gap-8 lg:border-l lg:border-navy-outline lg:pl-12 max-lg:border-t max-lg:border-navy-outline max-lg:pt-6">
            <div class="flex flex-col gap-4">
              <p class="text-base text-dark-text leading-relaxed m-0">
                {{ $t('contact.subtitle') }}
              </p>
              <span class="font-['JetBrains_Mono'] text-[13px] font-medium text-orange">
                {{ $t('common.footTag') }}
              </span>
            </div>

            <div class="flex flex-col gap-2">
              <span class="font-['JetBrains_Mono'] text-xs text-dark-muted">{{ $t('contact.directLabel') }}</span>

              <!-- Clear email address with 44x44 copy button -->
              <div class="min-h-[44px] flex items-center justify-between gap-2 pl-4 pr-1 py-1 rounded border border-navy-outline bg-dark-container">
                <a
                  :href="`mailto:${contactEmail}`"
                  class="font-['JetBrains_Mono'] text-xs text-white hover:text-orange transition-colors duration-[120ms] ease-out truncate focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange rounded"
                >
                  {{ contactEmail }}
                </a>
                <button
                  type="button"
                  :aria-label="$t('contact.copyEmail')"
                  class="inline-flex items-center justify-center min-w-[44px] min-h-[44px] px-2 rounded text-dark-muted hover:text-orange transition-colors duration-[120ms] ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange shrink-0"
                  @click="copyEmail"
                >
                  <span v-if="copied" class="font-['JetBrains_Mono'] text-[11px] text-green">{{ $t('contact.copied') }}</span>
                  <AppIcon v-else name="mail" class="w-4 h-4" />
                </button>
              </div>

              <a
                href="https://linkedin.com/in/norris-akogbede"
                target="_blank"
                rel="noopener noreferrer"
                class="group min-h-[44px] flex items-center justify-between px-4 py-2 rounded border border-navy-outline bg-dark-container text-white text-[13px] font-medium hover:border-orange transition-colors duration-[120ms] ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange"
              >
                <span>LinkedIn</span>
                <AppIcon
                  name="arrow"
                  class="w-4 h-4 transition-transform duration-[120ms] ease-out group-hover:translate-x-1"
                />
              </a>
              <a
                href="https://wa.me/22900000000"
                target="_blank"
                rel="noopener noreferrer"
                class="group min-h-[44px] flex items-center justify-between px-4 py-2 rounded border border-navy-outline bg-dark-container text-white text-[13px] font-medium hover:border-orange transition-colors duration-[120ms] ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange"
              >
                <span>WhatsApp</span>
                <AppIcon
                  name="arrow"
                  class="w-4 h-4 transition-transform duration-[120ms] ease-out group-hover:translate-x-1"
                />
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
