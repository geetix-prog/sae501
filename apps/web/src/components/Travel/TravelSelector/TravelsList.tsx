"use client";

import { useEffect, useState } from "react";
import { getSocket } from "@/lib/socket";
import { useRouter } from "next/navigation";
import TravelElement, { type Travel } from "./TravelElement";
import TravelForm from "./TravelForm";
import PendingInvitations from "./PendingInvitations";

export default function TravelsList({ travels, selectedId }: { travels: Travel[]; selectedId: number | null }) {
    const router = useRouter();
    const [creating, setCreating] = useState(false);

    useEffect(() => {
        const socket = getSocket();
        const onChanged = () => router.refresh();
        socket.on("travels:changed", onChanged);
        return () => {
            socket.off("travels:changed", onChanged);
        };
    }, [router]);

    return (
        <div className="md:sticky md:top-20 w-full p-4 md:p-5 space-y-3">
            <span className="block uppercase text-dark">Mes voyages</span>

            {travels.length === 0 && !creating && <p>Aucun voyage pour le moment.</p>}
            <div className="flex md:flex-col gap-3 overflow-x-auto md:overflow-visible snap-x scroll-px-4 md:scroll-px-0 -mx-4 px-4 md:mx-0 md:px-0 pb-1 md:pb-0 empty:hidden [overflow-anchor:none]">
                <PendingInvitations />
                {travels.map((travel) => (
                    <TravelElement key={travel.id} travel={travel} selected={!creating && travel.id === selectedId} />
                ))}
            </div>

            {creating ? (
                <TravelForm
                    onCancel={() => setCreating(false)}
                    onSaved={(travel) => {
                        setCreating(false);
                        router.push(`/travel?id=${travel.id}`, { scroll: false });
                        router.refresh();
                    }}
                />
            ) : (
                <button
                    type="button"
                    onClick={() => setCreating(true)}
                    className="flex items-center gap-3 border-2 border-transparent transition-colors duration-150 hover:border-secondary rounded-2xl w-full hover:text-secondary bg-white/50 py-3 px-5 cursor-pointer"
                >
                    <span aria-hidden="true" className="text-xl border-2 border-dashed border-white/70 rounded-xl h-8 w-8 shrink-0 flex items-center justify-center font-semibold leading-none">+</span>
                    <span className="text-lg font-bold">Créer un voyage</span>
                </button>
            )}
        </div>
    );
}
