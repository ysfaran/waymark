#!/usr/bin/env node

import { CommanderError, Command } from "commander";

import packageJson from "../package.json" with { type: "json" };
import { createDiscoverCommand } from "./commands/discover.js";
import { createFindCommand } from "./commands/find.js";
import { createInitCommand } from "./commands/init.js";
import { createLsCommand } from "./commands/ls.js";
import { createShowCommand } from "./commands/show.js";
import { createStatusCommand } from "./commands/status.js";

const program = new Command()
  .name("waymark")
  .description("Discover repository documentation deterministically")
  .version(packageJson.version)
  .exitOverride();

// Commander's default command list ignores custom usage strings.
const defaultHelp = program.createHelp();
program.configureHelp({
  subcommandTerm: (command) =>
    command.options.length > 0
      ? `${command.name()} ${command.usage()}`
      : defaultHelp.subcommandTerm(command),
});

program.addCommand(createInitCommand());
program.addCommand(createStatusCommand());
program.addCommand(createDiscoverCommand());
program.addCommand(createShowCommand());
program.addCommand(createFindCommand());
program.addCommand(createLsCommand());

try {
  await program.parseAsync(expandAttachedListValues(process.argv.slice(2)), {
    from: "user",
  });
} catch (error: unknown) {
  if (error instanceof CommanderError) {
    process.exitCode = error.exitCode;
  } else {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`error: ${message}\n`);
    process.exitCode = 1;
  }
}

// Commander continues a variadic option only when its first value is a
// separate argument. Use the leaf's declarations so scalar values stay intact.
function expandAttachedListValues(args: string[]): string[] {
  const command = program.commands.find((child) => child.name() === args[0]);
  if (!command) return args;

  const expanded: string[] = [];
  let expectsValue = false;
  for (const [index, arg] of args.entries()) {
    if (expectsValue) {
      expanded.push(arg);
      expectsValue = false;
      continue;
    }
    if (arg === "--") return expanded.concat(args.slice(index));

    const long = arg.startsWith("--");
    const flag = long ? arg.split("=", 1)[0] : arg.slice(0, 2);
    const option = command.options.find(
      (candidate) => candidate.long === flag || candidate.short === flag,
    );
    if (option?.variadic && arg !== flag) {
      expanded.push(flag, arg.slice(flag.length + (long ? 1 : 0)));
    } else {
      expanded.push(arg);
      expectsValue = arg === flag && option?.required === true;
    }
  }
  return expanded;
}
