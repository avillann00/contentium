import NextAuth from 'next-auth'

declare module 'next-auth' {
  interface User {
    id?: string;
    first_name?: string;
    last_name?: string;
    username?: string;
    is_pro?: boolean;
    accessToken?: string;
    refreshToken?: string;
  }

  interface Session {
    user: {
      id?: string;
      email?: string | null;
      name?: string | null;
      image?: string | null;
      first_name?: string;
      last_name?: string;
      username?: string;
      is_pro?: boolean;
    };
    accessToken?: string;
    refreshToken?: string;
    provider?: string;
    providerAccountId?: string;
    userId?: string;
    djangoAccessToken?: string;
    socialAccount?: {
      provider: string;
      accessToken: string;
      refreshToken?: string;
      avatarUrl?: string;
      profileUrl?: string;
      username?: string;
      email?: string;
      id?: string;
    };
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    accessToken?: string;
    refreshToken?: string;
    provider?: string;
    providerAccountId?: string;
    djangoAccessToken?: string;
    djangoRefreshToken?: string;
    id?: string;
    userId?: string;
    email?: string;
    first_name?: string;
    last_name?: string;
    username?: string;
    is_pro?: boolean;
    socialAccount?: {
      provider: string;
      accessToken: string;
      refreshToken?: string;
      avatarUrl?: string;
      profileUrl?: string;
      username?: string;
      email?: string;
      id?: string;
    };
  }
}

declare module 'next-auth/adapters' {
  interface AdapterUser {
    id: string;
    first_name?: string;
    last_name?: string;
    username?: string;
    is_pro?: boolean;
  }
}
