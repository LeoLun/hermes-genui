// Builds the chart gallery into preview/out/ and prints the file:// address to open in a browser.
//   node preview.mjs        build the page
//   node preview.mjs --open build it and open the page in the default browser
// It renders the plugin's real block components (src/preview/main.tsx) with React bundled in, so hovering, the arrow
// keys and the light/dark switch all work; nothing is sent anywhere and Hermes is not needed.
import { build } from "esbuild";
import { mkdirSync, writeFileSync } from "node:fs";
import { execFile } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "preview", "out");
mkdirSync(out, { recursive: true });

await build({
  entryPoints: [join(here, "src", "preview", "main.tsx")],
  outfile: join(out, "bundle.js"),
  bundle: true,
  // A classic script, so the page opens straight from file:// with no server and no module CORS.
  format: "iife",
  jsx: "automatic",
  target: "es2022",
  loader: { ".css": "text" },
  legalComments: "none",
  logLevel: "warning",
});

const page = pathToFileURL(join(out, "index.html")).href;
writeFileSync(join(out, "index.html"), `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>hermes-genui · chart preview</title>
    <style>
      * { box-sizing: border-box; }
      html, body { margin: 0; }
      body { font: 14px -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", sans-serif; }
    </style>
  </head>
  <body>
    <div id="root"></div>
    <script src="bundle.js"></script>
  </body>
</html>
`);

console.log(`Built ${page}`);
if (process.argv.includes("--open")) {
  const open = process.platform === "darwin" ? "open" : process.platform === "win32" ? "explorer" : "xdg-open";
  execFile(open, [join(out, "index.html")]);
}
