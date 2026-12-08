# CodeOrbit API Reference

## Authentication

- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/refresh`
- `POST /api/auth/logout`
- `GET /api/auth/me`

## Repositories

- `POST /api/repos`
- `GET /api/repos/:owner`
- `GET /api/repos/:owner/:repo`
- `DELETE /api/repos/:owner/:repo`
- Repository branches, commits, tree, blob, issues, pulls, actions, and custom remote routes remain under `/api/repos/:owner/:repo`.

## Deployments

- `POST /api/repos/:owner/:repo/deployments`
- `GET /api/repos/:owner/:repo/deployments`
- `GET /api/repos/:owner/:repo/deployments/:deploymentId`
- `GET /api/repos/:owner/:repo/deployments/:deploymentId/logs`
- `GET /api/repos/:owner/:repo/deployments/:deploymentId/artifacts`
- `POST /api/repos/:owner/:repo/deployments/:deploymentId/rollback`
- `POST /api/repos/:owner/:repo/deployments/:deploymentId/restart`
- `POST /api/repos/:owner/:repo/deployments/:deploymentId/cancel`

## Environment variables

- `GET /api/repos/:owner/:repo/deployments/projects/:projectName/env/:environment`
- `PUT /api/repos/:owner/:repo/deployments/projects/:projectName/env/:environment/:key`
- `DELETE /api/repos/:owner/:repo/deployments/projects/:projectName/env/:environment/:key`

## Domains

- `GET /api/repos/:owner/:repo/deployments/projects/:projectName/domains`
- `POST /api/repos/:owner/:repo/deployments/projects/:projectName/domains`
- `POST /api/repos/:owner/:repo/deployments/projects/:projectName/domains/:domainId/verify`
- `DELETE /api/repos/:owner/:repo/deployments/projects/:projectName/domains/:domainId`

## Databases

- `GET /api/repos/:owner/:repo/databases`
- `POST /api/repos/:owner/:repo/databases/:projectName`
- `GET /api/repos/:owner/:repo/databases/:databaseId`
- `DELETE /api/repos/:owner/:repo/databases/:databaseId`

## Monitoring

- `GET /api/monitoring/deployments/:deploymentId/status`
- `GET /api/monitoring/deployments/:deploymentId/health`
- `GET /api/monitoring/deployments/:deploymentId/metrics`
- `GET /api/monitoring/deployments/:deploymentId/logs`

Monitoring routes require authentication and repository membership.

## AI

- `POST /api/ai/analyze`

Requires `AI_PROVIDER_ENDPOINT` and `AI_PROVIDER_API_KEY`. Logs are redacted before provider submission.
