import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const shouldSeed = !process.argv.includes("--skip-seed");

for (const fileName of ["dev.db", "test.db"]) {
  const target = path.join(root, fileName);
  if (fs.existsSync(target)) {
    fs.rmSync(target, { force: true });
  }
}

execSync("npx prisma migrate diff --from-empty --to-schema prisma\\schema.prisma --script -o prisma\\init.sql", {
  cwd: root,
  stdio: "inherit",
});

execSync("npx prisma db execute --file prisma\\init.sql", {
  cwd: root,
  stdio: "inherit",
});

if (shouldSeed) {
  execSync("npm run db:seed", {
    cwd: root,
    stdio: "inherit",
  });
}
