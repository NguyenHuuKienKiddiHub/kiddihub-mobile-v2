import { z } from 'zod';

/**
 * Centralized, validated environment access. Replaces the old `@env`
 * (react-native-dotenv) usage AND the hard-coded base URLs scattered across
 * the legacy `api/client.ts` and `api/services/callApi.ts`.
 *
 * Only `EXPO_PUBLIC_*` vars are readable on the client (they are inlined into
 * the bundle at build time, so they are NOT secret — never put real secrets
 * behind this prefix).
 */
const EnvSchema = z.object({
  EXPO_PUBLIC_API_URL: z.string().url(),
  EXPO_PUBLIC_NOTI_URL: z.string().url(),
  EXPO_PUBLIC_CONSULTANT_IDS: z.string().default(''),
});

const parsed = EnvSchema.safeParse({
  EXPO_PUBLIC_API_URL: process.env.EXPO_PUBLIC_API_URL,
  EXPO_PUBLIC_NOTI_URL: process.env.EXPO_PUBLIC_NOTI_URL,
  EXPO_PUBLIC_CONSULTANT_IDS: process.env.EXPO_PUBLIC_CONSULTANT_IDS,
});

if (!parsed.success) {
  // Fail fast on misconfiguration rather than crashing deep in a request.
  throw new Error(`Invalid environment configuration:\n${parsed.error.toString()}`);
}

export const env = {
  apiUrl: parsed.data.EXPO_PUBLIC_API_URL,
  notiUrl: parsed.data.EXPO_PUBLIC_NOTI_URL,
  consultantIds: parsed.data.EXPO_PUBLIC_CONSULTANT_IDS.split(',')
    .map((s) => s.trim())
    .filter(Boolean),
} as const;
