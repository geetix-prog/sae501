"use client";

import { useState, type FormEvent } from "react";
import { patch } from "@/lib/api";
import type { TravelActivity, TravelPoint, TravelRange } from "./TravelElement";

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
};

function DatesForm({ travelId, travelRange, point, suggestedArrival, onSaved, onCancel }: Omit<TravelStepCardProps, "isStart" | "onUpdated" | "activities"> & { onSaved: (point: StepDates) => void; onCancel: () => void }) {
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

function ActivityItem({ activity }: { activity: TravelActivity }) {
    const { startAt, endAt } = activity;

    return (
        <li className="bg-white text-foreground rounded-xl px-4 py-3 flex gap-4">
            <div className="w-24 shrink-0 text-sm text-dark">
                {startAt ? (
                    <>
                        <span className="block font-bold first-letter:uppercase">{formatActivityDay(startAt)}</span>
                        <span>
                            {formatActivityTime(startAt)}
                            {endAt && ` - ${formatActivityTime(endAt)}`}
                        </span>
                    </>
                ) : (
                    <span>Horaire libre</span>
                )}
            </div>
            <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold">{activity.title}</span>
                    {activity.category && (
                        <span className="text-xs bg-dark/10 text-dark rounded-full px-2 py-0.5">{activity.category}</span>
                    )}
                </div>
                {activity.address && <p className="text-sm text-dark">{activity.address}</p>}
                {activity.description && <p className="text-sm mt-1">{activity.description}</p>}
            </div>
        </li>
    );
}

export default function TravelStepCard({ travelId, travelRange, point, activities, suggestedArrival, isStart, onUpdated }: TravelStepCardProps) {
    const [editing, setEditing] = useState(false);
    const [showActivities, setShowActivities] = useState(false);
    const { arrivalDate, departureDate } = point;

    return (
        <div className={`${isStart ? "bg-dark" : "bg-secondary"} text-white rounded-2xl px-6 py-4`}>
            <div className="flex items-center justify-between gap-4">
                <div className="min-w-0">
                    <h4 className="text-2xl font-bold truncate">{point.name}</h4>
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
                    className={`${showActivities ? "bg-white text-foreground" : "bg-white/20"} shrink-0 hover:bg-white hover:text-foreground rounded-xl px-4 py-2 font-bold cursor-pointer transition-colors`}
                >
                    {showActivities ? "Masquer les activités" : `Voir les activités (${activities.length})`}
                </button>
            </div>
            {showActivities && (
                activities.length === 0 ? (
                    <p className="mt-4 opacity-75">Aucune activité prévue pour cette étape.</p>
                ) : (
                    <ul className="mt-4 space-y-2">
                        {activities.map((activity) => (
                            <ActivityItem key={activity.id} activity={activity} />
                        ))}
                    </ul>
                )
            )}
        </div>
    );
}
