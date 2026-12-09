import { apiFetch } from "./api";

/** Error thrown for non-2xx API responses; `errors` holds field-level validation messages. */
export class ApiError extends Error {
  status: number;
  errors: Record<string, string[]>;

  constructor(message: string, status: number, errors: Record<string, string[]> = {}) {
    super(message);
    this.status = status;
    this.errors = errors;
  }

  /** First field error, or the general message. */
  get detail(): string {
    const first = Object.values(this.errors)[0]?.[0];
    return first ? `${this.message}: ${first}` : this.message;
  }
}

/** Calls the API and returns the parsed JSON body, throwing ApiError on failure. */
export async function apiJson<T = any>(endpoint: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await apiFetch(endpoint, init);
  } catch {
    throw new ApiError("Unable to reach the server. Check your connection.", 0);
  }

  let body: any = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }

  if (!res.ok || body?.success === false) {
    throw new ApiError(
      body?.message || `Request failed (${res.status})`,
      res.status,
      body?.errors || {},
    );
  }

  return body as T;
}

/** Replaces `{name}` placeholders in an endpoint template. */
export function endpoint(template: string, params: Record<string, string | number>): string {
  return Object.entries(params).reduce(
    (path, [key, value]) => path.replace(`{${key}}`, encodeURIComponent(String(value))),
    template,
  );
}

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatINR(value: number | string | null | undefined): string {
  const n = typeof value === "string" ? parseFloat(value) : (value ?? 0);
  return inr.format(Number.isFinite(n) ? (n as number) : 0);
}

export function formatDate(value?: string | null): string {
  if (!value) return "—";
  const d = new Date(value.length === 10 ? `${value}T00:00:00` : value.replace(" ", "T"));
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}
