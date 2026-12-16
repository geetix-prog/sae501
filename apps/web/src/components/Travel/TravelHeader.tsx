"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { del } from "@/lib/api";
import Image from "next/image";
import Calendar from "@/assets/calendar.svg";
import TravelForm from "./TravelSelector/TravelForm";
import type { Travel } from "./TravelSelector/TravelElement";

const formatDate = (value: string | null) => value ? new Date(value).toLocaleDateString("fr-FR", { day: "numeric", month: "long" }) : "";

export default function TravelHeader({ travel }: { travel: Travel }) {
    const router = useRouter();
    const [editing, setEditing] = useState(false);
    const [confirming, setConfirming] = useState(false);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const isOwner = travel.role === "owner";

    const remove = async () => {
        setPending(true);
        setError(null);
        try {
            await del(`travel/${travel.id}`);
            router.push("/travel", { scroll: false });
            router.refresh();
        } catch (e) {
            setError(e instanceof Error ? e.message : "Une erreur est survenue");
            setPending(false);
        }
    };

    if (editing) {
        return (
            <div className="max-w-xl">
                <TravelForm
                    travel={travel}
                    onCancel={() => setEditing(false)}
                    onSaved={() => {
                        setEditing(false);
                        router.refresh();
                    }}
                />
            </div>
        );
    }

    return (
        <div className="flex flex-col-reverse md:flex-row md:items-start md:justify-between gap-3 md:gap-6">
            <div className="min-w-0">
                {(travel.startDate || travel.endDate) && (
                    <div className="flex gap-2">
                        <Image src={Calendar} alt="" />
                        <p className="text-dark">{formatDate(travel.startDate)} - {formatDate(travel.endDate)}</p>
                    </div>
                )}
                <h3 className="text-dark text-3xl md:text-5xl font-bold wrap-break-word">{travel.title}</h3>
                {travel.description && <p className="text-dark mt-3 whitespace-pre-line">{travel.description}</p>}
            </div>
            <div className="shrink-0 flex flex-col md:items-end gap-2">
                {confirming ? (
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="text-dark w-full md:w-auto">Supprimer ce voyage et tout son contenu ?</span>
                        <button
                            type="button"
                            onClick={() => setConfirming(false)}
                            disabled={pending}
                            className="border border-dark/30 rounded-lg px-3 py-1 cursor-pointer hover:bg-dark/10 transition-colors"
                        >
                            Annuler
                        </button>
                        <button
                            type="button"
                            onClick={remove}
                            disabled={pending}
                            className="bg-red-600 text-white rounded-lg px-3 py-1 font-bold cursor-pointer disabled:opacity-50"
                        >
                            {pending ? "…" : "Supprimer"}
                        </button>
                    </div>
                ) : (
                    <div className="flex gap-2">
                        <button
                            type="button"
                            onClick={() => setEditing(true)}
                            className="bg-white/50 hover:bg-secondary hover:text-white rounded-lg px-3 py-1 font-bold cursor-pointer transition-colors"
                        >
                            Modifier
                        </button>
                        {isOwner && (
                            <button
                                type="button"
                                onClick={() => setConfirming(true)}
                                className="text-red-600 border border-red-600 rounded-lg px-3 py-1 font-bold cursor-pointer hover:bg-red-600 hover:text-white transition-colors"
                            >
                                Supprimer
                            </button>
                        )}
                    </div>
                )}
                {error && <p className="text-red-600 text-sm">{error}</p>}
            </div>
        </div>
    );
}
