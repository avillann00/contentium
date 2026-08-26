import NextAuth from 'next-auth';
import GoogleProvider from 'next-auth/providers/google';
import CredentialsProvider from 'next-auth/providers/credentials';
import * as jwt from 'jsonwebtoken'

// NEXT_PUBLIC_API_URL is inlined into the browser bundle at Docker *build*
// time, so it can't reference infrastructure (like an ALB) that doesn't
// exist yet at that point - in that deployment it's set to "" and browser
// calls go same-origin through path-based ALB routing instead. But the
// calls in this file run server-side (no browser origin to resolve a
// relative URL against), so they need an absolute URL. INTERNAL_API_URL is
// a server-only env var (no NEXT_PUBLIC_ prefix - never reaches the client
// bundle) read at request time, so it can safely be set later, at ECS
// runtime, from a value Terraform only knows after creating the ALB.
// Unset locally/in docker-compose, where NEXT_PUBLIC_API_URL is already an
// absolute URL and works fine server-side too.
const API_URL = process.env.INTERNAL_API_URL || process.env.NEXT_PUBLIC_API_URL

type AuthoritativeUser = {
  id: number
  email: string
  is_pro: boolean
  first_name: string
  last_name: string
  username: string
}

async function fetchAuthoritativeUser(email: string): Promise<AuthoritativeUser | null> {
  // A provisional, minimal token is enough to call our own /users/me/ - the
  // backend's get_current_user dependency identifies by the `email` claim
  // alone (get-or-create), it doesn't need is_pro to already be correct.
  const provisionalToken = jwt.sign({ email }, process.env.NEXTAUTH_SECRET!, {
    algorithm: 'HS256',
    expiresIn: '1h',
  })

  try {
    const res = await fetch(`${API_URL}/users/me/`, {
      headers: { Authorization: `Bearer ${provisionalToken}` },
    })
    if (!res.ok) return null
    return await res.json()
  } catch {
    return null
  }
}

const handler = NextAuth({
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
    CredentialsProvider({
      name: 'Credentials',
      credentials: {
        username: { label: 'Username', type: 'text' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        const res = await fetch(`${API_URL}/users/login/`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: credentials?.username,
            password: credentials?.password,
          }),
        })

        const data = await res.json();

        if (res.ok && data) {
          return data.user;
        }

        return null
      }
    })
  ],

  pages: {
    signIn: '/login', 
  },

  session: {
    strategy: 'jwt', 
  },

  callbacks: {
    async jwt({ token, user, trigger }) {
      const email = user?.email ?? (token.email as string | undefined)

      // Always re-fetch authoritative user data from our own DB by email,
      // rather than trusting whichever provider's `user` object happens to
      // be on hand: Google's OAuth profile carries no is_pro/username/etc at
      // all (only credentials' authorize() response ever did), so relying on
      // `user.is_pro` directly meant a fresh Google sign-in silently reset
      // is_pro to false regardless of real DB state. Runs both at initial
      // sign-in and on the explicit update() trigger (e.g. post-checkout).
      if (user || trigger === 'update') {
        if (email) {
          const authoritative = await fetchAuthoritativeUser(email)
          if (authoritative) {
            token.id = String(authoritative.id)
            token.email = authoritative.email
            token.is_pro = authoritative.is_pro
            token.first_name = authoritative.first_name
            token.last_name = authoritative.last_name
            token.username = authoritative.username
            token.accessToken = jwt.sign(authoritative, process.env.NEXTAUTH_SECRET!, {
              algorithm: 'HS256',
              expiresIn: '1h',
            })
          } else if (user) {
            // Backend unreachable at sign-in - fall back to whatever the
            // provider gave us rather than blocking sign-in entirely.
            const payload = {
              id: user.id,
              email: user.email,
              is_pro: user.is_pro ?? false,
              first_name: user.first_name,
              last_name: user.last_name,
              username: user.username,
            }
            token.accessToken = jwt.sign(payload, process.env.NEXTAUTH_SECRET!, {
              algorithm: 'HS256',
              expiresIn: '1h',
            })
          }
        }
      }

      return token
    },
    async session({ session, token }) {
      session.user = {
        ...session.user,
        id: token.id,
        email: token.email,
        first_name: token.first_name,
        last_name: token.last_name,
        username: token.username,
        is_pro: token.is_pro ?? false,
      }
      session.accessToken = token.accessToken

      return session
    }
  },

  secret: process.env.NEXTAUTH_SECRET, 
})

export { handler as GET, handler as POST }
