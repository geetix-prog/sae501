import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";

async function HomeRedirect() {
    const user = await getCurrentUser();
    redirect(user ? "/travel" : "/login");
    return null;
}

export default function Home() {
    return (
        <Suspense fallback={null}>
            <HomeRedirect />
        </Suspense>
    );
}
