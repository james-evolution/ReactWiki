import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config as loadEnvFile } from 'dotenv';
import { z } from 'zod';

const here = path.dirname(fileURLToPath(import.meta.url));
// apps/server/src/config -> repo root is four levels up.
loadEnvFile({ path: path.resolve(here, '../../../../.env') });

const envSchema = z.object({
  GIT_REMOTE_URL: z.string().min(1, 'GIT_REMOTE_URL is required'),
  GIT_BRANCH: z.string().default('main'),
  GIT_USERNAME: z.string().default('git'),
  GIT_TOKEN: z.string().default(''),
  GIT_AUTHOR_NAME: z.string().default('Engineering Portal Bot'),
  GIT_AUTHOR_EMAIL: z.string().default('bot@example.com'),
  GIT_LOCAL_PATH: z.string().default('./data/repo'),
  PORT: z.coerce.number().default(4000),
  CLIENT_ORIGIN: z.string().default('http://localhost:5173'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:');
  console.error(parsed.error.flatten().fieldErrors);
  throw new Error('Invalid environment configuration. Check .env against .env.example.');
}

export const env = {
  ...parsed.data,
  GIT_LOCAL_PATH: path.resolve(here, '../../', parsed.data.GIT_LOCAL_PATH),
};
