import { DataSource } from 'typeorm';
import * as dotenv from 'dotenv';
import { postgresSslOptions } from './postgres-ssl.config';

dotenv.config();

export default new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432', 10),
  username: process.env.DB_USERNAME || 'lynk',
  password: process.env.DB_PASSWORD || 'lynk_secret',
  database: process.env.DB_NAME || 'lynk_db',
  ssl: postgresSslOptions(),
  entities: ['src/**/*.entity.ts'],
  migrations: ['src/database/migrations/*.ts'],
  synchronize: process.env.DB_SYNCHRONIZE === 'true',
});
