import { config as loadEnv } from 'dotenv';
import { resolve } from 'node:path';
import 'reflect-metadata';
import { DataSource, DataSourceOptions } from 'typeorm';

loadEnv({ path: resolve(__dirname, '../../.env') });

const port = Number.parseInt(process.env.DB_PORT ?? '5432', 10);

export default new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST ?? 'localhost',
  port: Number.isNaN(port) ? 5432 : port,
  username: process.env.DB_USER,
  password: process.env.DB_PASS,
  database: process.env.DB_NAME,
  entities: [__dirname + '/../**/*.entity.{t,j}s'],
  migrations: [__dirname + '/../migrations/**/*.{t,j}s'],
  cli: {
    migrationsDir: __dirname + '/../migrations',
  },
  synchronize: false,
  logging: process.env.NODE_ENV === 'development',
} as DataSourceOptions);
