import { DataSource } from 'typeorm';
import * as dotenv from 'dotenv';
import { postgresSslOptions } from './postgres-ssl.config';
import { migrationCredentials } from './secrets/migration-credentials';

dotenv.config();

const credentials = migrationCredentials();

export default new DataSource({
  type: 'postgres',
  host: credentials.host,
  port: credentials.port,
  username: credentials.username,
  password: credentials.password,
  database: credentials.database,
  ssl: postgresSslOptions({
    host: credentials.host,
    production: credentials.strict,
  }),
  entities: ['src/**/*.entity.ts'],
  migrations: ['src/database/migrations/*.ts'],
  synchronize: false,
  logging: false,
});
