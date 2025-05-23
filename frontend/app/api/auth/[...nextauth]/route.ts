import NextAuth from 'next-auth';
import GoogleProvider from 'next-auth/providers/google';
import CredentialsProvider from 'next-auth/providers/credentials';
import TwitterProvider from 'next-auth/providers/twitter'
import * as jwt from 'jsonwebtoken'

const handler = NextAuth({
  providers: [
    TwitterProvider({
      clientId: process.env.X_CLIENT_ID!,
      clientSecret: process.env.X_CLIENT_SECRET!,
      version: "2.0",
      checks: ["pkce", "state"],
      authorization: {
        params: {
          scope: "tweet.read users.read offline.access",
        },
      },
    }),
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
        });
        const data = await res.json();
        if (res.ok && data) {
          return {
            ...data.user,
            accessToken: data.access,
            refreshToken: data.refresh,
          };
        }
        return null; 
      }
    }),
  ],
  pages: {
    signIn: '/login',
  },
  callbacks: {
    async signIn({ user, account, profile }) {
      // Allow sign in for all OAuth providers
      if (account && (account.provider === 'twitter' || account.provider === 'google')) {
        return true
      }
      // Handle credentials separately
      if (account && account.provider === 'credentials') {
        return true
      }
      return false
    },
    async redirect({ url, baseUrl }) {
      // Handle redirects properly
      console.log('Redirect called with:', { url, baseUrl })
      
      // If url is relative, make it absolute
      if (url.startsWith('/')) {
        return `${baseUrl}${url}`
      }
      // If url is on the same origin, allow it
      if (url.startsWith(baseUrl)) {
        return url
      }
      // For external URLs, redirect to baseUrl
      return baseUrl
    },
    async jwt({ token, user, account }) {
      // Handle OAuth providers (Twitter, Google)
      if (account && user) {
        if (account.provider === 'twitter') {
          // Preserve Twitter OAuth tokens
          token.accessToken = account.access_token
          token.refreshToken = account.refresh_token
          token.provider = 'twitter'
          token.providerAccountId = account.providerAccountId
        } else if (account.provider === 'google') {
          // Preserve Google OAuth tokens
          token.accessToken = account.access_token
          token.refreshToken = account.refresh_token
          token.provider = 'google'
          token.providerAccountId = account.providerAccountId
        } else if (account.provider === 'credentials') {
          // For credentials login, create your own JWT
          const payload = {
            id: user.id,
            email: user.email,
          }
          token.accessToken = jwt.sign(payload, process.env.NEXTAUTH_SECRET!, {
            algorithm: 'HS256',
            expiresIn: '1h',
          })
          token.provider = 'credentials'
        }
        
        // Always preserve user info
        token.userId = user.id
        token.email = user.email
        token.name = user.name
      }
      
      return token
    },
    async session({ session, token }) {
      // Pass tokens and user info to session
      session.accessToken = token.accessToken
      session.refreshToken = token.refreshToken
      session.provider = token.provider
      session.userId = token.userId
      session.providerAccountId = token.providerAccountId
      
      return session
    }
  },
  session: {
    strategy: 'jwt',
  },
  debug: true, // Add debug mode
  secret: process.env.NEXTAUTH_SECRET, 
});

export { handler as GET, handler as POST };
