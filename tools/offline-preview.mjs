// Package the same branded page for a browser without a server or network.
import { readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
const [input, output] = process.argv.slice(2);
const dir = dirname(resolve(input));
function data(file, mime) {
  return "data:" + mime + ";base64," + readFileSync(file).toString("base64");
}
const html = readFileSync(input, "utf8")
  .replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, path) => {
    const cssFile = resolve(dir, path);
    const css = readFileSync(cssFile, "utf8").replace(
      /url\(["']?(fonts\/[^)"']+)["']?\)/g,
      (_, font) =>
        "url(" + data(resolve(dirname(cssFile), font), "font/woff2") + ")",
    );
    return "<style>" + css + "</style>";
  })
  .replace(/(?:\.\.\/|\.\/)assets\/family\/mark\.webp/g, () =>
    data(resolve(dir, "../assets/family/mark.webp"), "image/webp"),
  );
writeFileSync(output, html);
