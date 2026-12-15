"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import TravelCalendar from "./TravelCalendar";
import TravelBudget from "./TravelBudget";
import TravelChat from "./TravelChat";
import type { TravelPoint, TravelRange } from "./TravelElement";

const TravelMap = dynamic(() => import("./TravelMap"), {
    ssr: false,
    loading: () => <div className="h-125 w-full rounded-2xl bg-white/50 flex items-center justify-center text-dark">Chargement de la carte…</div>,
});

const panels = [
    { key: "map", label: "Carte" },
    { key: "calendar", label: "Calendrier" },
    { key: "budget", label: "Budget" },
    { key: "chat", label: "Chat" },
] as const;

type PanelKey = (typeof panels)[number]["key"];

export default function TravelPanels({ travelId, travelRange, initialPoints }: { travelId: number; travelRange: TravelRange; initialPoints: TravelPoint[] }) {
    const [active, setActive] = useState<PanelKey>("map");
    const [points, setPoints] = useState(initialPoints);

    return (
        <div className="space-y-4">
            <div className="flex gap-2 bg-white/25 rounded-2xl p-2">
                {panels.map((panel) => (
                    <button
                        key={panel.key}
                        type="button"
                        onClick={() => setActive(panel.key)}
                        className={`${active === panel.key ? "bg-secondary text-white" : "hover:bg-secondary/20"} flex-1 cursor-pointer rounded-xl py-2 px-4 font-bold transition-colors duration-250`}
                    >
                        {panel.label}
                    </button>
                ))}
            </div>

            {active === "map" && (
                <TravelMap travelId={travelId} travelRange={travelRange} points={points} onAdded={(point) => setPoints((current) => [...current, point])}
                    onRemoved={(id) => setPoints((current) => current.filter((point) => point.id !== id))}
                    onUpdated={(updated) => setPoints((current) => current.map((point) => (point.id === updated.id ? { ...point, ...updated } : point)))}
                />
            )}
            {active === "calendar" && <TravelCalendar travelId={travelId} travelRange={travelRange} points={points} />}
            {active === "budget" && <TravelBudget />}
            {active === "chat" && <TravelChat />}
        </div>
    );
}
