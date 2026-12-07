import { haloThemePlugin } from "@halo-dev/vite-plugin-halo-theme";
import { defineConfig, type Plugin } from "vite";

/**
 * Converts Vite's theme asset paths (/themes/<theme-name>/assets/...)
 * into Halo's standard Thymeleaf context-relative asset expressions
 * (`th:href="@{/assets/...}"` and `th:src="@{/assets/...}"`) so the theme
 * works reliably both at root `/` and under reverse-proxy subpaths.
 */
function haloThymeleafAssetRewritePlugin(themeName: string): Plugin {
  const prefix = `/themes/${themeName}/assets/`;

  return {
    name: "halo-thymeleaf-asset-rewrite",
    enforce: "post",
    transformIndexHtml: {
      order: "post",
      handler(html) {
        return html
          .replace(
            new RegExp(`(<link\\b[^>]*?)\\bhref="${prefix}([^"]+)"`, "g"),
            `$1href="${prefix}$2" th:href="@{/assets/$2}"`
          )
          .replace(
            new RegExp(`(<script\\b[^>]*?)\\bsrc="${prefix}([^"]+)"`, "g"),
            `$1src="${prefix}$2" th:src="@{/assets/$2}"`
          );
      },
    },
    generateBundle(_opts, bundle) {
      const imgRe = new RegExp(`(<img\\b(?![^>]*\\bth:src=)[^>]*?)\\bsrc="${prefix}([^"]+)"`, "g");
      for (const item of Object.values(bundle)) {
        if (item.type === "asset" && item.fileName.endsWith(".html") && typeof item.source === "string") {
          item.source = item.source.replace(imgRe, `$1src="${prefix}$2" th:src="@{/assets/$2}"`);
        }
      }
    },
  };
}

export default defineConfig({
  plugins: [
    haloThemePlugin(),
    haloThymeleafAssetRewritePlugin("theme-vcard-portfolio"),
  ],
  build: {
    cssCodeSplit: false,
  },
});
