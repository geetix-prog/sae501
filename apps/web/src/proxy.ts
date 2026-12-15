import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE = "session";

export async function proxy(request: NextRequest) {
    const session = request.cookies.get(SESSION_COOKIE)?.value;

    if (!session) {
        return NextResponse.next();
    }

    try {
        const res = await fetch(`${process.env.API_URL}/auth/me`, {
            headers: { cookie: `${SESSION_COOKIE}=${session}` },
            cache: "no-store",
        });

        if (res.ok) {
            return NextResponse.redirect(new URL("/", request.url));
        }

        if (res.status === 401) {
            const response = NextResponse.next();
            response.cookies.delete(SESSION_COOKIE);
            return response;
        }
    } catch {
        // API injoignable : on laisse afficher la page de login
    }

    return NextResponse.next();
}

export const config = {
    matcher: ["/login"],
};
