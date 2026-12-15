import { cookies } from "next/headers";

export type CurrentUser = { id: number; email: string; name: string | null };

export async function getCurrentUser(): Promise<CurrentUser | null> {
    const session = (await cookies()).get("session")?.value;
    if (!session) return null;

    try {
        const response = await fetch(`${process.env.API_URL}/auth/me`, {
            headers: { cookie: `session=${session}` },
            cache: "no-store",
        });
        return response.ok ? await response.json() : null;
    } catch {
        return null;
    }
}
