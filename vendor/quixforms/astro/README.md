# @emquix/quixforms-astro

To serve a shareable page for every published form, add the following integration to a server-rendered Astro site with React configured. Use the installed Core plugin ID shown in **Embed & setup**.

The companion is available from the source checkout. Run `npm ci`, `npm run build` and `npm run pack:candidate` in QuixForms. In your Astro site, install both matching local tarballs together:

```sh
npm install /path/to/artifacts/emquix-quixforms-engine-0.1.0.tgz /path/to/artifacts/emquix-quixforms-astro-0.1.1.tgz
```

```js
import { formPages } from '@emquix/quixforms-astro/pages';
// In the existing Astro integrations array:
formPages({ pluginId: 'YOUR_INSTALLED_PLUGIN_ID' })
```

Rebuild and deploy once. Editors can then share `/forms/FORM_ID` or copy the generated iframe into an HTML page. Sites already serving that route can keep their existing page. To place the renderer directly in a themed Astro page, use the component below.

Free QuixForms public renderer. See https://github.com/emquix-com/QuixForms for source installation and manual test guides. For a registry-installed Core, copy the form ID and generated plugin ID from Embed & setup: `<Form id="FORM_ID" pluginId="INSTALLED_PLUGIN_ID" />`. Config-managed local Core defaults to `quixforms`. Version 0.1.1 supports generated registry IDs.
