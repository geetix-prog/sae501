"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import TravelElement, { type Travel } from "./TravelElement";
import NewTravelElement from "./NewTravelElement";

export default function TravelsList({ travels, selectedId }: { travels: Travel[]; selectedId: number | null }) {
    const router = useRouter();
    const [creating, setCreating] = useState(false);

    return (
        <div className="sticky top-20 w-full m-5 space-y-3">
            <span className="block uppercase text-dark">Mes voyages</span>

            {travels.length === 0 && !creating ? (
                <p>Aucun voyage pour le moment.</p>
            ) : (
                travels.map((travel) => (
                    <TravelElement key={travel.id} travel={travel} selected={!creating && travel.id === selectedId} />
                ))
            )}

            {creating ? (
                <NewTravelElement
                    onCancel={() => setCreating(false)}
                    onCreated={(travel) => {
                        setCreating(false);
                        router.push(`/travel?id=${travel.id}`, { scroll: false });
                        router.refresh();
                    }}
                />
            ) : (
                <button
                    type="button"
                    onClick={() => setCreating(true)}
                    className="flex items-center border-2 border-transparent transition-colors duration-150 hover:border-secondary rounded-2xl w-full hover:text-secondary bg-white/50 py-3 px-5 cursor-pointer"
                >
                    <span aria-hidden="true" className="text-xl border-2 border-dashed border-white/70 rounded-xl h-8 w-8 shrink-0 flex items-center justify-center font-semibold leading-none">+</span>
                    <span className="text-lg font-bold">Créer un voyage</span>
                </button>
            )}
        </div>
    );
}
