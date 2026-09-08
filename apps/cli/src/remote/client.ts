import type {
  RefsResponse,
  MissingObjectsResponse,
  UploadObjectsRequest,
  UploadObjectsResponse,
  DownloadObjectResponse,
  UpdateRefRequest,
  UpdateRefResponse,
  ApiErrorBody,
} from "@codeorbit/types";
import { loadCredentials } from "../utils/credentials.js";

/**
 * HTTP client for CodeOrbit's custom remote protocol.
 *
 * A "remote URL" here is the repository's base API URL, e.g.
 *   http://localhost:4000/api/repos/alice/myrepo
 *
 * This is intentionally NOT the real Git smart-HTTP protocol (no
 * pack files, no pkt-line framing) — it's a simplified but equivalent
 * transfer protocol built entirely on plain REST + JSON, which is far
 * easier to explain and debug for a student project while preserving the
 * important idea: refs first, then only the missing objects, then an
 * atomic ref update.
 */
export class RemoteClient {
  constructor(private readonly repoUrl: string) {}

  private async authHeaders(): Promise<Record<string, string>> {
    const creds = await loadCredentials();
    return creds ? { Authorization: `Bearer ${creds.accessToken}` } : {};
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const res = await fetch(`${this.repoUrl}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(await this.authHeaders()),
        ...init.headers,
      },
    });

    if (!res.ok) {
      let message = `${res.status} ${res.statusText}`;
      try {
        const body = (await res.json()) as ApiErrorBody;
        if (body?.error?.message) message = body.error.message;
      } catch {
        // response wasn't JSON — keep the status text
      }
      throw new Error(`remote error: ${message}`);
    }

    return (await res.json()) as T;
  }

  getRefs(): Promise<RefsResponse> {
    return this.request<RefsResponse>("/orbit/refs");
  }

  findMissingObjects(hashes: string[]): Promise<string[]> {
    return this.request<MissingObjectsResponse>("/orbit/objects/missing", {
      method: "POST",
      body: JSON.stringify({ hashes }),
    }).then((r) => r.missing);
  }

  uploadObjects(objects: UploadObjectsRequest["objects"]): Promise<UploadObjectsResponse> {
    return this.request<UploadObjectsResponse>("/orbit/objects", {
      method: "POST",
      body: JSON.stringify({ objects }),
    });
  }

  downloadObject(hash: string): Promise<DownloadObjectResponse> {
    return this.request<DownloadObjectResponse>(`/orbit/objects/${hash}`);
  }

  updateRef(branch: string, req: UpdateRefRequest): Promise<UpdateRefResponse> {
    return this.request<UpdateRefResponse>(
      `/orbit/refs/${encodeURIComponent(branch)}`,
      { method: "POST", body: JSON.stringify(req) },
    );
  }
}
