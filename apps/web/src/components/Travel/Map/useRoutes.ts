"use client";

import { useEffect, useRef, useState } from "react";
import type { TransportMode } from "../TravelSelector/TravelElement";

export type LatLng = [number, number];

type RoutedPoint = { id: number; coords: LatLng };

type RouteResult = { positions: LatLng[]; duration: number; distance: number } | "failed";

export type RouteLeg = {
    key: string;
    fromId: number;
    toId: number;
    mode: TransportMode;
    positions: LatLng[];
    duration: number | null;
    distance: number | null;
    status: "loading" | "ok" | "failed";
};

type OsrmResponse = {
    code: string;
    routes?: { duration: number; distance: number; geometry: { coordinates: [number, number][] } }[];
};

const ROUTERS: Record<TransportMode, { url: string; credentials: RequestCredentials }> = {
    car: { url: "https://router.project-osrm.org/route/v1/driving", credentials: "omit" },
    train: { url: `${process.env.NEXT_PUBLIC_API_URL}/route/train`, credentials: "include" },
};

export const pairKey = (fromId: number, toId: number) => `${fromId}-${toId}`;

const legKey = (mode: TransportMode, from: LatLng, to: LatLng) => `${mode}:${from.join(",")};${to.join(",")}`;

async function fetchRoute(mode: TransportMode, from: LatLng, to: LatLng): Promise<RouteResult> {
    const coordinates = `${from[1]},${from[0]};${to[1]},${to[0]}`;
    const { url, credentials } = ROUTERS[mode];
    const response = await fetch(`${url}/${coordinates}?overview=full&geometries=geojson`, { credentials });
    if (!response.ok) return "failed";
    const data: OsrmResponse = await response.json();
    const route = data.routes?.[0];
    if (data.code !== "Ok" || !route) return "failed";
    return {
        positions: route.geometry.coordinates.map(([lon, lat]) => [lat, lon] as LatLng),
        duration: route.duration,
        distance: route.distance,
    };
}

export function useRoutes(points: RoutedPoint[], modes: Record<string, TransportMode>): RouteLeg[] {
    const [results, setResults] = useState<Record<string, RouteResult>>({});
    const requested = useRef(new Set<string>());

    const pairs = points.slice(1).map((to, index) => {
        const from = points[index];
        const mode = modes[pairKey(from.id, to.id)] ?? "car";
        return { key: legKey(mode, from.coords, to.coords), mode, from, to };
    });
    const signature = pairs.map((pair) => pair.key).join("|");

    useEffect(() => {
        if (!signature) return;
        for (const key of signature.split("|")) {
            if (requested.current.has(key)) continue;
            requested.current.add(key);
            const [mode, path] = key.split(":") as [TransportMode, string];
            const [from, to] = path.split(";").map((part) => part.split(",").map(Number) as LatLng);
            fetchRoute(mode, from, to)
                .catch((): RouteResult => "failed")
                .then((result) => setResults((current) => ({ ...current, [key]: result })));
        }
    }, [signature]);

    return pairs.map(({ key, mode, from, to }) => {
        const result = results[key];
        const base = { key, fromId: from.id, toId: to.id, mode };
        if (!result) return { ...base, positions: [from.coords, to.coords], duration: null, distance: null, status: "loading" };
        if (result === "failed") return { ...base, positions: [from.coords, to.coords], duration: null, distance: null, status: "failed" };
        return { ...base, ...result, status: "ok" };
    });
}

export const formatDuration = (seconds: number) => {
    const minutes = Math.max(1, Math.round(seconds / 60));
    if (minutes < 60) return `${minutes} min`;
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    return rest ? `${hours} h ${String(rest).padStart(2, "0")}` : `${hours} h`;
};

export const formatDistance = (meters: number) =>
    meters < 1000 ? `${Math.round(meters)} m` : `${Math.round(meters / 1000).toLocaleString("fr-FR")} km`;
