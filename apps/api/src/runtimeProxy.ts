import http, { type IncomingMessage, type ServerResponse } from "node:http";
import {
  DeploymentProjectModel,
  DeploymentModel,
  DomainModel,
} from "@codeorbit/shared";

function hostname(req: IncomingMessage): string {
  return (req.headers.host ?? "").split(":")[0].toLowerCase();
}

function parseLocalUrl(url: string): { hostname: string; port: number } | null {
  try {
    const parsed = new URL(url);
    return { hostname: parsed.hostname, port: Number(parsed.port) };
  } catch {
    return null;
  }
}

async function resolveTarget(host: string): Promise<string | null> {
  if (host.endsWith(".orbit.local")) {
    const slug = host.slice(0, -".orbit.local".length);
    const project = await DeploymentProjectModel.findOne({ slug });
    if (!project) return null;
    const deployment = await DeploymentModel.findOne({
      projectId: project._id,
      status: "running",
      liveUrl: { $exists: true, $ne: "" },
    }).sort({ createdAt: -1 });
    return deployment?.liveUrl ?? null;
  }

  const domain = await DomainModel.findOne({ domain: host, verified: true });
  if (!domain) return null;
  const deployment = await DeploymentModel.findOne({
    projectId: domain.projectId,
    status: "running",
    liveUrl: { $exists: true, $ne: "" },
  }).sort({ createdAt: -1 });
  return deployment?.liveUrl ?? null;
}

export function createRuntimeProxyServer(_port: number): http.Server {
  return http.createServer(async (req: IncomingMessage, res: ServerResponse) => {
    const host = hostname(req);
    let targetUrl: string | null = null;
    try {
      targetUrl = await resolveTarget(host);
    } catch {
      res.writeHead(502, { "Content-Type": "text/plain" });
      res.end("502 Bad Gateway");
      return;
    }
    if (!targetUrl) {
      res.writeHead(404, { "Content-Type": "text/plain" });
      res.end("404 Deployment Not Found");
      return;
    }
    const target = parseLocalUrl(targetUrl);
    if (!target) {
      res.writeHead(502, { "Content-Type": "text/plain" });
      res.end("502 Bad Gateway");
      return;
    }

    const proxyReq = http.request(
      {
        hostname: target.hostname,
        port: target.port,
        method: req.method,
        path: req.url,
        headers: {
          ...req.headers,
          "x-forwarded-host": host,
          "x-forwarded-proto": "http",
        },
        timeout: 10000,
      },
      (proxyRes) => {
        res.writeHead(proxyRes.statusCode ?? 502, proxyRes.headers);
        proxyRes.pipe(res);
      },
    );
    proxyReq.on("timeout", () => proxyReq.destroy(new Error("Runtime timeout")));
    proxyReq.on("error", () => {
      if (!res.headersSent) res.writeHead(502, { "Content-Type": "text/plain" });
      res.end("502 Bad Gateway");
    });
    req.pipe(proxyReq);
  });
}
