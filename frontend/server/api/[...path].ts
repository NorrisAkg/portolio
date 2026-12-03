export default defineEventHandler(event => {
  return forwardToOrigin(event, useRuntimeConfig(event).legacyOrigin)
})
