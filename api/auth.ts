import { z } from 'zod';
import { apiClient } from './client';
import { endpoints } from './endpoints';

/** Login request fn + zod-validated response. Replaces apiSlice.login (RTK Query). */
export const LoginResponseSchema = z.object({
  access_token: z.string(),
  token_type: z.string().default('Bearer'),
  expires_in: z.number(),
});

export type LoginResponse = z.infer<typeof LoginResponseSchema>;

export interface LoginRequest {
  phone: string;
  password: string;
}

export async function login(body: LoginRequest): Promise<LoginResponse> {
  const res = await apiClient.post(endpoints.auth.login, body);
  return LoginResponseSchema.parse(res.data);
}
