import { getRequestURL, proxyRequest } from 'h3'
import type { H3Event } from 'h3'

export function forwardToOrigin(event: H3Event, origin: string) {
  const requestUrl = getRequestURL(event)
  const target = new URL(origin)
  target.pathname = requestUrl.pathname
  target.search = requestUrl.search
  return proxyRequest(event, target.toString(), {
    streamRequest: true,
    fetchOptions: { redirect: 'manual' },
  })
}
