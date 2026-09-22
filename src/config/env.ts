import { z } from 'zod';
import dotenv from 'dotenv';

dotenv.config();

const envSchema = z.object({
  PORT: z.coerce.number().default(3000),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  API_SECRET_KEY: z.string().default('omni_sec_default_secret_key'),
  TELEGRAM_BOT_TOKEN: z.string().optional(),
  TELEGRAM_OPS_CHAT_ID: z.string().optional(),
  SUPABASE_URL: z.string().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  CARRIER_API_URL: z.string().default('https://api.carrier-sandbox.com'),
  CARRIER_API_KEY: z.string().default('carrier_sandbox_key')
});

export const config = envSchema.parse(process.env);
