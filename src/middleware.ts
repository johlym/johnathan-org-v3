import { defineMiddleware } from 'astro:middleware'
import { ensureContactForm } from './lib/ensure-contact-form'
import { ensureProjectsSchema } from './lib/ensure-projects-schema'

/**
 * Seed files do not evolve an existing EmDash database. Create the projects
 * collection on the first admin/API request after deploy so it shows up under
 * Content without a manual Content Types step.
 */
export const onRequest = defineMiddleware(async (context, next) => {
  const path = context.url.pathname
  const touchesProjects =
    path.startsWith('/_emdash') || path === '/' || path.startsWith('/projects')
  if (touchesProjects) {
    const db = context.locals.emdash?.db
    if (db) {
      try {
        const created = await ensureProjectsSchema(db)
        if (created) {
          context.locals.emdash.invalidateUrlPatternCache()
        }
      } catch (error) {
        console.error('[projects-schema] Failed to ensure projects collection:', error)
      }
    }
  }

  const touchesContact = path === '/about' || path.startsWith('/_emdash')
  if (touchesContact) {
    const db = context.locals.emdash?.db
    if (db) {
      try {
        await ensureContactForm(db)
      } catch (error) {
        console.error('[contact-form] Failed to ensure the contact form:', error)
      }
    }
  }

  return next()
})
