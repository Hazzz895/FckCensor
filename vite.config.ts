import path from 'node:path'
import { readFileSync, existsSync } from 'node:fs'

import { addonPlugin, defineAddonManifest } from '@pulsesync/addon-sdk/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type UserConfig } from 'vite'

import { settings } from './src/settings.ts'

export default defineConfig(async ({ mode }) => {
    Object.assign(process.env, loadEnv(mode, process.cwd(), ''))
    process.env.NODE_ENV = process.env.NODE_ENV || mode
    process.env.MODE = mode
    const file = path.resolve('.pulsesync-dev/moderation-session.json')
    const moderation =
        mode === 'development' && process.env.SUPABASE_TOKEN?.trim() && existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null
    return addonBuild(mode, moderation)
})

export async function addonBuild(mode: string, moderation?: { session: string; port: number }): Promise<UserConfig> {
    const { default: addonConfig } = await import('./addon.config.mjs')
    const url = moderation ? 'http://127.0.0.1:' + moderation.port : ''
    const manifest = defineAddonManifest({
        ...addonConfig,
        allowedUrls: moderation
            ? [...(addonConfig.allowedUrls ?? []), url + '/', 'https://hitmos.fm/', 'https://rus.hitmos.fm/', 'https://dw2.hitmos.fm/', 'https://dw1.hitmos.fm', 'https://pl2.hitmos.fm/', 'https://pl1.hitmos.fm/']
            : addonConfig.allowedUrls,
    })

    return {
        envPrefix: ['VITE_USE_CUSTOM_TRACKS'],
        define: {
            __MODERATION_SESSION__: JSON.stringify(moderation?.session ?? ''),
            __MODERATION_URL__: JSON.stringify(url),
        },
        resolve: {
            alias: [
                ...(!moderation
                    ? [{ find: '@/dev/moderation/options', replacement: path.resolve(import.meta.dirname, 'src/dev/moderation/disabled.ts') }]
                    : []),
                {
                    find: '@/jsx-dev-runtime',
                    replacement: path.resolve(import.meta.dirname, 'src/ui/dom-factory.ts'),
                },
                {
                    find: '@/jsx-runtime',
                    replacement: path.resolve(import.meta.dirname, 'src/ui/dom-factory.ts'),
                },
                {
                    find: '@',
                    replacement: path.resolve(import.meta.dirname, 'src'),
                },
            ],
        },
        plugins: [
            react(),
            addonPlugin({
                manifest,
                settings,
                minify: mode === 'development' ? false : 'oxc',
                ...(process.env.PULSESYNC_ADDON_OUT_DIR ? { outDir: process.env.PULSESYNC_ADDON_OUT_DIR } : {}),
            }),
        ],
    }
}
