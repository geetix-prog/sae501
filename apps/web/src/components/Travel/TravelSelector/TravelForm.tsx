"use client";

import { useState, type FormEvent } from "react";
import { patch, post } from "@/lib/api";
import type { Travel } from "./TravelElement";

type TravelFormProps = {
    travel?: Pick<Travel, "id" | "title" | "description" | "startDate" | "endDate">;
    onSaved: (travel: Travel) => void;
    onCancel: () => void;
};

export default function TravelForm({ travel, onSaved, onCancel }: TravelFormProps) {
    const [title, setTitle] = useState(travel?.title ?? "");
    const [startDate, setStartDate] = useState(travel?.startDate ?? "");
    const [endDate, setEndDate] = useState(travel?.endDate ?? "");
    const [description, setDescription] = useState(travel?.description ?? "");
    const [pending, setPending] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const invalidRange = Boolean(startDate && endDate && endDate < startDate);
    const valid = title.trim().length > 0 && !invalidRange;

    const submit = async (event: FormEvent) => {
        event.preventDefault();
        setPending(true);
        setError(null);
        try {
            const values = {
                title,
                description,
                startDate: startDate || null,
                endDate: endDate || null,
            };
            const saved = travel ? await patch(`travel/${travel.id}`, values) : await post("travel", values);
            onSaved(saved);
        } catch (e) {
            setError(e instanceof Error ? e.message : "Une erreur est survenue");
            setPending(false);
        }
    };

    const inputClass = "bg-white text-foreground rounded-lg px-3 py-2 outline-none w-full min-w-0";

    return (
        <form onSubmit={submit} className="bg-secondary text-white w-full rounded-2xl py-5 px-5 flex flex-col space-y-3">
            <input
                autoFocus
                value={title}
                maxLength={255}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Nom du voyage"
                aria-label="Nom du voyage"
                className="bg-transparent border-b-2 border-white/60 focus:border-white text-xl font-black placeholder:text-white/60 outline-none pb-1"
            />
            <div className="flex gap-2">
                <label className="flex flex-col text-sm flex-1 min-w-0">
                    Début
                    <input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} className={inputClass} />
                </label>
                <label className="flex flex-col text-sm flex-1 min-w-0">
                    Fin
                    <input type="date" value={endDate} min={startDate || undefined} onChange={(event) => setEndDate(event.target.value)} className={inputClass} />
                </label>
            </div>
            <label className="flex flex-col text-sm">
                Description
                <textarea value={description} rows={2} onChange={(event) => setDescription(event.target.value)} className={`${inputClass} resize-y`} />
            </label>
            {invalidRange && <p className="text-sm">La fin doit être après le début.</p>}
            {error && <p className="text-sm">{error}</p>}
            <div className="flex justify-end gap-2">
                <button
                    type="button"
                    onClick={onCancel}
                    className="border border-white/60 rounded-lg px-3 py-1 cursor-pointer hover:bg-white/20 transition-colors"
                >
                    Annuler
                </button>
                <button
                    type="submit"
                    disabled={pending || !valid}
                    className="bg-white text-foreground rounded-lg px-3 py-1 font-bold cursor-pointer disabled:opacity-50"
                >
                    {travel ? (pending ? "Enregistrement…" : "Enregistrer") : (pending ? "Création…" : "Créer")}
                </button>
            </div>
        </form>
    );
}
