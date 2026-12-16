"use client";

import { useState, type FormEvent } from "react";
import { del, patch, post } from "@/lib/api";
import type { TravelActivity, TravelPoint, TravelRange } from "../TravelSelector/TravelElement";

const DAY = 24 * 60 * 60 * 1000;

const formatStepDate = (value: string) =>
    new Date(value).toLocaleDateString("fr-FR", { day: "numeric", month: "long", timeZone: "UTC" });

const stayLength = (arrival: string, departure: string) => {
    const days = Math.round((new Date(departure).getTime() - new Date(arrival).getTime()) / DAY);
    if (days <= 0) return "Sur la journée";
    return `${days} jour${days > 1 ? "s" : ""}`;
};

type StepDates = Pick<TravelPoint, "id" | "arrivalDate" | "departureDate">;

type TravelStepCardProps = {
    travelId: number;
    travelRange: TravelRange;
    point: TravelPoint;
    activities: TravelActivity[];
    suggestedArrival: string | null;
    isStart: boolean;
    onUpdated: (point: StepDates) => void;
    onActivityAdded: (activity: TravelActivity) => void;
    onActivityRemoved: (id: number) => void;
};

function DatesForm({ travelId, travelRange, point, suggestedArrival, onSaved, onCancel }: Omit<TravelStepCardProps, "isStart" | "onUpdated" | "onActivityAdded" | "onActivityRemoved" | "activities"> & { onSaved: (point: StepDates) => void; onCancel: () => void }) {
    const [arrival, setArrival] = useState(point.arrivalDate ?? suggestedArrival ?? "");
    const [departure, setDeparture] = useState(point.departureDate ?? "");
    const [pending, setPending] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const invalid = Boolean(arrival && departure && departure < arrival);

    const submit = async (event: FormEvent) => {
        event.preventDefault();
        setPending(true);
        setError(null);
        try {
            const updated = await patch(`travel/${travelId}/points/${point.id}`, {
                arrivalDate: arrival || null,
                departureDate: departure || null,
            });
            onSaved(updated);
        } catch (e) {
            setError(e instanceof Error ? e.message : "Une erreur est survenue");
            setPending(false);
        }
    };

    const inputClass = "bg-white text-foreground rounded-lg px-2 py-1 outline-none";

    return (
        <form onSubmit={submit} className="flex flex-wrap items-end gap-3 mt-2">
            <label className="flex flex-col text-sm">
                Arrivée
                <input
                    type="date"
                    value={arrival}
                    min={travelRange.start ?? undefined}
                    max={travelRange.end ?? undefined}
                    onChange={(event) => setArrival(event.target.value)}
                    className={inputClass}
                />
            </label>
            <label className="flex flex-col text-sm">
                Départ
                <input
                    type="date"
                    value={departure}
                    min={arrival || travelRange.start || undefined}
                    max={travelRange.end ?? undefined}
                    onChange={(event) => setDeparture(event.target.value)}
                    className={inputClass}
                />
            </label>
            <div className="flex gap-2">
                <button
                    type="button"
                    onClick={onCancel}
                    className="border border-white/60 rounded-lg px-3 py-1 cursor-pointer hover:bg-white/20 transition-colors"
                >
                    Annuler
                </button>
                <button
                    type="submit"
                    disabled={pending || invalid}
                    className="bg-white text-foreground rounded-lg px-3 py-1 font-bold cursor-pointer disabled:opacity-50"
                >
                    {pending ? "…" : "Enregistrer"}
                </button>
            </div>
            {invalid && <p className="w-full text-sm">Le départ doit être après l&apos;arrivée.</p>}
            {error && <p className="w-full text-sm">{error}</p>}
        </form>
    );
}

const formatActivityDay = (value: string) =>
    new Date(value).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" });

const formatActivityTime = (value: string) =>
    new Date(value).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

function ActivityItem({ travelId, activity, onRemoved }: { travelId: number; activity: TravelActivity; onRemoved: (id: number) => void }) {
    const { startAt, endAt } = activity;
    const [confirming, setConfirming] = useState(false);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const remove = async () => {
        setPending(true);
        setError(null);
        try {
            await del(`travel/${travelId}/activities/${activity.id}`);
            onRemoved(activity.id);
        } catch (e) {
            setError(e instanceof Error ? e.message : "Une erreur est survenue");
            setPending(false);
        }
    };

    return (
        <li className="bg-white text-foreground rounded-xl px-4 py-3 flex flex-wrap md:flex-nowrap gap-x-4 gap-y-1">
            <div className="w-full md:w-24 shrink-0 text-sm text-dark">
                {startAt ? (
                    <>
                        <span className="md:block font-bold first-letter:uppercase">{formatActivityDay(startAt)} </span>
                        <span>
                            {formatActivityTime(startAt)}
                            {endAt && ` - ${formatActivityTime(endAt)}`}
                        </span>
                    </>
                ) : (
                    <span>Horaire libre</span>
                )}
            </div>
            <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold">{activity.title}</span>
                    {activity.category && (
                        <span className="text-xs bg-dark/10 text-dark rounded-full px-2 py-0.5">{activity.category}</span>
                    )}
                </div>
                {activity.address && <p className="text-sm text-dark">{activity.address}</p>}
                {activity.description && <p className="text-sm mt-1">{activity.description}</p>}
                {error && <p className="text-sm text-red-600 mt-1">{error}</p>}
            </div>
            <div className="shrink-0 self-start flex gap-2">
                {confirming ? (
                    <>
                        <button
                            type="button"
                            onClick={() => setConfirming(false)}
                            disabled={pending}
                            className="border border-dark/30 rounded-lg px-3 py-1 text-sm cursor-pointer hover:bg-dark/10 transition-colors"
                        >
                            Annuler
                        </button>
                        <button
                            type="button"
                            onClick={remove}
                            disabled={pending}
                            className="bg-red-600 text-white rounded-lg px-3 py-1 text-sm font-bold cursor-pointer disabled:opacity-50"
                        >
                            {pending ? "…" : "Supprimer"}
                        </button>
                    </>
                ) : (
                    <button
                        type="button"
                        onClick={() => setConfirming(true)}
                        aria-label={`Supprimer l'activité ${activity.title}`}
                        className="text-dark hover:text-red-600 hover:bg-red-600/10 rounded-lg h-8 w-8 flex items-center justify-center text-xl leading-none cursor-pointer transition-colors"
                    >
                        ×
                    </button>
                )}
            </div>
        </li>
    );
}

function ActivityForm({ travelId, point, onAdded, onCancel }: { travelId: number; point: TravelPoint; onAdded: (activity: TravelActivity) => void; onCancel: () => void }) {
    const [title, setTitle] = useState("");
    const [category, setCategory] = useState("");
    const [start, setStart] = useState(point.arrivalDate ? `${point.arrivalDate}T10:00` : "");
    const [end, setEnd] = useState("");
    const [address, setAddress] = useState("");
    const [description, setDescription] = useState("");
    const [pending, setPending] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const invalidRange = Boolean(start && end && end < start);
    const missingStart = Boolean(end && !start);
    const valid = title.trim().length > 0 && !invalidRange && !missingStart;

    const submit = async (event: FormEvent) => {
        event.preventDefault();
        setPending(true);
        setError(null);
        try {
            const activity = await post(`travel/${travelId}/points/${point.id}/activities`, {
                title,
                category,
                description,
                address,
                startAt: start ? new Date(start).toISOString() : null,
                endAt: end ? new Date(end).toISOString() : null,
            });
            onAdded(activity);
        } catch (e) {
            setError(e instanceof Error ? e.message : "Une erreur est survenue");
            setPending(false);
        }
    };

    const inputClass = "border border-dark/30 rounded-lg px-3 py-2 text-foreground outline-none focus:border-secondary";
    const labelClass = "flex flex-col text-sm text-dark";

    return (
        <form onSubmit={submit} className="bg-white text-foreground rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap gap-3">
                <label className={`${labelClass} flex-1 min-w-48`}>
                    Titre
                    <input autoFocus value={title} maxLength={255} onChange={(event) => setTitle(event.target.value)} placeholder="Ex : visite du musée" className={inputClass} />
                </label>
                <label className={`${labelClass} w-48`}>
                    Catégorie
                    <input value={category} maxLength={100} onChange={(event) => setCategory(event.target.value)} placeholder="Ex : culture" className={inputClass} />
                </label>
            </div>
            <div className="flex flex-wrap gap-3">
                <label className={labelClass}>
                    Début
                    <input type="datetime-local" value={start} onChange={(event) => setStart(event.target.value)} className={inputClass} />
                </label>
                <label className={labelClass}>
                    Fin
                    <input type="datetime-local" value={end} min={start || undefined} onChange={(event) => setEnd(event.target.value)} className={inputClass} />
                </label>
                <label className={`${labelClass} flex-1 min-w-48`}>
                    Adresse
                    <input value={address} onChange={(event) => setAddress(event.target.value)} className={inputClass} />
                </label>
            </div>
            <label className={labelClass}>
                Description
                <textarea value={description} rows={2} onChange={(event) => setDescription(event.target.value)} className={`${inputClass} resize-y`} />
            </label>
            {invalidRange && <p className="text-red-600 text-sm">La fin doit être après le début.</p>}
            {missingStart && <p className="text-red-600 text-sm">Indiquez un début si vous renseignez une fin.</p>}
            {error && <p className="text-red-600 text-sm">{error}</p>}
            <div className="flex justify-end gap-2">
                <button type="button" onClick={onCancel} className="border border-dark/30 rounded-lg px-4 py-2 cursor-pointer hover:bg-dark/10 transition-colors">
                    Annuler
                </button>
                <button type="submit" disabled={pending || !valid} className="bg-secondary text-white rounded-lg px-4 py-2 font-bold cursor-pointer disabled:opacity-50">
                    {pending ? "Ajout…" : "Ajouter"}
                </button>
            </div>
        </form>
    );
}

export default function TravelStepCard({ travelId, travelRange, point, activities, suggestedArrival, isStart, onUpdated, onActivityAdded, onActivityRemoved }: TravelStepCardProps) {
    const [editing, setEditing] = useState(false);
    const [showActivities, setShowActivities] = useState(false);
    const [addingActivity, setAddingActivity] = useState(false);
    const { arrivalDate, departureDate } = point;

    return (
        <div className={`${isStart ? "bg-dark" : "bg-secondary"} text-white rounded-2xl px-4 md:px-6 py-4`}>
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 md:gap-4">
                <div className="min-w-0">
                    <h4 className="text-xl md:text-2xl font-bold truncate">{point.name}</h4>
                    {editing ? (
                        <DatesForm
                            travelId={travelId}
                            travelRange={travelRange}
                            point={point}
                            suggestedArrival={suggestedArrival}
                            onCancel={() => setEditing(false)}
                            onSaved={(updated) => {
                                setEditing(false);
                                onUpdated(updated);
                            }}
                        />
                    ) : (
                        <button
                            type="button"
                            onClick={() => setEditing(true)}
                            className="text-left cursor-pointer hover:underline"
                        >
                            {arrivalDate && departureDate ? (
                                <span className="opacity-90">
                                    {formatStepDate(arrivalDate)} - {formatStepDate(departureDate)}
                                    <span className="opacity-75"> · {stayLength(arrivalDate, departureDate)}</span>
                                </span>
                            ) : arrivalDate ? (
                                <span className="opacity-90">À partir du {formatStepDate(arrivalDate)}</span>
                            ) : (
                                <span className="opacity-75">+ Ajouter des dates</span>
                            )}
                        </button>
                    )}
                </div>
                <button
                    type="button"
                    onClick={() => setShowActivities((open) => !open)}
                    aria-expanded={showActivities}
                    className={`${showActivities ? "bg-white text-foreground" : "bg-white/20"} shrink-0 self-start md:self-auto hover:bg-white hover:text-foreground rounded-xl px-4 py-2 font-bold cursor-pointer transition-colors`}
                >
                    {showActivities ? "Masquer les activités" : `Voir les activités (${activities.length})`}
                </button>
            </div>
            {showActivities && (
                <div className="mt-4 space-y-2">
                    {activities.length === 0 && !addingActivity && (
                        <p className="opacity-75">Aucune activité prévue pour cette étape.</p>
                    )}
                    {activities.length > 0 && (
                        <ul className="space-y-2">
                            {activities.map((activity) => (
                                <ActivityItem key={activity.id} travelId={travelId} activity={activity} onRemoved={onActivityRemoved} />
                            ))}
                        </ul>
                    )}
                    {addingActivity ? (
                        <ActivityForm
                            travelId={travelId}
                            point={point}
                            onCancel={() => setAddingActivity(false)}
                            onAdded={(activity) => {
                                setAddingActivity(false);
                                onActivityAdded(activity);
                            }}
                        />
                    ) : (
                        <button
                            type="button"
                            onClick={() => setAddingActivity(true)}
                            className="w-full flex items-center gap-3 border-2 border-dashed border-white/70 text-white rounded-xl px-4 py-3 cursor-pointer hover:bg-white/10 transition-colors"
                        >
                            <span aria-hidden="true" className="text-xl border-2 border-dashed border-white/70 rounded-xl h-8 w-8 shrink-0 flex items-center justify-center font-semibold leading-none">+</span>
                            <span className="font-bold">Ajouter une activité</span>
                        </button>
                    )}
                </div>
            )}
        </div>
    );
}
