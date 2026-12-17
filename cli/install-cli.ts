import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import { copyFile, mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { TestProject } from "vitest/node";

import packageJson from "./package.json" with { type: "json" };

declare module "vitest" {
  interface ProvidedContext {
    waymarkCliPath: string;
  }
}

export default async function setup(project: TestProject) {
  const directory = await mkdtemp(join(tmpdir(), "waymark-install-"));
  const cleanup = () => rm(directory, { recursive: true, force: true });

  try {
    let tarball: string;
    if (process.env.WAYMARK_TARBALL !== undefined) {
      tarball = "waymark.tgz";
      await copyFile(process.env.WAYMARK_TARBALL, join(directory, tarball));
    } else {
      execSync("pnpm build", { stdio: "inherit" });
      tarball = execSync("npm pack ./dist --silent", {
        encoding: "utf8",
        env: { ...process.env, npm_config_pack_destination: directory },
      }).trim();
    }
    execSync(
      `npm install --prefix . --offline --ignore-scripts --no-audit "./${tarball}"`,
      { cwd: directory },
    );

    const installed = join(directory, "node_modules", packageJson.name);
    const manifest = JSON.parse(
      await readFile(join(installed, "package.json"), "utf8"),
    );
    assert.deepEqual((await readdir(installed)).sort(), [
      "CHANGELOG.md",
      "LICENSE",
      "README.md",
      "THIRD-PARTY-NOTICES.txt",
      "cli.js",
      "package.json",
    ]);
    assert.equal(manifest.version, packageJson.version);
    assert.equal(manifest.bin.waymark, "cli.js");
    assert.ok(!manifest.private);
    assert.equal(manifest.scripts, undefined);
    assert.equal(manifest.devDependencies, undefined);
    assert.deepEqual(manifest.dependencies ?? {}, {});
    const notices = await readFile(
      join(installed, "THIRD-PARTY-NOTICES.txt"),
      "utf8",
    );
    assert.ok(notices.trim().length > 0, "Missing third-party license notices");

    const executable = join(installed, manifest.bin.waymark);
    assert.match(
      await readFile(executable, "utf8"),
      /^#!\/usr\/bin\/env node\n/,
    );
    const bin = join("node_modules", ".bin", "waymark");
    const version = execSync(`${bin} --version`, {
      cwd: directory,
      encoding: "utf8",
    });
    assert.equal(version.trim(), packageJson.version);
    project.provide("waymarkCliPath", executable);
    return cleanup;
  } catch (error) {
    await cleanup();
    throw error;
  }
}
