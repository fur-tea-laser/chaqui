import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: {
    url: "file:dev.db?vfs=git",
    shadowDatabaseUrl: "file:dev-shadow.db?vfs=unix",
  },
});
