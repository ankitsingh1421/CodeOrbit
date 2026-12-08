import { Router } from "express";
import { z } from "zod";
import type { AuthService } from "../services/authService.js";
import type { AccountService } from "../services/accountService.js";
import type { WorkspaceService } from "../services/workspaceService.js";
import { authenticate, optionalAuthenticate, requireScopes, type AuthenticatedRequest } from "../middleware/authenticate.js";

const profileSchema = z
  .object({
    displayName: z.string().trim().min(1).max(80),
    bio: z.string().trim().max(300),
    website: z.union([z.literal(""), z.string().url()]).transform((value) => value.trim()),
    location: z.string().trim().max(100),
    company: z.string().trim().max(100),
    pronouns: z.string().trim().max(40),
    status: z.string().trim().max(80),
  })
  .strict();

const preferencesSchema = z
  .object({
    appearance: z.enum(["dark", "light"]),
    emailNotifications: z.boolean(),
    productUpdates: z.boolean(),
    mentions: z.boolean(),
  })
  .partial()
  .strict()
  .refine((value) => Object.keys(value).length > 0, "Provide at least one preference.");

const sshKeySchema = z.object({ title: z.string(), publicKey: z.string() }).strict();
const tokenSchema = z
  .object({
    name: z.string(),
    scopes: z.array(z.enum(["repo", "read:user"])).min(1),
  })
  .strict();
const projectSchema = z
  .object({
    title: z.string(),
    description: z.string().optional(),
    status: z.enum(["Planned", "In progress", "Done"]).optional(),
  })
  .strict();
const projectPatchSchema = projectSchema.partial();
const packageSchema = z
  .object({
    name: z.string(),
    description: z.string().optional(),
    ecosystem: z.enum(["npm", "Container"]),
    version: z.string(),
    visibility: z.enum(["Public", "Private"]),
  })
  .strict();
const packagePatchSchema = packageSchema.partial();

export function createUsersRouter(
  authService: AuthService,
  accountService: AccountService,
  workspaceService: WorkspaceService,
): Router {
  const router = Router();
  const signedIn = authenticate(authService);
  const userReadScope = requireScopes("read:user", "repo");
  const repoScope = requireScopes("repo");

  router.get(
    "/:username/projects",
    optionalAuthenticate(authService),
    userReadScope,
    async (req, res, next) => {
      try {
        res.json(await workspaceService.listPublicProjects(req.params.username as string));
      } catch (error) {
        next(error);
      }
    },
  );

  router.get(
    "/:username/packages",
    optionalAuthenticate(authService),
    userReadScope,
    async (req, res, next) => {
      try {
        res.json(await workspaceService.listPublicPackages(req.params.username as string));
      } catch (error) {
        next(error);
      }
    },
  );

  router.get(
    "/me/profile",
    signedIn,
    userReadScope,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        res.json(await accountService.getOwnProfile(req.userId!));
      } catch (error) {
        next(error);
      }
    },
  );

  router.patch(
    "/me/profile",
    signedIn,
    repoScope,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const input = profileSchema.parse(req.body);
        res.json(await accountService.updateProfile(req.userId!, input));
      } catch (error) {
        next(error);
      }
    },
  );

  router.get(
    "/me/preferences",
    signedIn,
    repoScope,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        res.json(await accountService.getPreferences(req.userId!));
      } catch (error) {
        next(error);
      }
    },
  );

  router.patch(
    "/me/preferences",
    signedIn,
    repoScope,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const input = preferencesSchema.parse(req.body);
        res.json(await accountService.updatePreferences(req.userId!, input));
      } catch (error) {
        next(error);
      }
    },
  );

  router.get(
    "/me/ssh-keys",
    signedIn,
    repoScope,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        res.json(await accountService.listSshKeys(req.userId!));
      } catch (error) {
        next(error);
      }
    },
  );

  router.post(
    "/me/ssh-keys",
    signedIn,
    repoScope,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const input = sshKeySchema.parse(req.body);
        res.status(201).json(await accountService.addSshKey(req.userId!, input.title, input.publicKey));
      } catch (error) {
        next(error);
      }
    },
  );

  router.delete(
    "/me/ssh-keys/:id",
    signedIn,
    repoScope,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        await accountService.deleteSshKey(req.userId!, req.params.id as string);
        res.status(204).send();
      } catch (error) {
        next(error);
      }
    },
  );

  router.get(
    "/me/tokens",
    signedIn,
    repoScope,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        res.json(await accountService.listPersonalAccessTokens(req.userId!));
      } catch (error) {
        next(error);
      }
    },
  );

  router.post(
    "/me/tokens",
    signedIn,
    repoScope,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const input = tokenSchema.parse(req.body);
        res.status(201).json(
          await accountService.createPersonalAccessToken(req.userId!, input.name, input.scopes),
        );
      } catch (error) {
        next(error);
      }
    },
  );

  router.delete(
    "/me/tokens/:id",
    signedIn,
    repoScope,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        await accountService.revokePersonalAccessToken(req.userId!, req.params.id as string);
        res.status(204).send();
      } catch (error) {
        next(error);
      }
    },
  );

  router.get(
    "/me/projects",
    signedIn,
    repoScope,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        res.json(await workspaceService.listProjects(req.userId!));
      } catch (error) {
        next(error);
      }
    },
  );

  router.post(
    "/me/projects",
    signedIn,
    repoScope,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const input = projectSchema.parse(req.body);
        res.status(201).json(await workspaceService.createProject(req.userId!, input));
      } catch (error) {
        next(error);
      }
    },
  );

  router.patch(
    "/me/projects/:id",
    signedIn,
    repoScope,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const input = projectPatchSchema.parse(req.body);
        res.json(await workspaceService.updateProject(req.userId!, req.params.id as string, input));
      } catch (error) {
        next(error);
      }
    },
  );

  router.delete(
    "/me/projects/:id",
    signedIn,
    repoScope,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        await workspaceService.deleteProject(req.userId!, req.params.id as string);
        res.status(204).send();
      } catch (error) {
        next(error);
      }
    },
  );

  router.get(
    "/me/packages",
    signedIn,
    repoScope,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        res.json(await workspaceService.listPackages(req.userId!));
      } catch (error) {
        next(error);
      }
    },
  );

  router.post(
    "/me/packages",
    signedIn,
    repoScope,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const input = packageSchema.parse(req.body);
        res.status(201).json(
          await workspaceService.createPackage(req.userId!, {
            ...input,
            description: input.description ?? "",
          }),
        );
      } catch (error) {
        next(error);
      }
    },
  );

  router.patch(
    "/me/packages/:id",
    signedIn,
    repoScope,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const input = packagePatchSchema.parse(req.body);
        res.json(await workspaceService.updatePackage(req.userId!, req.params.id as string, input));
      } catch (error) {
        next(error);
      }
    },
  );

  router.delete(
    "/me/packages/:id",
    signedIn,
    repoScope,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        await workspaceService.deletePackage(req.userId!, req.params.id as string);
        res.status(204).send();
      } catch (error) {
        next(error);
      }
    },
  );

  router.get(
    "/:username",
    optionalAuthenticate(authService),
    userReadScope,
    async (req, res, next) => {
      try {
        res.json(await accountService.getPublicProfile(req.params.username as string));
      } catch (error) {
        next(error);
      }
    },
  );

  return router;
}
