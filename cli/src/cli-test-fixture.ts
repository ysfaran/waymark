import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { inject, test } from "vitest";

export const integrationTest = test.extend<{
  temporaryRepositoryPath: string;
}>({
  temporaryRepositoryPath: async ({ onTestFinished }, use) => {
    const repositoryPath = await mkdtemp(join(tmpdir(), "waymark-"));

    onTestFinished(async () => {
      await rm(repositoryPath, { force: true, recursive: true });
    });

    await use(repositoryPath);
  },
});

export function runWaymark({
  arguments: cliArguments,
  workingDirectoryPath,
}: {
  arguments: string[];
  workingDirectoryPath: string;
}): SpawnSyncReturns<string> {
  return spawnSync(
    process.execPath,
    [inject("waymarkCliPath"), ...cliArguments],
    {
      cwd: workingDirectoryPath,
      encoding: "utf8",
      input: "",
      timeout: 3_000,
    },
  );
}
