declare namespace NodeJS {
  interface ProcessEnv {
    readonly APP_ENV?: 'development' | 'preview' | 'production';
    readonly EXPO_PUBLIC_SUPABASE_URL?: string;
    readonly EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?: string;
  }
}
