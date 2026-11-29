import { credentialSource } from './secrets/runtime-secrets';

const PRODUCTION = 'production';
const MIN_SECRET_LENGTH = 32;

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value || value.trim().length === 0) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function requireStrongSecret(name: string): string {
  const value = requireEnv(name);
  if (
    value.length < MIN_SECRET_LENGTH ||
    /change_me|change-me|secret|password/i.test(value)
  ) {
    throw new Error(
      `${name} must be a non-default secret with at least ${MIN_SECRET_LENGTH} characters`,
    );
  }
  return value;
}

export function validateProductionEnv(): void {
  const source = credentialSource();

  if (process.env.NODE_ENV !== PRODUCTION) return;

  requireStrongSecret('JWT_ACCESS_SECRET');
  requireStrongSecret('JWT_REFRESH_SECRET');
  if (source === 'env') {
    requireStrongSecret('DB_PASSWORD');
  }
  requireEnv('ALLOWED_ORIGINS');
  requireEnv('PI_API_KEY');
  requireEnv('PAWAPAY_API_KEY');
  requireStrongSecret('PAWAPAY_WEBHOOK_SECRET');
  requireEnv('BINANCE_PAY_API_KEY');
  requireStrongSecret('BINANCE_PAY_SECRET_KEY');

  if (process.env.DB_SYNCHRONIZE === 'true') {
    throw new Error('DB_SYNCHRONIZE must never be true in production');
  }
}

export function parseAllowedOrigins(): string[] | true {
  const configured = process.env.ALLOWED_ORIGINS?.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (configured?.length) return configured;

  if (process.env.NODE_ENV === PRODUCTION) {
    throw new Error('ALLOWED_ORIGINS is required in production');
  }

  return true;
}
