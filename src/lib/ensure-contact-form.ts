/**
 * QuixForms only renders a form that is already published in plugin storage.
 * Seed files do not create that record, so the About page ensures one exists.
 * An existing record is left alone so later edits in admin are kept.
 */

import { parseForm } from '@emquix/quixforms-engine'
import { CONTACT_EMAIL, CONTACT_FORM_ID, CONTACT_PLUGIN_ID } from './contact'

type StorageDb = {
  selectFrom(table: '_plugin_storage'): {
    select(selection: 'id'): {
      where(col: 'plugin_id', op: '=', value: string): {
        where(col: 'collection', op: '=', value: string): {
          where(col: 'id', op: '=', value: string): {
            executeTakeFirst(): Promise<{ id: string } | undefined>
          }
        }
      }
    }
  }
  insertInto(table: '_plugin_storage'): {
    values(row: {
      plugin_id: string
      collection: string
      id: string
      data: string
    }): {
      execute(): Promise<unknown>
    }
  }
}

function contactRecord() {
  const current = parseForm({
    schemaVersion: 1,
    id: CONTACT_FORM_ID,
    title: 'Contact',
    status: 'published',
    appearance: 'minimal',
    confirmation: 'Thank you. Your message has been received.',
    fields: [
      { id: 'name', type: 'name', label: 'Name', required: true },
      { id: 'email', type: 'email', label: 'Email', required: true },
      { id: 'subject', type: 'text', label: 'Subject', required: true },
      { id: 'message', type: 'paragraph', label: 'Message', required: true },
    ],
    notifications: [
      {
        to: CONTACT_EMAIL,
        enabled: true,
        subject: 'Contact form message',
        body: '{all_fields}',
      },
    ],
  })
  return { current, history: [] }
}

export async function ensureContactForm(db: unknown) {
  const storage = db as StorageDb
  const existing = await storage
    .selectFrom('_plugin_storage')
    .select('id')
    .where('plugin_id', '=', CONTACT_PLUGIN_ID)
    .where('collection', '=', 'forms')
    .where('id', '=', CONTACT_FORM_ID)
    .executeTakeFirst()
  if (existing) return false
  await storage
    .insertInto('_plugin_storage')
    .values({
      plugin_id: CONTACT_PLUGIN_ID,
      collection: 'forms',
      id: CONTACT_FORM_ID,
      data: JSON.stringify(contactRecord()),
    })
    .execute()
  return true
}
