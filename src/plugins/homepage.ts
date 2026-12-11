/**
 * Homepage hero copy, edited in EmDash under the Homepage plugin settings.
 * Defaults live in src/lib/hero-copy.ts and are not written until someone saves.
 */
import { fileURLToPath } from 'node:url'
import { definePlugin } from 'emdash'
import type { PluginDescriptor, ResolvedPlugin } from 'emdash'
import { DEFAULT_HERO_HEADLINE, DEFAULT_HERO_LEDE } from '../lib/hero-copy'

export function createPlugin(): ResolvedPlugin {
  return definePlugin({
    id: 'homepage',
    displayName: 'Homepage',
    description: 'Headline and lede shown in the homepage hero.',
    version: '1.0.0',
    admin: {
      settingsSchema: {
        headline: {
          type: 'string',
          label: 'Hero headline',
          description: 'Shown as the homepage heading. Blank uses the current line.',
          default: DEFAULT_HERO_HEADLINE,
        },
        lede: {
          type: 'string',
          label: 'Hero lede',
          description: 'The sentence under the homepage heading. Blank uses the current line.',
          multiline: true,
          default: DEFAULT_HERO_LEDE,
        },
      },
    },
  })
}

export function homepagePlugin(): PluginDescriptor {
  return {
    id: 'homepage',
    displayName: 'Homepage',
    description: 'Headline and lede shown in the homepage hero.',
    version: '1.0.0',
    entrypoint: fileURLToPath(new URL('./homepage.ts', import.meta.url)),
    format: 'native',
  }
}

export default createPlugin
