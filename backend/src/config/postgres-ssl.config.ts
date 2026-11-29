import { readFileSync } from 'node:fs';
import { isIP } from 'node:net';

/**
 * Enforces certificate and hostname verification for RDS connections.
 * The CA bundle must be mounted inside the backend container.
 */
export function postgresSslOptions(
  options: {
    host?: string;
    mode?: string;
    caFile?: string;
    production?: boolean;
  } = {},
): false | { ca: string; rejectUnauthorized: true; servername: string } {
  const production =
    options.production ?? process.env.NODE_ENV === 'production';
  const mode =
    options.mode ??
    process.env.DB_SSL_MODE ??
    (production ? 'verify-full' : 'disable');
  const host = options.host ?? process.env.DB_HOST ?? 'localhost';

  if (production && mode !== 'verify-full') {
    throw new Error(
      'Production PostgreSQL connections require DB_SSL_MODE=verify-full',
    );
  }
  if (mode === 'disable') return false;
  if (mode !== 'verify-full') {
    throw new Error('DB_SSL_MODE must be disable or verify-full');
  }

  // RDS certificates require the DNS endpoint, never an IP or local alias.
  if (!host || host === 'localhost' || isIP(host) !== 0) {
    throw new Error(
      'DB_HOST must be the RDS DNS endpoint for TLS hostname verification',
    );
  }
  const caFile = options.caFile ?? process.env.DB_SSL_CA_FILE;
  if (!caFile) {
    throw new Error('DB_SSL_CA_FILE must point to a trusted RDS CA bundle');
  }

  const ca = readFileSync(caFile, 'utf8');
  if (!ca.includes('-----BEGIN CERTIFICATE-----')) {
    throw new Error('DB_SSL_CA_FILE does not contain a PEM certificate');
  }
  return { ca, rejectUnauthorized: true, servername: host };
}
