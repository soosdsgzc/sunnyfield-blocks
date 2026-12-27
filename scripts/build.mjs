import { palette } from "./tokens.mjs";
import { build } from "esbuild";
import { DESKTOP_LABELS } from "../src/input/actions.js";
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";

process.chdir(fileURLToPath(new URL("../", import.meta.url)));
const options = {
  bundle: true,
  write: false,
  format: "iife",
  minify: true,
  target: ["es2020"],
  legalComments: "inline",
};
const worker = await build({
  ...options,
  entryPoints: ["src/world/worker.js"],
});
const pathWorker = await build({
  ...options,
  entryPoints: ["src/world/path-worker.js"],
});
const lifeWorker = await build({
  ...options,
  entryPoints: ["src/world/life-worker.js"],
});
const main = await build({
  ...options,
  entryPoints: ["src/main.js"],
  define: {
    __LIFE__: JSON.stringify(lifeWorker.outputFiles[0].text),
    __PATH__: JSON.stringify(pathWorker.outputFiles[0].text),
    __WORKER_SOURCE__: JSON.stringify(worker.outputFiles[0].text),
  },
});
const copy = JSON.parse(await readFile("src/ui/template-copy.json", "utf8"));
const templateWithCopy = (
  await readFile("src/ui/template.html", "utf8")
).replace(/{{COPY:(\w+)}}/g, (_, id) => {
  if (typeof copy[id] !== "string") throw new Error("界面文案缺失 " + id);
  return copy[id];
});
const template = templateWithCopy.replace(
  /\{\{key:(\w+)\}\}/g,
  (_, action) =>
    `<span data-action-key="${action}">${DESKTOP_LABELS[action] || action}</span>`,
);
const license = await readFile("node_modules/three/LICENSE", "utf8");
const styledTemplate = template.replace(
  "/*__STYLE__*/",
  palette(
    (await readFile("src/ui/styles.css", "utf8")) +
      "\n" +
      (await readFile("src/ui/timber.css", "utf8")) +
      "\n" +
      (await readFile("src/ui/hud.css", "utf8")),
  ),
);
const html =
  styledTemplate.replace("/*__GAME__*/", () =>
    main.outputFiles[0].text.replace(/<\/script/gi, "<\\/script"),
  ) +
  "\n<!-- Bundled Three.js: " +
  license +
  " -->\n";
if (/<(?:script|link)[^>]+(?:src|href)=["']https?:/i.test(html))
  throw Error("构建含有外链");
for (const file of ["晴野方块.html", "index.html"]) await writeFile(file, html);
console.log(
  JSON.stringify({
    file: "晴野方块.html",
    bytes: Buffer.byteLength(html),
    sha256: createHash("sha256").update(html).digest("hex"),
    worker: "inline Blob",
    assets: "inline",
  }),
);
