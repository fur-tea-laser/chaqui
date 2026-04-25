import { ensureDir } from "https://deno.land/std@0.224.0/fs/ensure_dir.ts";
import { join } from "https://deno.land/std@0.224.0/path/mod.ts";

const VERSION = "fork-7.8.0";
const REPO = "caqui-sh/prisma-engines";

const os = Deno.build.os;
let arch = Deno.build.arch;

// Map Deno arch to asset arch
if (arch === "aarch64") {
  arch = "aarch64";
} else if (arch === "x86_64") {
  arch = "x86_64";
}

const assetName = `schema-engine-${os}-${arch}`;
const url = `https://github.com/${REPO}/releases/download/${VERSION}/${assetName}`;

const vfsDir = join(Deno.cwd(), "vfs");
await ensureDir(vfsDir);

const outputPath = join(vfsDir, "schema-engine");

console.log(`Downloading ${url}...`);
const response = await fetch(url);
if (!response.ok) {
  console.error(`Failed to download schema-engine: ${response.statusText}`);
  Deno.exit(1);
}

const file = await Deno.open(outputPath, { create: true, write: true, mode: 0o755 });
await response.body?.pipeTo(file.writable);

console.log(`Downloaded to ${outputPath} and set as executable.`);
