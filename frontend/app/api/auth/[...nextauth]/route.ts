import NextAuth from 'next-auth';
import GoogleProvider from 'next-auth/providers/google';
import CredentialsProvider from 'next-auth/providers/credentials';
import * as jwt from 'jsonwebtoken'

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
        const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/users/login/`, {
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
      if (user) {
        const payload = {
          id: user.id,
          email: user.email,
          is_pro: user.is_pro ?? false,
          first_name: user.first_name,
          last_name: user.last_name,
          username: user.username
        }

        token.accessToken = jwt.sign(payload, process.env.NEXTAUTH_SECRET!, {
          algorithm: 'HS256',
          expiresIn: '1h',
        })
      }

      // Session { strategy: 'jwt' } means everything below is otherwise frozen
      // at sign-in — is_pro would stay stale after a Stripe purchase without
      // this. Triggered by calling useSession()'s update() client-side.
      if (trigger === 'update' && token.accessToken) {
        const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/users/me/`, {
          headers: { Authorization: `Bearer ${token.accessToken}` },
        })

        if (res.ok) {
          const me = await res.json()
          token.is_pro = me.is_pro
          token.accessToken = jwt.sign(
            {
              id: token.id,
              email: token.email,
              is_pro: me.is_pro,
              first_name: token.first_name,
              last_name: token.last_name,
              username: token.username,
            },
            process.env.NEXTAUTH_SECRET!,
            { algorithm: 'HS256', expiresIn: '1h' }
          )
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
