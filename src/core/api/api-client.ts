export class ApiClientError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly details?: Array<{ path?: string; message?: string }>,
  ) {
    super(message);
    this.name = "ApiClientError";
  }
}

export function getApiErrorMessage(err: unknown, fallback = "Ocorreu um erro inesperado."): string {
  if (err instanceof ApiClientError) return err.message;
  if (err instanceof Error && err.message.trim()) return err.message;
  return fallback;
}

type UnauthorizedListener = () => void;
let unauthorizedHandler: UnauthorizedListener | null = null;

export function registerUnauthorizedHandler(handler: UnauthorizedListener | null): void {
  unauthorizedHandler = handler;
}

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  query?: Record<string, string | number | boolean | null | undefined>;
  signal?: AbortSignal;
  isPublic?: boolean;
}

function buildUrl(path: string, query?: RequestOptions["query"], isPublic = false): string {
  const clean = path.replace(/^\/+/, "");
  const prefix = isPublic ? "/api/public" : "/api/proxy";
  const params = new URLSearchParams();
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null && v !== "") {
        params.set(k, String(v));
      }
    }
  }
  const qs = params.toString();
  return `${prefix}/${clean}${qs ? `?${qs}` : ""}`;
}

async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, query, signal, isPublic = false } = opts;
  const url = buildUrl(path, query, isPublic);
  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;

  let res: Response;
  try {
    res = await fetch(url, {
      method,
      credentials: "same-origin",
      headers: isFormData ? undefined : body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: isFormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw err;
    }
    throw new ApiClientError(0, "Falha de conexão com o servidor. Verifique sua rede.");
  }

  if (res.status === 204) {
    return undefined as T;
  }

  let json: Record<string, unknown> = {};
  try {
    json = (await res.json()) as Record<string, unknown>;
  } catch {
    if (!res.ok) {
      throw new ApiClientError(res.status, `Erro inesperado do servidor (HTTP ${res.status}).`);
    }
  }

  if (!res.ok) {
    const errorsArr = Array.isArray(json.errors)
      ? (json.errors as Array<{ path?: string; message?: string }>)
      : [];
    const firstDetail = errorsArr[0]?.message;
    const message =
      firstDetail ||
      (typeof json.message === "string" && json.message.trim() ? json.message : null) ||
      `Falha na requisição (HTTP ${res.status}).`;

    if (res.status === 401 && !isPublic && unauthorizedHandler) {
      unauthorizedHandler();
    }

    throw new ApiClientError(res.status, message, errorsArr);
  }

  // Normaliza o envelope CommonResponse ({ message, data, errors }) da API RotaRDV
  if ("data" in json) {
    return json.data as T;
  }
  return json as T;
}

export const apiClient = {
  get: <T>(path: string, query?: RequestOptions["query"], signal?: AbortSignal) =>
    request<T>(path, { method: "GET", query, signal }),
  post: <T>(path: string, body?: unknown, opts?: Omit<RequestOptions, "method" | "body">) =>
    request<T>(path, { ...opts, method: "POST", body }),
  patch: <T>(path: string, body?: unknown, opts?: Omit<RequestOptions, "method" | "body">) =>
    request<T>(path, { ...opts, method: "PATCH", body }),
  put: <T>(path: string, body?: unknown, opts?: Omit<RequestOptions, "method" | "body">) =>
    request<T>(path, { ...opts, method: "PUT", body }),
  delete: <T>(path: string, query?: RequestOptions["query"]) =>
    request<T>(path, { method: "DELETE", query }),
  publicPost: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: "POST", body, isPublic: true }),
  publicPatch: <T>(path: string, body?: unknown, query?: RequestOptions["query"]) =>
    request<T>(path, { method: "PATCH", body, query, isPublic: true }),
};
