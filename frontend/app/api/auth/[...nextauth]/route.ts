import NextAuth from 'next-auth'
import GoogleProvider from 'next-auth/providers/google'
import CredentialsProvider from 'next-auth/providers/credentials'
import TwitterProvider from 'next-auth/providers/twitter'
import InstagramProvider from 'next-auth/providers/instagram'
import FacebookProvider from 'next-auth/providers/facebook'
import { cookies } from 'next/headers'

const handler = NextAuth({
  providers: [
    TwitterProvider({
      clientId: process.env.X_CLIENT_ID!,
      clientSecret: process.env.X_CLIENT_SECRET!,
      version: '2.0',
      checks: ['pkce', 'state'],
      authorization: {
        params: {
          scope: 'tweet.read users.read offline.access',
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
      async authorize(credentials){
        const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/users/login/`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: credentials?.username,
            password: credentials?.password,
          }),
        })
        const data = await res.json() 
        if(res.ok && data){
          return{
            ...data.user,
            djangoAccessToken: data.access,
            djangoRefreshToken: data.refresh,
          } 
        }
        return null 
      },
    }),
    InstagramProvider({
      clientId: process.env.META_APP_ID!,
      clientSecret: process.env.META_APP_SECRET!,
      authorization: {
        params: {
          scope: 'instagram_graph_user_profile,instagram_graph_user_media,instagram_manage_insights'
        }
      }
    }),
    FacebookProvider({
      clientId: process.env.META_APP_ID!,
      clientSecret: process.env.META_APP_SECRET!,
      authorization: {
        params: {
          scope: 'user_profile,user_media,email,user_posts,user_likes,user_photos,public_profile,user_videos,read_insights'
        }
      }
    }),
    GoogleProvider({
      id: 'youtube', 
      name: 'YouTube',
      clientId: process.env.YOUTUBE_CLIENT_ID!,
      clientSecret: process.env.YOUTUBE_CLIENT_SECRET!,
      authorization: {
        params: {
          scope: [
            'openid',
            'email',
            'profile',
            'https://www.googleapis.com/auth/youtube.readonly',
            'https://www.googleapis.com/auth/youtube.force-ssl',
            'https://www.googleapis.com/auth/yt-analytics.readonly',
            'https://www.googleapis.com/auth/yt-analytics-monetary.readonly'
          ].join(' ')
        }
      }
    }),
    {
      id: 'tiktok',
      name: 'TikTok',
      type: 'oauth',
      version: '2.0',
      authorization: {
        url: 'https://www.tiktok.com/v2/auth/authorize/',
        params: {
          client_key: process.env.TIKTOK_CLIENT_KEY,
          scope: 'user.info.basic,user.info.profile,user.info.stats,video.list,video.insights',
          response_type: 'code',
          redirect_uri: `${process.env.NEXTAUTH_URL}/api/auth/callback/tiktok`
        }
      },
      token: {
        url: 'https://open.tiktokapis.com/v2/oauth/token/',
        async request({ client, params, checks, provider }){
          const response = await fetch(provider.token.url, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/x-www-form-urlencoded',
              'Cache-Control': 'no-cache'
            },
            body: new URLSearchParams({
              client_key: process.env.TIKTOK_CLIENT_KEY,
              client_secret: process.env.TIKTOK_CLIENT_SECRET,
              code: params.code,
              grant_type: 'authorization_code',
              redirect_uri: `${process.env.NEXTAUTH_URL}/api/auth/callback/tiktok`
            })
          })
          
          const data = await response.json()
          return{
            tokens: {
              access_token: data.access_token,
              refresh_token: data.refresh_token,
              expires_at: Date.now() + (data.expires_in * 1000)
            }
          }
        }
      },
      userinfo: {
        url: 'https://open.tiktokapis.com/v2/user/info/',
        async request({ tokens, provider }) {
          const response = await fetch(provider.userinfo.url + '?fields=open_id,union_id,avatar_url,avatar_url_100,avatar_url_200,display_name,bio_description,profile_deep_link,is_verified,follower_count,following_count,likes_count,video_count', {
            headers: {
              'Authorization': `Bearer ${tokens.access_token}`
            }
          })
          
          const data = await response.json()
          return data.data?.user || data.data
        }
      },
      profile(profile){
        return{
          id: profile.open_id,
          name: profile.display_name,
          email: null, 
          image: profile.avatar_url_200 || profile.avatar_url_100 || profile.avatar_url,
          username: profile.display_name,
          follower_count: profile.follower_count,
          following_count: profile.following_count,
          likes_count: profile.likes_count,
          video_count: profile.video_count,
          is_verified: profile.is_verified,
          bio: profile.bio_description,
          profile_url: profile.profile_deep_link
        }
      },
      clientId: process.env.TIKTOK_CLIENT_KEY,
      clientSecret: process.env.TIKTOK_CLIENT_SECRET,
    }
  ],
  pages: {
    signIn: '/login',
  },
  callbacks: {
    async signIn({ user, account }){
      if(account && ['twitter', 'google', 'credentials', 'instagram', 'facebook', 'youtube'].includes(account.provider)){
        return true 
      }
      return false 
    },
    
    async redirect({ url, baseUrl }){
      if(url.startsWith('/')) return `${baseUrl}${url}` 
      if(url.startsWith(baseUrl)) return url 
      return baseUrl 
    },

    async jwt({ token, user, account }){
      if(account && user){
        let djangoAccessToken = null
        let djangoRefreshToken = null
        let userInfo = null 

        if(account.provider === 'credentials'){
          djangoAccessToken = user.djangoAccessToken 
          djangoRefreshToken = user.djangoRefreshToken 
          userInfo = {
            id: user.id,
            email: user.email,
            first_name: user.first_name,
            last_name: user.last_name,
            username: user.username,
            is_pro: user.is_pro ?? false
          } 
          
          token.id = user.id 
          token.userId = user.id 
          token.email = user.email 
          token.first_name = user.first_name 
          token.last_name = user.last_name 
          token.username = user.username 
          token.is_pro = user.is_pro ?? false 
          token.provider = 'credentials' 
        }
        
        if(account.provider === 'google'){
          try{
            const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/users/oauth/`, {
              method: 'POST',
              headers: { 
                'Content-Type': 'application/json' ,
              },
              body: JSON.stringify({
                provider: account.provider,
                provider_id: account.providerAccountId,
                email: user.email,
                name: user.name,
                username: user.username || user.name?.replace(/\s+/g, '_').toLowerCase(),
              }),
            }) 
            
            if(response.ok){
              const userData = await response.json()
              djangoAccessToken = userData.access
              djangoRefreshToken = userData.refresh
              userInfo = {
                id: userData.user.id,
                email: userData.user.email,
                first_name: userData.user.first_name,
                last_name: userData.user.last_name,
                username: userData.user.username,
                is_pro: userData.user.is_pro
              }
              
              token.id = userData.user.id
              token.userId = userData.user.id
              token.email = userData.user.email
              token.first_name = userData.user.first_name
              token.last_name = userData.user.last_name
              token.username = userData.user.username
              token.is_pro = userData.user.is_pro
              token.provider = 'google'
            }
          }
          catch(error){
            console.error('Failed to create/get Google OAuth user:', error) 
          }
        }
        
        if(account.provider === 'twitter'){
          try{
            token.linked = false
            token.linkingError = false

            console.log('starting twitter linking')
            const cookieStore = await cookies()
            const existingUserInfo = cookieStore.get('user-info')
            const existingDjangoAccessToken = cookieStore.get('django-access-token')
            const existingDjangoRefreshToken = cookieStore.get('django-refresh-token')

            if(existingDjangoAccessToken && existingDjangoRefreshToken && existingUserInfo){
              console.log('All info present so continue linking')
             
              const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/socials/connections/`, {
                method: 'POST',
                headers: { 
                  'Content-Type': 'application/json' ,
                  'Authorization': `Bearer ${existingDjangoAccessToken.value}`
                },
                body: JSON.stringify({
                  platform: account.provider,
                  external_user_id: account.providerAccountId,
                  username: account.username || account.profile?.username || '',
                  profile_url: account.username ? `https://twitter.com/${account.username}` : '',
                  avatar_url: account.profile?.profile_image_url || '',
                  access_token: account.access_token,
                  refresh_token: account.refresh_token,
                  token_expiration: new Date(Date.now() + 3600 * 1000).toISOString(),
                }),
              }) 

              if(response.ok){
                console.log('twitter account linked')
                token.linked = true
                token.linkingError = false
              }
              else{
                const errorData = await response.json()
                console.error('Error in linking response')
                token.linked = false
                token.linkingError = true
              }
            }
            else{
              console.error('Cookies missing')
            }
          }
          catch(error){
            console.error('Error linking twitter account: ', error)
            token.linked = false
            token.linkingError = true
          }
        }
        if(account.provider === 'instagram'){
          try{
            token.linked = false
            token.linkingError = false

            const cookieStore = await cookies()
            const existingUserInfo = cookieStore.get('user-info')
            const existingDjangoAccessToken = cookieStore.get('django-access-token')
            const existingDjangoRefreshToken = cookieStore.get('django-refresh-token')

            if(existingUserInfo && existingDjangoAccessToken && existingDjangoRefreshToken){
              const response = await fetch('https://graph.instagram.com/access_token', {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: new URLSearchParams({
                  grant_type: 'ig_exchange_token', 
                  client_secret: process.env.META_APP_SECRET,
                  access_token: account.access_token!
                })
              })

              if(response.ok){
                const data = await response.json()

                const finalAccessToken = data.access_token
                const tokenExpiration =  new Date(Date.now() + data.expires_in * 1000).toISOString()

                const linkResponse = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/socials/connections/`, {
                  method: 'POST',
                  headers: { 
                    'Content-Type': 'application/json' ,
                    'Authorization': `Bearer ${existingDjangoAccessToken.value}`
                  },
                  body: JSON.stringify({
                    platform: account.provider,
                    external_user_id: account.providerAccountId,
                    username: user.username || '',
                    profile_url: user.username ? `https://instagram.com/${user.username}` : '',
                    avatar_url: '',
                    access_token: finalAccessToken,
                    refresh_token: '',  
                    token_expiration: tokenExpiration,
                  }),
                }) 

                if(response.ok){
                  console.log('instagram account linked')
                  token.linked = true
                  token.linkingError = false
                }
                else{
                  const errorData = await response.json()
                  console.error('Error in instagram linking response:', errorData)
                  token.linked = false
                  token.linkingError = true
                }
              }
            }
            else{
              console.error('Cookies missing')
            }
          }
          catch(error){
            console.error('Error linking instagram account: ', error)
            token.linked = false
            token.linkingError = true
          }
        }
        if(account.provider === 'facebook'){
          try{
            token.linked = false
            token.linkingError = false

            const cookieStore = await cookies()
            const existingUserInfo = cookieStore.get('user-info')
            const existingDjangoAccessToken = cookieStore.get('django-access-token')
            const existingDjangoRefreshToken = cookieStore.get('django-refresh-token')

            if(existingUserInfo && existingDjangoAccessToken && existingDjangoRefreshToken){
              const response = await fetch('https://graph.facebook.com/v18.0/oauth/access_token', {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: new URLSearchParams({
                  grant_type: 'fb_exchange_token', 
                  client_id: process.env.META_APP_ID!,
                  client_secret: process.env.META_APP_SECRET!,
                  access_token: account.access_token!
                })
              })

              if(response.ok){
                const data = await response.json()

                const finalAccessToken = data.access_token
                const tokenExpiration =  new Date(Date.now() + data.expires_in * 1000).toISOString()

                const linkResponse = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/socials/connections/`, {
                  method: 'GET',
                  headers: { 
                    'Content-Type': 'application/json' ,
                    'Authorization': `Bearer ${existingDjangoAccessToken.value}`
                  },
                  body: JSON.stringify({
                    platform: account.provider,
                    external_user_id: account.providerAccountId,
                    username: user.username || '',
                    profile_url: user.username ? `https://instagram.com/${user.username}` : '',
                    avatar_url: '',
                    access_token: finalAccessToken,
                    refresh_token: '',  
                    token_expiration: tokenExpiration,
                  }),
                }) 

                if(response.ok){
                  console.log('facebook account linked')
                  token.linked = true
                  token.linkingError = false
                }
                else{
                  const errorData = await response.json()
                  console.error('Error in facebook linking response:', errorData)
                  token.linked = false
                  token.linkingError = true
                }
              }
            }
            else{
              console.error('Cookies missing')
            }
          }
          catch(error){
            console.error('Error linking instagram account: ', error)
            token.linked = false
            token.linkingError = true
          }
        }
        if(account.provider === 'youtube'){
          try{
            token.linked = false
            token.linkingError = false

            const cookieStore = await cookies()
            const existingUserInfo = cookieStore.get('user-info')
            const existingDjangoAccessToken = cookieStore.get('django-access-token')
            const existingDjangoRefreshToken = cookieStore.get('django-refresh-token')

            if(existingUserInfo && existingDjangoAccessToken && existingDjangoRefreshToken){
              const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/socials/connections/`, {
                method: 'POST',
                headers: { 
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer ${existingDjangoAccessToken.value}`
                },
                body: JSON.stringify({
                  platform: 'youtube',
                  external_user_id: account.providerAccountId,
                  username: user.email, 
                  profile_url: `https://www.youtube.com/channel/${account.providerAccountId}`,
                  avatar_url: user.image || '',
                  access_token: account.access_token,
                  refresh_token: account.refresh_token,
                  token_expiration: new Date(Date.now() + 3600 * 1000).toISOString(), 
                }),
              })

              if(response.ok){
                console.log('YouTube account linked')
                token.linked = true
                token.linkingError = false
              }
              else{
                const errorData = await response.json()
                console.error('Error in YouTube linking response:', errorData)
                token.linked = false
                token.linkingError = true
              }
            }
            else{
              console.error('Cookies missing')
            }
          }
          catch(error){
            console.error('Error linking YouTube account:', error)
            token.linked = false
            token.linkingError = true
          }
        }
        if(account.provider === 'tiktok'){
          try{
            token.linked = false
            token.linkingError = false

            const cookieStore = await cookies()
            const existingUserInfo = cookieStore.get('user-info')
            const existingDjangoAccessToken = cookieStore.get('django-access-token')
            const existingDjangoRefreshToken = cookieStore.get('django-refresh-token')

            if(existingUserInfo && existingDjangoAccessToken && existingDjangoRefreshToken){
              const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/socials/connections/`, {
                method: 'POST',
                headers: { 
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer ${existingDjangoAccessToken.value}`
                },
                body: JSON.stringify({
                  platform: 'tiktok',
                  external_user_id: account.providerAccountId,
                  username: user.username || user.name,
                  profile_url: user.profile_url || '',
                  avatar_url: user.image || '',
                  access_token: account.access_token,
                  refresh_token: account.refresh_token,
                  token_expiration: new Date(account.expires_at).toISOString(),
                }),
              })

              if(response.ok){
                console.log('TikTok account linked')
                token.linked = true
                token.linkingError = false
              } else {
                const errorData = await response.json()
                console.error('Error in TikTok linking response:', errorData)
                token.linked = false
                token.linkingError = true
              }
            } else {
              console.error('Cookies missing')
            }
          } catch(error){
            console.error('Error linking TikTok account:', error)
            token.linked = false
            token.linkingError = true
          }
        }
        if(djangoAccessToken || djangoRefreshToken || userInfo){
          try{
            const cookieStore = await cookies()
            
            if(djangoAccessToken && djangoRefreshToken){
              const existingAccessToken = cookieStore.get('django-access-token')
              if(!existingAccessToken){
                cookieStore.set('django-access-token', djangoAccessToken, {
                  httpOnly: true,
                  secure: process.env.NODE_ENV === 'production',
                  sameSite: 'lax',
                  maxAge: 60 * 60 * 24 * 365,
                  path: '/'
                })
              }
              const existingRefreshToken = cookieStore.get('django-refresh-token')
              if(!existingRefreshToken){
                cookieStore.set('django-refresh-token', djangoRefreshToken, {
                  httpOnly: true,
                  secure: process.env.NODE_ENV === 'production',
                  sameSite: 'lax',
                  maxAge: 60 * 60 * 24 * 365,
                  path: '/'
                })
              }
            }
            if(userInfo){
              cookieStore.set('user-info', JSON.stringify(userInfo), {
                httpOnly: false, 
                secure: process.env.NODE_ENV === 'production',
                sameSite: 'lax',
                maxAge: 60 * 60 * 24 * 30, 
                path: '/'
              })
            }
          } 
          catch(error){
            console.error('Failed to set cookies:', error)
          }
        }
      }
      
      if(token.socialAccountExpiry && Date.now() > token.socialAccountExpiry){
        delete token.socialAccount
        delete token.pendingSocialLink
        delete token.socialAccountExpiry
      }
      
      return token
    },
    
    async session({ session, token }){
      session.user = {
        ...session.user,
        id: token.id,
        email: token.email,
        first_name: token.first_name,
        last_name: token.last_name,
        username: token.username,
        is_pro: token.is_pro ?? false,
      }
      session.provider = token.provider
      session.userId = token.userId

      session.linked = token.linked
      session.linkingError = token.linkingError
      
      if(token.socialAccount && token.pendingSocialLink && token.socialAccountExpiry && Date.now() < token.socialAccountExpiry){
        session.socialAccount = token.socialAccount
        session.pendingSocialLink = true
      }
         
      return session
    },
  },
  events: {
    async signOut(){
      try{
        const cookieStore = await cookies()
        cookieStore.delete('django-access-token')
        cookieStore.delete('django-refresh-token')
        cookieStore.delete('user-info')
        console.log('Cookies cleared on sign out')
      } 
      catch(error){
        console.error('Failed to clear cookies:', error)
      }
    }
  },
  session: {
    strategy: 'jwt',
  },
  secret: process.env.NEXTAUTH_SECRET,
})

export { handler as GET, handler as POST }
