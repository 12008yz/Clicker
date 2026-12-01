import type { MeResponse } from "@tapforge/shared";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3000";

export type AuthResult = {
  token: string;
  me: MeResponse;
};

export async function loginWithInitData(initData: string): Promise<AuthResult> {
  const res = await fetch(`${API_URL}/auth/telegram`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ initData }),
  });
  if (!res.ok) throw new Error(`auth_failed_${res.status}`);
  return res.json() as Promise<AuthResult>;
}

export async function loginMock(): Promise<AuthResult> {
  const res = await fetch(`${API_URL}/auth/telegram`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ mock: true }),
  });
  if (!res.ok) throw new Error(`mock_auth_failed_${res.status}`);
  return res.json() as Promise<AuthResult>;
}

export async function fetchMe(token: string): Promise<MeResponse> {
  const res = await fetch(`${API_URL}/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(`me_failed_${res.status}`);
  return res.json() as Promise<MeResponse>;
}