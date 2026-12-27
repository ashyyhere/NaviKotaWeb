import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  build: {
    outDir: "dist",
    assetsInlineLimit: 16384
  },
  plugins: [{
    name: "inline-map",
    apply: "build",
    enforce: "post",
    generateBundle(_, bundle) {
      const page = bundle["index.html"];
      if (page?.type !== "asset") this.error("Missing index.html");
      let html = String(page.source);
      for (const [name, file] of Object.entries(bundle)) {
        if (file.type === "chunk" && file.isEntry) {
          const code = file.code.replace(/<\/script/gi, "<\\/script");
          html = html.replace(/<script type="module"[^>]* src="[^"]+"><\/script>/,
            () => `<script type="module">${code}</script>`);
        } else if (file.type === "asset" && name.endsWith(".css")) {
          html = html.replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${file.source}</style>`);
        } else continue;
        if (html.includes(`"./${name}"`)) this.error(`Could not inline ${name}`);
        delete bundle[name];
      }
      page.source = html;
    }
  }]
});
