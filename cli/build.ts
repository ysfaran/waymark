import { chmodSync, copyFileSync, writeFileSync } from "node:fs";

import { build } from "rolldown";
import license from "rollup-plugin-license";

import packageJson from "./package.json" with { type: "json" };

await build({
  input: "src/cli.ts",
  platform: "node",
  transform: { target: "node24" },
  output: {
    file: "dist/cli.js",
    format: "esm",
    minify: true,
  },
  plugins: [
    license({
      thirdParty: {
        output: "dist/THIRD-PARTY-NOTICES.txt",
        multipleVersions: true,
        allow: {
          test: (dependency) => Boolean(dependency.licenseText?.trim()),
          failOnUnlicensed: true,
          failOnViolation: true,
        },
      },
    }),
  ],
});
chmodSync("dist/cli.js", 0o755);

const {
  private: _private,
  scripts: _scripts,
  devDependencies: _devDependencies,
  ...metadata
} = packageJson;
const manifest = { ...metadata, bin: { waymark: "cli.js" } };
writeFileSync("dist/package.json", JSON.stringify(manifest, null, 2) + "\n");

for (const file of ["README.md", "CHANGELOG.md", "LICENSE"]) {
  copyFileSync(`../${file}`, `dist/${file}`);
}
