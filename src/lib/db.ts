import path from "node:path";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "@/generated/prisma/client";

const globalForPrisma = globalThis as typeof globalThis & {
  prisma?: PrismaClient;
};

function resolveSqliteUrl(url: string) {
  if (url === ":memory:") {
    return url;
  }

  if (!url.startsWith("file:")) {
    throw new Error("This app expects a SQLite file DATABASE_URL.");
  }

  return path.resolve(/* turbopackIgnore: true */ process.cwd(), url.replace(/^file:/, ""));
}

const adapter = new PrismaBetterSqlite3({
  url: resolveSqliteUrl(process.env.DATABASE_URL ?? "file:./dev.db"),
});

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
