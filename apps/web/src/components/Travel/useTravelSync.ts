"use client";

import type { Dispatch, SetStateAction } from "react";
import { useRouter } from "next/navigation";
import { displayName } from "@/components/Avatar";
import { showToast } from "@/lib/toast";
import { useTravelEvents } from "@/lib/travelRoom";
import type { TravelActivity, TravelPoint, TravelTransport } from "./TravelSelector/TravelElement";

type PointDates = Pick<TravelPoint, "id" | "arrivalDate" | "departureDate">;

const byPosition = (a: TravelPoint, b: TravelPoint) => a.position - b.position || a.id - b.id;
const byStart = (a: TravelActivity, b: TravelActivity) => (a.startAt ?? "￿").localeCompare(b.startAt ?? "￿") || a.id - b.id;

export const upsertPoint = (points: TravelPoint[], point: TravelPoint) =>
    [...points.filter((item) => item.id !== point.id), point].sort(byPosition);

export const removePoint = (points: TravelPoint[], id: number) => points.filter((point) => point.id !== id);

export const mergePointDates = (points: TravelPoint[], dates: PointDates) =>
    points.map((point) => (point.id === dates.id ? { ...point, ...dates } : point));

export const upsertActivity = (activities: TravelActivity[], activity: TravelActivity) =>
    [...activities.filter((item) => item.id !== activity.id), activity].sort(byStart);

export const removeActivity = (activities: TravelActivity[], id: number) => activities.filter((activity) => activity.id !== id);

export const upsertTransport = (transports: TravelTransport[], transport: TravelTransport) => [
    ...transports.filter((item) => item.fromId !== transport.fromId || item.toId !== transport.toId),
    transport,
];

type Setters = {
    setPoints: Dispatch<SetStateAction<TravelPoint[]>>;
    setActivities: Dispatch<SetStateAction<TravelActivity[]>>;
    setTransports: Dispatch<SetStateAction<TravelTransport[]>>;
};

export function useTravelSync(travelId: number, currentUserId: number, points: TravelPoint[], { setPoints, setActivities, setTransports }: Setters) {
    const router = useRouter();
    const pointName = (id: number) => points.find((point) => point.id === id)?.name;

    useTravelEvents(travelId, (event) => {
        const mine = event.by.id === currentUserId;
        const who = event.by.firstName || displayName(event.by);
        const notify = (message: string) => {
            if (!mine) showToast(message);
        };

        switch (event.type) {
            case "point:added": {
                const point = event.data as TravelPoint;
                setPoints((current) => upsertPoint(current, point));
                notify(`${who} a ajouté l'étape ${point.name}`);
                break;
            }
            case "point:removed": {
                const { id } = event.data as { id: number };
                const name = pointName(id);
                setPoints((current) => removePoint(current, id));
                setActivities((current) => current.filter((activity) => activity.stepId !== id));
                setTransports((current) => current.filter((transport) => transport.fromId !== id && transport.toId !== id));
                notify(name ? `${who} a supprimé l'étape ${name}` : `${who} a supprimé une étape`);
                break;
            }
            case "point:updated": {
                const dates = event.data as PointDates;
                setPoints((current) => mergePointDates(current, dates));
                const name = pointName(dates.id);
                notify(name ? `${who} a modifié les dates de ${name}` : `${who} a modifié des dates`);
                break;
            }
            case "activity:added": {
                const activity = event.data as TravelActivity;
                setActivities((current) => upsertActivity(current, activity));
                const name = pointName(activity.stepId);
                notify(`${who} a ajouté l'activité ${activity.title}${name ? ` à ${name}` : ""}`);
                break;
            }
            case "activity:removed": {
                const { id } = event.data as { id: number };
                setActivities((current) => removeActivity(current, id));
                notify(`${who} a supprimé une activité`);
                break;
            }
            case "transport:changed": {
                const transport = event.data as TravelTransport;
                setTransports((current) => upsertTransport(current, transport));
                const from = pointName(transport.fromId);
                const to = pointName(transport.toId);
                const mode = transport.mode === "train" ? "le train" : "la voiture";
                notify(from && to ? `${who} a choisi ${mode} entre ${from} et ${to}` : `${who} a changé un mode de transport`);
                break;
            }
            case "travel:updated":
                router.refresh();
                notify(`${who} a modifié les informations du voyage`);
                break;
            case "travel:deleted":
                if (!mine) {
                    showToast(`${who} a supprimé ce voyage`);
                    router.replace("/travel", { scroll: false });
                    router.refresh();
                }
                break;
        }
    });
}
