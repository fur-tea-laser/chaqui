import * as esbuild from "esbuild"
import { sassPlugin } from "esbuild-sass-plugin"
import { renderToString } from "preact-render-to-string"
import { h } from "preact"
import { ClientIndex } from "../source/ClientIndex.tsx"

await buildClient({
  outputDirectoryPath: './client'
});

async function buildClient({
  outputDirectoryPath
}: {
  outputDirectoryPath: string
}) {
  await esbuild.build({
    entryPoints: ["source/main.tsx"],
    bundle: true,
    outdir: `${outputDirectoryPath}`,
    minify: true,
    sourcemap: true,
    format: "esm",
    target: ["es2020"],
    plugins: [
      // 1. Handle CSS Modules first
      sassPlugin({
        filter: /\.module\.scss$/,
        type: "local-css", // This creates the JS 'styles' object automatically
      }),
      // 2. Handle standard SCSS (global styles)
      sassPlugin({
        filter: /\.scss$/,
        type: "css",
      }),
    ],
    jsxFactory: "h",
    jsxFragment: "Fragment",
    inject: ["./source/preact-shim.ts"],
  });
  const indexHtml = renderToString(
    h(ClientIndex, {
      bundleUrl: "/main.js",
      cssUrl: "/main.css",
    }),
  )
  await Deno.writeTextFile(
    `${outputDirectoryPath}/index.html`,
    `<!DOCTYPE html>${indexHtml}`,
  )
  console.log("⚡ Build complete");
  Deno.exit();
}