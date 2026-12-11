import { fileURLToPath } from "node:url";

/** Mount a public page for each published form on a server-rendered Astro site. */
export function formPages({ pluginId = "quixforms" } = {}) {
  return {
    name: "quixforms-form-pages",
    hooks: {
      "astro:config:setup"({ injectRoute, updateConfig }) {
        updateConfig({ vite: { define: { __QUIXFORMS_PAGE_PLUGIN_ID__: JSON.stringify(pluginId) } } });
        injectRoute({
          pattern: "/forms/[id]",
          entrypoint: fileURLToPath(new URL("./PublicForm.astro", import.meta.url)),
          prerender: false,
        });
      },
    },
  };
}
