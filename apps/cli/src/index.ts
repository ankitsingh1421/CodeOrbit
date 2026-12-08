#!/usr/bin/env node
import "./loadRootEnv.js";
import { Command } from "commander";
import { initCommand } from "./commands/init.js";
import { addCommand } from "./commands/add.js";
import { statusCommand } from "./commands/status.js";
import { commitCommand } from "./commands/commit.js";
import { logCommand } from "./commands/log.js";
import { branchCommand } from "./commands/branch.js";
import { checkoutCommand } from "./commands/checkout.js";
import { diffCommand } from "./commands/diff.js";
import { mergeCommand } from "./commands/merge.js";
import { resetCommand } from "./commands/reset.js";
import {
  remoteAddCommand,
  remoteListCommand,
  remoteRemoveCommand,
  remoteSetUrlCommand,
} from "./commands/remote.js";
import { cloneCommand } from "./commands/clone.js";
import { pushCommand } from "./commands/push.js";
import { pullCommand } from "./commands/pull.js";
import { fetchCommand } from "./commands/fetch.js";
import { loginCommand, logoutCommand, whoamiCommand } from "./commands/auth.js";
import { deployCommand } from "./commands/deploy.js";
import { envListCommand, envSetCommand, envRemoveCommand, envPullCommand } from "./commands/env.js";
import {
  deploymentsListCommand,
  deploymentsLogsCommand,
  deploymentsRollbackCommand,
  deploymentsCancelCommand,
  domainsListCommand,
  domainsAddCommand,
  domainsVerifyCommand,
  domainsRemoveCommand,
  monitorCommand,
  deploymentsRestartCommand,
  deploymentsOpenCommand,
} from "./commands/deployments.js";
import { databasesListCommand, databasesCreateCommand } from "./commands/databases.js";

const ORBIT_VERSION = "0.2.0";

const program = new Command();
program
  .name("orbit")
  .description("CodeOrbit's  version control CLI")
  .version(ORBIT_VERSION);

program.command("init").description("Create an empty CodeOrbit repository").action(initCommand);

program
  .command("add")
  .description("Add file contents to the staging index")
  .argument("<paths...>", "files, directories, or '.' for everything")
  .action((paths: string[]) => addCommand(paths));

program.command("status").description("Show the working tree status").action(statusCommand);

program
  .command("commit")
  .description("Record staged changes as a new commit")
  .option("-m, --message <message>", "commit message")
  .action((opts: { message?: string }) => commitCommand(opts.message));

program
  .command("log")
  .description("Show commit history")
  .option("--oneline", "compact one-line-per-commit format")
  .action((opts: { oneline?: boolean }) => logCommand(opts));

program
  .command("branch")
  .description("List, create, or delete branches")
  .argument("[name]", "branch name to create")
  .option("-d, --delete <name>", "delete a branch")
  .action((name: string | undefined, opts: { delete?: string }) => branchCommand(name, opts));

program
  .command("checkout")
  .description("Switch branches or restore working tree files")
  .argument("<target>", "branch name (or commit hash for detached HEAD)")
  .option("-b", "create the branch before checking it out")
  .option("--force", "discard local changes if needed")
  .action((target: string, opts: { b?: boolean; force?: boolean }) => checkoutCommand(target, opts));

program
  .command("diff")
  .description("Show changes (working tree vs index by default)")
  .argument("[ref]", "compare HEAD against this branch/commit instead")
  .option("--staged", "show staged changes vs HEAD instead")
  .action((ref: string | undefined, opts: { staged?: boolean }) => diffCommand(ref, opts));

program
  .command("merge")
  .description("Merge a branch into the current branch")
  .argument("<branch>", "branch to merge in")
  .action((branch: string) => mergeCommand(branch));

program
  .command("reset")
  .description("Unstage changes, or hard-reset to a commit")
  .argument("[target]", "a file path to unstage, or a commit hash with --hard")
  .option("--hard", "reset the branch, index, and working tree to a commit")
  .action((target: string | undefined, opts: { hard?: boolean }) => resetCommand(target, opts));

const remote = program.command("remote").description("Manage remote repositories");
remote
  .command("add")
  .argument("<name>")
  .argument("<url>")
  .action((name: string, url: string) => remoteAddCommand(name, url));
remote
  .command("set-url")
  .argument("<name>")
  .argument("<url>")
  .description("Change the URL of an existing remote")
  .action((name: string, url: string) => remoteSetUrlCommand(name, url));
remote
  .command("remove")
  .alias("rm")
  .argument("<name>")
  .description("Remove a remote repository")
  .action((name: string) => remoteRemoveCommand(name));
remote
  .command("-v")
  .description("List remotes (alias: orbit remote)")
  .action(() => remoteListCommand());
remote.action(() => remoteListCommand()); // `orbit remote` with no subcommand

program
  .command("clone")
  .description("Clone a repository from a CodeOrbit remote")
  .argument("<url>")
  .argument("[dir]")
  .action((url: string, dir: string | undefined) => cloneCommand(url, dir));

program
  .command("push")
  .description("Push commits to a remote")
  .argument("<remote>")
  .argument("[branch]")
  .option("--force", "skip the fast-forward check")
  .action((remoteName: string, branch: string | undefined, opts: { force?: boolean }) =>
    pushCommand(remoteName, branch, opts),
  );

program
  .command("pull")
  .description("Fetch and merge from a remote")
  .argument("<remote>")
  .argument("[branch]")
  .action((remoteName: string, branch: string | undefined) => pullCommand(remoteName, branch));

program
  .command("fetch")
  .description("Download objects and refs from a remote")
  .argument("<remote>")
  .action((remoteName: string) => fetchCommand(remoteName));

program.command("login").description("Log in to a CodeOrbit server").option("--server <url>").action(loginCommand);
program.command("logout").description("Log out of the CodeOrbit server").action(logoutCommand);
program.command("whoami").description("Show the currently logged-in user").action(whoamiCommand);

program
  .command("deploy")
  .description("Create a CodeOrbit deployment revision for the current commit")
  .argument("<project>")
  .option("-e, --environment <environment>", "development, preview, or production", "production")
  .option("--root-directory <directory>", "project directory inside the repository", ".")
  .option("--branch <branch>", "remote branch containing the current commit")
  .action((project: string, opts: { environment?: string; rootDirectory?: string; branch?: string }) =>
    deployCommand(project, opts),
  );

const env = program.command("env").description("Manage deployment environment variables");
env.command("list")
  .argument("<project>")
  .option("-e, --environment <environment>", "development, preview, or production", "production")
  .action((project: string, opts: { environment?: string }) => envListCommand(project, opts));
env.command("set")
  .argument("<project>")
  .argument("<key>")
  .option("-e, --environment <environment>", "development, preview, or production", "production")
  .action((project: string, key: string, opts: { environment?: string }) => envSetCommand(project, key, opts));
env.command("remove")
  .argument("<project>")
  .argument("<key>")
  .option("-e, --environment <environment>", "development, preview, or production", "production")
  .action((project: string, key: string, opts: { environment?: string }) => envRemoveCommand(project, key, opts));
env.command("pull")
  .argument("<project>")
  .option("-e, --environment <environment>", "development, preview, or production", "production")
  .action((project: string, opts: { environment?: string }) => envPullCommand(project, opts));

const deployments = program.command("deployments").description("List deployment revisions and logs");
deployments.command("list").action(() => deploymentsListCommand());
deployments.command("logs")
  .argument("<deployment-id>")
  .action((deploymentId: string) => deploymentsLogsCommand(deploymentId));
deployments.command("rollback")
  .argument("<deployment-id>")
  .action((deploymentId: string) => deploymentsRollbackCommand(deploymentId));
deployments.command("cancel")
  .argument("<deployment-id>")
  .action((deploymentId: string) => deploymentsCancelCommand(deploymentId));
deployments.command("restart")
  .argument("<deployment-id>")
  .action((deploymentId: string) => deploymentsRestartCommand(deploymentId));
deployments.command("open")
  .argument("<deployment-id>")
  .action((deploymentId: string) => deploymentsOpenCommand(deploymentId));

const deployment = program.command("deployment").description("Inspect and manage one deployment");
deployment.command("list").action(() => deploymentsListCommand());
deployment.command("inspect")
  .argument("<deployment-id>")
  .action((deploymentId: string) => monitorCommand(deploymentId));
deployment.command("logs")
  .argument("<deployment-id>")
  .action((deploymentId: string) => deploymentsLogsCommand(deploymentId));
deployment.command("cancel")
  .argument("<deployment-id>")
  .action((deploymentId: string) => deploymentsCancelCommand(deploymentId));
deployment.command("restart")
  .argument("<deployment-id>")
  .action((deploymentId: string) => deploymentsRestartCommand(deploymentId));
deployment.command("rollback")
  .argument("<deployment-id>")
  .action((deploymentId: string) => deploymentsRollbackCommand(deploymentId));
deployment.command("open")
  .argument("<deployment-id>")
  .action((deploymentId: string) => deploymentsOpenCommand(deploymentId));

const domains = program.command("domains").description("Manage custom deployment domains");
domains.command("list")
  .argument("<project>")
  .action((project: string) => domainsListCommand(project));
domains.command("add")
  .argument("<project>")
  .argument("<domain>")
  .action((project: string, domainName: string) => domainsAddCommand(project, domainName));
domains.command("verify")
  .argument("<project>")
  .argument("<domain-id>")
  .action((project: string, domainId: string) => domainsVerifyCommand(project, domainId));
domains.command("remove")
  .argument("<project>")
  .argument("<domain-id>")
  .action((project: string, domainId: string) => domainsRemoveCommand(project, domainId));

program.command("monitor")
  .argument("<deployment-id>")
  .action((deploymentId: string) => monitorCommand(deploymentId));

const databases = program.command("databases").description("Manage local PostgreSQL databases");
databases.command("list").action(() => databasesListCommand());
databases.command("create")
  .argument("<project>")
  .argument("<name>")
  .option("-e, --environment <environment>", "development, preview, or production", "production")
  .action((project: string, name: string, opts: { environment?: string }) => databasesCreateCommand(project, name, opts));

program.parseAsync(process.argv).catch((err: Error) => {
  console.error(err.message);
  process.exitCode = 1;
});
