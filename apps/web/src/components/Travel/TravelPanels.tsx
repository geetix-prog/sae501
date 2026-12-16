"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import TravelCalendar from "./Calendar/TravelCalendar";
import TravelBudget from "./Budget/TravelBudget";
import TravelChat from "./Chat/TravelChat";
import { useTravelRoom } from "@/lib/travelRoom";
import { mergePointDates, removePoint, upsertActivity, upsertPoint, upsertTransport, useTravelSync, removeActivity } from "./useTravelSync";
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
    currentUserId: number;
    travelId: number;
    travelTitle: string;
    travelRange: TravelRange;
    initialPoints: TravelPoint[];
    initialActivities: TravelActivity[];
    initialTransports: TravelTransport[];
};

export default function TravelPanels({ currentUserId, travelId, travelTitle, travelRange, initialPoints, initialActivities, initialTransports }: TravelPanelsProps) {
    useTravelRoom({ id: travelId, title: travelTitle });
    const [active, setActive] = useState<PanelKey>("map");
    const [points, setPoints] = useState(initialPoints);
    const [activities, setActivities] = useState(initialActivities);
    const [transports, setTransports] = useState(initialTransports);
    useTravelSync(travelId, currentUserId, points, { setPoints, setActivities, setTransports });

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
                <TravelMap travelId={travelId} travelRange={travelRange} points={points} activities={activities} transports={transports} onAdded={(point) => setPoints((current) => upsertPoint(current, point))}
                    onRemoved={(id) => {
                        setPoints((current) => removePoint(current, id));
                        setActivities((current) => current.filter((activity) => activity.stepId !== id));
                        setTransports((current) => current.filter((transport) => transport.fromId !== id && transport.toId !== id));
                    }}
                    onUpdated={(updated) => setPoints((current) => mergePointDates(current, updated))}
                    onActivityAdded={(activity) => setActivities((current) => upsertActivity(current, activity))}
                    onActivityRemoved={(id) => setActivities((current) => removeActivity(current, id))}
                    onTransportChanged={(transport) => setTransports((current) => upsertTransport(current, transport))}
                />
            )}
            {active === "calendar" && <TravelCalendar travelRange={travelRange} points={points} activities={activities} />}
            {active === "budget" && <TravelBudget travelId={travelId} currentUserId={currentUserId} />}
            {active === "chat" && <TravelChat travelId={travelId} currentUserId={currentUserId} />}
        </div>
    );
}
