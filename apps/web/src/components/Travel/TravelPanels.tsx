"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import TravelCalendar from "./Calendar/TravelCalendar";
import TravelBudget from "./Budget/TravelBudget";
import TravelChat from "./Chat/TravelChat";
import type { TravelActivity, TravelPoint, TravelRange, TravelTransport } from "./TravelSelector/TravelElement";

const TravelMap = dynamic(() => import("./Map/TravelMap"), {
    ssr: false,
    loading: () => <div className="h-80 md:h-125 w-full rounded-2xl bg-white/50 flex items-center justify-center text-dark">Chargement de la carte…</div>,
});

const panels = [
    { key: "map", label: "Carte" },
    { key: "calendar", label: "Calendrier" },
    { key: "budget", label: "Budget" },
    { key: "chat", label: "Chat" },
] as const;

type PanelKey = (typeof panels)[number]["key"];

type TravelPanelsProps = {
    travelId: number;
    travelRange: TravelRange;
    initialPoints: TravelPoint[];
    initialActivities: TravelActivity[];
    initialTransports: TravelTransport[];
};

export default function TravelPanels({ travelId, travelRange, initialPoints, initialActivities, initialTransports }: TravelPanelsProps) {
    const [active, setActive] = useState<PanelKey>("map");
    const [points, setPoints] = useState(initialPoints);
    const [activities, setActivities] = useState(initialActivities);
    const [transports, setTransports] = useState(initialTransports);

    return (
        <div className="space-y-4">
            <div className="flex gap-1 md:gap-2 bg-white/25 rounded-2xl p-1 md:p-2">
                {panels.map((panel) => (
                    <button
                        key={panel.key}
                        type="button"
                        onClick={() => setActive(panel.key)}
                        className={`${active === panel.key ? "bg-secondary text-white" : "hover:bg-secondary/20"} flex-1 cursor-pointer rounded-xl py-2 px-1 md:px-4 text-sm md:text-base font-bold transition-colors duration-250`}
                    >
                        {panel.label}
                    </button>
                ))}
            </div>

            {active === "map" && (
                <TravelMap travelId={travelId} travelRange={travelRange} points={points} activities={activities} transports={transports} onAdded={(point) => setPoints((current) => [...current, point])}
                    onRemoved={(id) => {
                        setPoints((current) => current.filter((point) => point.id !== id));
                        setActivities((current) => current.filter((activity) => activity.stepId !== id));
                    }}
                    onUpdated={(updated) => setPoints((current) => current.map((point) => (point.id === updated.id ? { ...point, ...updated } : point)))}
                    onActivityAdded={(activity) => setActivities((current) => [...current, activity].sort((a, b) => (a.startAt ?? "\uffff").localeCompare(b.startAt ?? "\uffff")))}
                    onActivityRemoved={(id) => setActivities((current) => current.filter((activity) => activity.id !== id))}
                    onTransportChanged={(transport) => setTransports((current) => [
                        ...current.filter((item) => item.fromId !== transport.fromId || item.toId !== transport.toId),
                        transport,
                    ])}
                />
            )}
            {active === "calendar" && <TravelCalendar travelRange={travelRange} points={points} activities={activities} />}
            {active === "budget" && <TravelBudget travelId={travelId} />}
            {active === "chat" && <TravelChat />}
        </div>
    );
}
