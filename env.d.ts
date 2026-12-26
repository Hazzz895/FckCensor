declare const __MODERATION_SESSION__: string
declare const __MODERATION_URL__: string
interface ImportMetaEnv {
    readonly VITE_GROQ_TOKEN?: string
    readonly VITE_USE_CUSTOM_TRACKS?: 'true' | 'false'
    readonly MODE: 'development' | 'production'
    readonly DEV: false
    readonly PROD: true
}

interface ImportMeta {
    readonly env: ImportMetaEnv
}
