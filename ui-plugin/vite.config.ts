import { defineConfig, type Plugin } from "vite";
import vue from "@vitejs/plugin-vue";
import path from "node:path";

const HALO_SHARED_EXTERNALS = [
  "vue",
  "vue-router",
  "pinia",
  "axios",
  "@formkit/vue",
  "@formkit/core",
  "@halo-dev/ui-shared",
  "@halo-dev/components",
  "@halo-dev/richtext-editor",
  "@halo-dev/api-client",
];

function haloUiPluginManifest(): Plugin {
  return {
    name: "halo-theme-ui-plugin-manifest",
    enforce: "post",
    generateBundle(_options, bundle) {
      let entryFile = "";
      let styleFile = "";

      for (const [fileName, output] of Object.entries(bundle)) {
        if (output.type === "chunk" && output.isEntry) {
          entryFile = `./${fileName}`;
        } else if (output.type === "asset" && fileName.endsWith(".css")) {
          styleFile = `./${fileName}`;
        }
      }

      if (!entryFile) {
        this.error("ui-plugin build did not produce an entry chunk.");
      }

      const manifest: Record<string, string> = {
        format: "esm",
        entry: entryFile,
      };
      if (styleFile) {
        manifest.style = styleFile;
      }

      this.emitFile({
        type: "asset",
        fileName: "ui-plugin.json",
        source: `${JSON.stringify(manifest, null, 2)}\n`,
      });
    },
  };
}

export default defineConfig({
  base: "/themes/theme-vcard-portfolio/ui-plugin/",
  plugins: [vue(), haloUiPluginManifest()],
  define: {
    "process.env.NODE_ENV": JSON.stringify("production"),
  },
  build: {
    outDir: path.resolve(__dirname, "dist"),
    emptyOutDir: true,
    cssCodeSplit: false,
    lib: {
      entry: path.resolve(__dirname, "src/index.ts"),
      formats: ["es"],
    },
    rollupOptions: {
      external: (id) =>
        HALO_SHARED_EXTERNALS.some(
          (pkg) => id === pkg || id.startsWith(`${pkg}/`)
        ),
      output: {
        entryFileNames: "index-[hash].js",
        chunkFileNames: "chunk-[hash].js",
        assetFileNames: "[name]-[hash][extname]",
        exports: "default",
      },
    },
  },
});
