import { createEnv } from '@t3-oss/env-nextjs';
import * as z from 'zod';

export const Env = createEnv({
  server: {
    ARCJET_KEY: z.string().startsWith('ajkey_').optional(),
    CLERK_SECRET_KEY: z.string().min(1),
    DATABASE_URL: z.string().min(1),
    ADMIN_USER_ID: z.string().startsWith('user_').optional(),
    SPINTRIP_SUPABASE_URL: z.url().optional(),
    SPINTRIP_SUPABASE_SECRET_KEY: z.string().min(1).optional(),
    LITEAPI_SANDBOX_KEY: z
      .string()
      .regex(/^sand(?:box)?_/u)
      .optional(),
    LITEAPI_PROD_KEY: z.string().startsWith('prod_').optional(),
    LITEAPI_LIVE: z.literal('1').optional(),
    // Vercel sends it as a bearer token with each scheduled call.
    CRON_SECRET: z.string().min(16).optional(),
    // Tests only: a JSON file of editors' picks that replaces the empty list.
    EDITORS_PICKS_FIXTURE: z.string().endsWith('.json').optional(),
    // The design tab's fine-grained token, for this repository only.
    STUDIO_GITHUB_TOKEN: z.string().startsWith('github_pat_').optional(),
  },
  client: {
    NEXT_PUBLIC_APP_URL: z.string().optional(),
    NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: z.string().min(1),
    NEXT_PUBLIC_LOGGING_LEVEL: z
      .enum(['error', 'info', 'debug', 'warning', 'trace', 'fatal'])
      .default('info'),
    NEXT_PUBLIC_BETTER_STACK_SOURCE_TOKEN: z.string().optional(),
    NEXT_PUBLIC_BETTER_STACK_INGESTING_HOST: z.string().optional(),
    NEXT_PUBLIC_POSTHOG_KEY: z.string().optional(),
    NEXT_PUBLIC_POSTHOG_HOST: z.string().optional(),
  },
  shared: {
    NODE_ENV: z.enum(['test', 'development', 'production']).optional(),
  },
  // You need to destructure all the keys manually
  runtimeEnv: {
    ARCJET_KEY: process.env.ARCJET_KEY,
    CLERK_SECRET_KEY: process.env.CLERK_SECRET_KEY,
    DATABASE_URL: process.env.DATABASE_URL,
    ADMIN_USER_ID: process.env.ADMIN_USER_ID,
    SPINTRIP_SUPABASE_URL: process.env.SPINTRIP_SUPABASE_URL,
    SPINTRIP_SUPABASE_SECRET_KEY: process.env.SPINTRIP_SUPABASE_SECRET_KEY,
    LITEAPI_SANDBOX_KEY: process.env.LITEAPI_SANDBOX_KEY,
    LITEAPI_PROD_KEY: process.env.LITEAPI_PROD_KEY,
    LITEAPI_LIVE: process.env.LITEAPI_LIVE,
    CRON_SECRET: process.env.CRON_SECRET,
    EDITORS_PICKS_FIXTURE: process.env.EDITORS_PICKS_FIXTURE,
    STUDIO_GITHUB_TOKEN: process.env.STUDIO_GITHUB_TOKEN,
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY,
    NEXT_PUBLIC_LOGGING_LEVEL: process.env.NEXT_PUBLIC_LOGGING_LEVEL,
    NEXT_PUBLIC_BETTER_STACK_SOURCE_TOKEN: process.env.NEXT_PUBLIC_BETTER_STACK_SOURCE_TOKEN,
    NEXT_PUBLIC_BETTER_STACK_INGESTING_HOST: process.env.NEXT_PUBLIC_BETTER_STACK_INGESTING_HOST,
    NEXT_PUBLIC_POSTHOG_KEY: process.env.NEXT_PUBLIC_POSTHOG_KEY,
    NEXT_PUBLIC_POSTHOG_HOST: process.env.NEXT_PUBLIC_POSTHOG_HOST,
    NODE_ENV: process.env.NODE_ENV,
  },
});
