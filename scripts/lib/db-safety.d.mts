export interface SslConfig {
  rejectUnauthorized: true;
  ca?: string;
}

export interface TargetIdentity {
  hostFingerprint: string;
  hostIsNeon: boolean;
  database: string;
  user: string;
  port: string;
  sslmode: string;
}

export function isLocalHost(hostname: string): boolean;
export function buildSslConfig(
  connectionString: string,
  env?: Record<string, string | undefined>,
): SslConfig | undefined;
export function safeConnectionString(connectionString: string): string;
export function targetIdentity(connectionString: string): TargetIdentity;
export function redactError(error: unknown): string;
export function withConsistentReadOnlySnapshot<T>(
  client: { query(sql: string): Promise<{ rows?: Record<string, unknown>[] }> },
  fn: () => Promise<T>,
): Promise<T>;
