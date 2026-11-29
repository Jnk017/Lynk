import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { postgresSslOptions } from './postgres-ssl.config';

describe('postgresSslOptions', () => {
  const host = 'lynk-alpha-db.example.eu-west-1.rds.amazonaws.com';

  it('allows plaintext only for explicitly nonproduction local use', () => {
    expect(postgresSslOptions({ production: false, mode: 'disable' })).toBe(
      false,
    );
  });

  it('fails closed when production attempts to disable TLS', () => {
    expect(() =>
      postgresSslOptions({ production: true, mode: 'disable' }),
    ).toThrow('require DB_SSL_MODE=verify-full');
  });

  it('requires a valid TLS mode', () => {
    expect(() =>
      postgresSslOptions({ production: false, mode: 'require', host }),
    ).toThrow('DB_SSL_MODE must be');
  });

  it('rejects IP addresses to preserve hostname verification', () => {
    expect(() =>
      postgresSslOptions({
        production: true,
        mode: 'verify-full',
        host: '172.31.1.1',
        caFile: '/tmp/absent',
      }),
    ).toThrow('RDS DNS endpoint');
  });

  it('rejects a missing CA path', () => {
    expect(() =>
      postgresSslOptions({
        production: true,
        mode: 'verify-full',
        host,
        caFile: '',
      }),
    ).toThrow('DB_SSL_CA_FILE');
  });

  it('rejects a non-PEM CA file', () => {
    const dir = mkdtempSync(join(tmpdir(), 'lynk-rds-'));
    try {
      const file = join(dir, 'invalid.pem');
      writeFileSync(file, 'invalid');
      expect(() =>
        postgresSslOptions({
          production: true,
          mode: 'verify-full',
          host,
          caFile: file,
        }),
      ).toThrow('PEM certificate');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('sets CA trust, rejectUnauthorized, and TLS servername for RDS', () => {
    const dir = mkdtempSync(join(tmpdir(), 'lynk-rds-'));
    try {
      const file = join(dir, 'ca.pem');
      writeFileSync(
        file,
        '-----BEGIN CERTIFICATE-----\nTEST\n-----END CERTIFICATE-----\n',
      );
      expect(
        postgresSslOptions({
          production: true,
          mode: 'verify-full',
          host,
          caFile: file,
        }),
      ).toEqual({
        ca: '-----BEGIN CERTIFICATE-----\nTEST\n-----END CERTIFICATE-----\n',
        rejectUnauthorized: true,
        servername: host,
      });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
