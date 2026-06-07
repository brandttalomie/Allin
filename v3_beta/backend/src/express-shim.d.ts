declare module "express" {
  export type NextFunction = (error?: unknown) => void;
  export interface Request {
    path: string;
    method: string;
    ip?: string;
    sessionAuthenticated?: boolean;
    socket: {
      remoteAddress?: string;
    };
    headers: Record<string, string | string[] | undefined>;
    header(name: string): string | undefined;
  }

  export interface Response {
    status(code: number): Response;
    json(body: unknown): Response;
    setHeader(name: string, value: string | number): void;
  }

  export function json(options?: unknown): unknown;
  export function urlencoded(options?: unknown): unknown;
}
