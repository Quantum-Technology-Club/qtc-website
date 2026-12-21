import {
  FRONTEND_CLIENT_HEADER,
  FRONTEND_CLIENT_VALUE,
} from './frontend-gate-constants'

export async function frontendFetch(
  input: RequestInfo | URL,
  init: RequestInit = {},
): Promise<Response> {
  const headers = new Headers(init.headers)
  headers.set(FRONTEND_CLIENT_HEADER, FRONTEND_CLIENT_VALUE)

  return fetch(input, {
    ...init,
    credentials: 'same-origin',
    headers,
  })
}
