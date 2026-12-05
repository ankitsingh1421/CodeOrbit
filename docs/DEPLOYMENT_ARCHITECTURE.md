# CodeOrbit Deployment Architecture

## Control plane

The Express API validates authenticated requests, creates deployment revisions and project records, and enqueues BullMQ jobs. It never runs repository build commands or starts Docker containers.

## Execution plane

The worker:

1. Materializes an exact Git commit snapshot.
2. Loads environment variables for the target environment.
3. Builds an immutable Docker image.
4. Applies resource and privilege restrictions.
5. Starts the runtime container.
6. Resolves its loopback host port.
7. Performs HTTP health checks.
8. Marks the deployment running only after health checks pass.
9. Records logs, health history, and Docker metrics.

## Runtime routing

The API process starts an HTTP reverse proxy on `CODEORBIT_PROXY_PORT`, default `4100`. It resolves:

- `<project-slug>.orbit.local` to the latest running project deployment.
- Verified custom domains to the latest running project deployment.

The proxy returns 404 for missing deployments and 502 for unreachable runtimes.

Public DNS, public ingress, wildcard TLS, and certificate renewal require external infrastructure and are not simulated.

## Security

- Docker workloads do not receive the host Docker socket.
- Containers use memory, CPU, PID, read-only filesystem, capability, and privilege restrictions.
- Runtime secrets are delivered through a mode-0600 env file.
- Secret values are encrypted with AES-256-GCM.
- Secret values are never returned by API list endpoints.
- Docker and database containers are isolated as separate processes.

Docker remains one isolation layer, not a complete security boundary for untrusted multi-tenant execution.
