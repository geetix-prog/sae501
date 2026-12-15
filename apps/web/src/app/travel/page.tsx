import { Suspense } from "react";
import { getCurrentUser, serverGet } from "@/lib/session";
import TravelsList from "@/components/Travel/TravelsList";
import TravelDetail from "@/components/Travel/TravelDetail";
import type { Travel, TravelPoint } from "@/components/Travel/TravelElement";

type SearchParams = Promise<{ id?: string }>;

async function TravelContent({ searchParams }: { searchParams: SearchParams }) {
    const { id } = await searchParams;
    const user = await getCurrentUser();
    const travels = user ? (await serverGet<Travel[]>(`travel/user/${user.id}`)) ?? [] : [];
    const currentTravel = travels.find((travel) => travel.id === Number(id)) ?? null;
    const points = currentTravel ? (await serverGet<TravelPoint[]>(`travel/${currentTravel.id}/points`)) ?? [] : [];

    return (
        <div className="w-full flex">
            <div className="w-1/4">
                <TravelsList travels={travels} selectedId={currentTravel?.id ?? null} />
            </div>
            <div className="w-3/4 m-5">
                {currentTravel ? (
                    <TravelDetail travel={currentTravel} points={points} />
                ) : (
                    <p className="text-dark">Sélectionnez un voyage pour voir ses détails.</p>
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
