import type { VercelRequest, VercelResponse } from '@vercel/node';

export type ApiError = { code: string; message: string };

export function json(res: VercelResponse, status: number, body: unknown): void {
  res.status(status).setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', 'no-store');
  res.send(JSON.stringify(body));
}

export function fail(res: VercelResponse, status: number, code: string, message: string): void {
  json(res, status, { error: { code, message } satisfies ApiError });
}

export function requireMethod(req: VercelRequest, res: VercelResponse, method: string): boolean {
  if (req.method === method) return true;
  res.setHeader('allow', method);
  fail(res, 405, 'method_not_allowed', `Use ${method} for this route.`);
  return false;
}

export function bearer(req: VercelRequest): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
}

export async function readJson<T>(req: VercelRequest): Promise<T | null> {
  const body = req.body;
  if (!body) return null;
  if (typeof body === 'string') {
    try {
      return JSON.parse(body) as T;
    } catch {
      return null;
    }
  }
  return body as T;
}
