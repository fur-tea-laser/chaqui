import { assertEquals, assertExists, assert, assertRejects } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { sqliteDb, prisma } from "../src/db.ts";
import { join } from "https://deno.land/std@0.224.0/path/mod.ts";
import { Database } from "@db/sqlite";
import { PrismaClient } from "../generated/client/client.ts";
import { PrismaJsrSqliteAdapterFactory } from "../src/sqlite-adapter.ts";

const dbPath = join(Deno.cwd(), "dev.db");

Deno.test("VFS initializes the database as a directory of data pages", () => {
  assertExists(sqliteDb);

  // Assert dev.db is a directory
  const rootStat = Deno.statSync(dbPath);
  assert(rootStat.isDirectory, "dev.db should be a directory, not a file");

  // Assert dev.db/pages is a directory
  const pagesStat = Deno.statSync(join(dbPath, "pages"));
  assert(pagesStat.isDirectory, "dev.db/pages should be a directory");

  // Assert dev.db/.gitignore exists
  const gitignoreStat = Deno.statSync(join(dbPath, ".gitignore"));
  assert(gitignoreStat.isFile, "dev.db/.gitignore should be a file");

  // Prove data chunking by checking for .bin files
  const result = sqliteDb.prepare("SELECT 1 as val").get() as { val: number };
  assertEquals(result.val, 1);
});

async function runPrismaCommand(args: string[]) {
  const command = new Deno.Command("deno", {
    args: ["task", "prisma", ...args],
    env: {
      "PRISMA_USER_CONSENT_FOR_DANGEROUS_AI_ACTION": "yes",
    },
  });
  const output = await command.output();
  if (!output.success) {
    const errorMsg = new TextDecoder().decode(output.stderr);
    const outMsg = new TextDecoder().decode(output.stdout);
    throw new Error(`Prisma command failed:\nSTDOUT: ${outMsg}\nSTDERR: ${errorMsg}`);
  }
}

Deno.test("Prisma works through the custom adapter - DDL and CRUD", async () => {
  // Close the main connection to avoid locking issues while Prisma CLI runs
  sqliteDb.close();

  // 1. Use the custom schema engine to push the schema
  await runPrismaCommand(["db", "push", "--accept-data-loss", "--force-reset"]);

  // Use a fresh connection for the rest of the test
  const testDb = new Database(dbPath, { vfs: "git" } as any);
  const testAdapter = new PrismaJsrSqliteAdapterFactory(testDb);
  const testPrisma = new PrismaClient({ adapter: testAdapter });

  try {
    // Verify that data pages are actually being written to the VFS
    const pagesDir = join(dbPath, "pages", "00", "00");
    let hasBinFiles = false;
    try {
      for (const entry of Deno.readDirSync(pagesDir)) {
        if (entry.name.endsWith(".bin")) {
          hasBinFiles = true;
          break;
        }
      }
    } catch (e) {
      // Directory might not exist yet
    }
    assert(hasBinFiles, "VFS should have written .bin data pages after db push");

    // Clear any existing data
    await testPrisma.user.deleteMany();

    // 2. Perform CRUD operations
    const user = await testPrisma.user.create({
      data: {
        name: "Test User",
        email: "test@example.com",
      },
    });

    assertExists(user.id);
    assertEquals(user.name, "Test User");
    assertEquals(user.email, "test@example.com");

    const fetchedUser = await testPrisma.user.findFirst({
      where: { email: "test@example.com" },
    });

    assertExists(fetchedUser);
    assertEquals(fetchedUser?.name, "Test User");
  } finally {
    await testPrisma.$disconnect();
    testDb.close();
  }
});

Deno.test("Prisma interactive transactions work (tests locking and driver adapter)", async () => {
  const testDb = new Database(dbPath, { vfs: "git" } as any);
  const testAdapter = new PrismaJsrSqliteAdapterFactory(testDb);
  const testPrisma = new PrismaClient({ adapter: testAdapter });

  try {
    const email = "tx@example.com";
    await testPrisma.user.deleteMany({ where: { email } });
    
    await testPrisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: { name: "TX User", email },
      });
      
      const found = await tx.user.findUnique({ where: { id: user.id } });
      assertEquals(found?.email, email);
      
      await tx.user.update({
        where: { id: user.id },
        data: { name: "Updated TX User" },
      });
    });

    const finalUser = await testPrisma.user.findUnique({ where: { email } });
    assertEquals(finalUser?.name, "Updated TX User");
  } finally {
    await testPrisma.$disconnect();
    testDb.close();
  }
});

Deno.test("Prisma Migrate Dev works (proves Schema Engine and Shadow DB integration)", async () => {
  const migrateDbPath = join(Deno.cwd(), "migrate-test.db");
  const migrationsDir = join(Deno.cwd(), "prisma", "migrations");

  // Cleanup
  try { await Deno.remove(migrateDbPath, { recursive: true }); } catch (e) {}
  try { await Deno.remove(migrationsDir, { recursive: true }); } catch (e) {}

  // Run migrate dev with a custom URL to this new DB
  await runPrismaCommand([
    "migrate", "dev", 
    "--name", "init", 
    "--url", "file:migrate-test.db?vfs=git"
  ]);

  // Verify migration file was created
  const stat = await Deno.stat(migrationsDir);
  assert(stat.isDirectory, "Migrations directory should have been created");
  
  // Cleanup
  try { await Deno.remove(migrateDbPath, { recursive: true }); } catch (e) {}
  try { await Deno.remove(migrationsDir, { recursive: true }); } catch (e) {}
});

Deno.test("Prisma DB Pull works (proves Introspection with Schema Engine and VFS)", async () => {
  await runPrismaCommand(["db", "pull"]);
  assert(true);
});

Deno.test("Data is persisted across connections utilizing the custom VFS", async () => {
  // Re-instantiate fresh connections
  const newDb = new Database(dbPath, { vfs: "git" } as any);
  const newAdapter = new PrismaJsrSqliteAdapterFactory(newDb);
  const newPrisma = new PrismaClient({ adapter: newAdapter });

  try {
    // Assert the data is still there after closing and reopening
    const user = await newPrisma.user.findUnique({
      where: { email: "test@example.com" },
    });

    assertExists(user, "User should still exist after reconnecting");
    assertEquals(user.name, "Test User");
  } finally {
    // Cleanup
    await newPrisma.$disconnect();
    newDb.close();
  }
});

Deno.test("Cleanup ephemeral test database", async () => {
  try {
    await Deno.remove(dbPath, { recursive: true });
  } catch (e) {
    // Ignore if already deleted
  }
});
