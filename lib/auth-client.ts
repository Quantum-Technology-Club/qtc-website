'use client'

import { createAuthClient } from 'better-auth/react'
import {
  FRONTEND_CLIENT_HEADER,
  FRONTEND_CLIENT_VALUE,
} from './frontend-gate-constants'

export const authClient = createAuthClient({
  baseURL:
    typeof window !== 'undefined'
      ? window.location.origin
      : process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
  fetchOptions: {
    headers: {
      [FRONTEND_CLIENT_HEADER]: FRONTEND_CLIENT_VALUE,
    },
  },
})

export const { useSession, signIn, signOut, linkSocial } = authClient
