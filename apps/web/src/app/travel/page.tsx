import { Suspense } from "react";
import { getCurrentUser, serverGet } from "@/lib/session";
import TravelsList from "@/components/Travel/TravelSelector/TravelsList";
import TravelDetail from "@/components/Travel/TravelDetail";
import type { Travel, TravelActivity, TravelPoint, TravelTransport } from "@/components/Travel/TravelSelector/TravelElement";

type SearchParams = Promise<{ id?: string }>;

async function TravelContent({ searchParams }: { searchParams: SearchParams }) {
    const { id } = await searchParams;
    const user = await getCurrentUser();
    const travels = user ? (await serverGet<Travel[]>(`travel/user/${user.id}`)) ?? [] : [];
    const currentTravel = travels.find((travel) => travel.id === Number(id)) ?? travels[0] ?? null;
    const [points, activities, transports] = currentTravel
        ? await Promise.all([
            serverGet<TravelPoint[]>(`travel/${currentTravel.id}/points`),
            serverGet<TravelActivity[]>(`travel/${currentTravel.id}/activities`),
            serverGet<TravelTransport[]>(`travel/${currentTravel.id}/transports`),
        ])
        : [null, null, null];

    return (
        <div className="w-full flex flex-col md:flex-row">
            <div className="w-full md:w-1/4 md:min-w-64 shrink-0">
                <TravelsList travels={travels} selectedId={currentTravel?.id ?? null} />
            </div>
            <div className="min-w-0 flex-1 md:m-5">
                {currentTravel && user ? (
                    <TravelDetail currentUserId={user.id} travel={currentTravel} points={points ?? []} activities={activities ?? []} transports={transports ?? []} />
                ) : (
                    <p className="m-5">Aucun voyage disponible.</p>
                )}
            </div>
        </div>
    );
}

export default function TravelPage({ searchParams }: { searchParams: SearchParams }) {
    return (
        <Suspense fallback={<p className="m-5">Chargement…</p>}>
            <TravelContent searchParams={searchParams} />
        </Suspense>
    );
}
