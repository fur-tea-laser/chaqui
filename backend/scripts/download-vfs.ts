import { ensureDir } from "https://deno.land/std@0.224.0/fs/ensure_dir.ts";
import { join } from "https://deno.land/std@0.224.0/path/mod.ts";

const VERSION = "v0.0.21";
const ASSET = "git-sqlite-vfs-linux-arm64.tar.gz";
const URL = `https://github.com/fur-tea-laser/git-sqlite-vfs/releases/download/${VERSION}/${ASSET}`;

const vfsDir = join(Deno.cwd(), "vfs");
await ensureDir(vfsDir);

const tarPath = join(vfsDir, ASSET);

console.log(`Downloading ${URL}...`);
const response = await fetch(URL);
if (!response.ok) {
  console.error(`Failed to download VFS: ${response.statusText}`);
  Deno.exit(1);
}

const file = await Deno.open(tarPath, { create: true, write: true });
await response.body?.pipeTo(file.writable);

console.log(`Downloaded to ${tarPath}. Extracting...`);
const command = new Deno.Command("tar", {
  args: ["-xzf", ASSET],
  cwd: vfsDir,
});
const output = await command.output();
if (!output.success) {
  console.error("Extraction failed:");
  console.error(new TextDecoder().decode(output.stderr));
  Deno.exit(1);
}

console.log("VFS download and extraction complete.");