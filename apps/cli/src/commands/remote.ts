import { readConfig, writeConfig } from "@codeorbit/git-engine";
import { green, cyan } from "../utils/colors.js";
import { requireRepository, fail } from "../utils/context.js";

export async function remoteAddCommand(name: string, url: string): Promise<void> {
  const paths = await requireRepository();
  const config = await readConfig(paths);
  if (config.remotes[name]) {
    fail(`fatal: remote '${name}' already exists`);
  }
  config.remotes[name] = { url };
  await writeConfig(paths, config);
  console.log(green(`Added remote '${name}' -> ${url}`));
}

export async function remoteSetUrlCommand(name: string, url: string): Promise<void> {
  const paths = await requireRepository();
  const config = await readConfig(paths);
  if (!config.remotes[name]) {
    fail(`fatal: remote '${name}' not found. Use 'orbit remote add ${name} <url>' first.`);
  }
  config.remotes[name] = { url };
  await writeConfig(paths, config);
  console.log(green(`Updated remote '${name}' -> ${url}`));
}

export async function remoteRemoveCommand(name: string): Promise<void> {
  const paths = await requireRepository();
  const config = await readConfig(paths);
  if (!config.remotes[name]) {
    fail(`fatal: remote '${name}' not found`);
  }
  delete config.remotes[name];
  await writeConfig(paths, config);
  console.log(green(`Removed remote '${name}'.`));
}

export async function remoteListCommand(): Promise<void> {
  const paths = await requireRepository();
  const config = await readConfig(paths);
  const names = Object.keys(config.remotes);
  if (names.length === 0) {
    console.log("No remotes configured.");
    return;
  }
  for (const name of names) {
    console.log(`${cyan(name)}\t${config.remotes[name].url} (fetch)`);
    console.log(`${cyan(name)}\t${config.remotes[name].url} (push)`);
  }
}

export async function resolveRemoteUrl(remoteName: string): Promise<{ paths: Awaited<ReturnType<typeof requireRepository>>; url: string }> {
  const paths = await requireRepository();
  const config = await readConfig(paths);
  const remote = config.remotes[remoteName];
  if (!remote) {
    fail(`fatal: remote '${remoteName}' not found. Use 'orbit remote add ${remoteName} <url>' first.`);
  }
  return { paths, url: remote.url };
}
