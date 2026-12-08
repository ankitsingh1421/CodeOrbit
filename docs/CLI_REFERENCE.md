# CodeOrbit CLI Reference

## Authentication

- `orbit login --server <url>`
- `orbit logout`
- `orbit whoami`

## Repositories

- `orbit init`
- `orbit add <paths...>`
- `orbit status`
- `orbit commit -m <message>`
- `orbit branch [name]`
- `orbit checkout <target> [-b] [--force]`
- `orbit diff [ref] [--staged]`
- `orbit merge <branch>`
- `orbit reset [target] [--hard]`
- `orbit remote add|set-url|remove`
- `orbit clone|push|pull|fetch`

## Deployments

- `orbit deploy <project> [--environment <environment>]`
- `orbit deployments list`
- `orbit deployments logs <deployment-id>`
- `orbit deployments rollback <deployment-id>`
- `orbit deployments restart <deployment-id>`
- `orbit deployments cancel <deployment-id>`
- `orbit deployments open <deployment-id>`
- `orbit deployment list|inspect|logs|rollback|restart|cancel|open <id>`

## Environment variables

- `orbit env list <project> [--environment <environment>]`
- `orbit env set <project> KEY=value [--environment <environment>]`
- `orbit env set <project> KEY [--environment <environment>]` reads `ORBIT_ENV_VALUE`
- `orbit env remove <project> KEY [--environment <environment>]`
- `orbit env pull` is intentionally disabled because plaintext secret download is prohibited.

## Domains

- `orbit domains list <project>`
- `orbit domains add <project> <domain>`
- `orbit domains verify <project> <domain-id>`
- `orbit domains remove <project> <domain-id>`

## Databases

- `orbit databases list`
- `orbit databases create <project> <name> [--environment <environment>]`

## Monitoring

- `orbit monitor <deployment-id>`
