import { Database } from "@db/sqlite";
import { PrismaClient } from "../generated/client/client.ts";
import { PrismaJsrSqliteAdapterFactory } from "./sqlite-adapter.ts";
import { join } from "https://deno.land/std@0.224.0/path/mod.ts";

// Set up paths
const projectRoot = Deno.cwd();
const dbPath = join(projectRoot, "dev.db");
const vfsExtensionPath = join(projectRoot, "vfs", "gitvfs.so");

// 1. Use a dummy in-memory database to load the extension globally
const dummyDb = new Database(":memory:");
dummyDb.enableLoadExtension = true;
dummyDb.loadExtension(vfsExtensionPath);
dummyDb.close();

// 2. Instantiate actual @db/sqlite database utilizing the custom VFS
export const sqliteDb = new Database(dbPath, { vfs: "git" } as any);

// 3. Instantiate the custom Prisma driver adapter
const adapter = new PrismaJsrSqliteAdapterFactory(sqliteDb);

// 4. Instantiate PrismaClient with the custom adapter
export const prisma = new PrismaClient({ adapter });

export default prisma;
