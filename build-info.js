const env = import.meta.env ?? globalThis?.process?.env
export const USE_CUSTOM_TRACKS = env?.VITE_USE_CUSTOM_TRACKS === 'true'

export const IS_MODERATION_BUILD = typeof __MODERATION_SESSION__ !== 'undefined' && !!__MODERATION_SESSION__
export const IS_DEVELOPMENT_BUILD = (env.NODE_ENV || env.MODE) === 'development'
