"use client";

import { useEffect, useRef, useState } from "react";

export type LatLng = [number, number];

type RoutedPoint = { id: number; coords: LatLng };

type RouteResult = { positions: LatLng[]; duration: number; distance: number } | "failed";

export type RouteLeg = {
    key: string;
    fromId: number;
    toId: number;
    positions: LatLng[];
    duration: number | null;
    distance: number | null;
    status: "loading" | "ok" | "failed";
};

type OsrmResponse = {
    code: string;
    routes?: { duration: number; distance: number; geometry: { coordinates: [number, number][] } }[];
};

const legKey = (from: LatLng, to: LatLng) => `${from.join(",")};${to.join(",")}`;

async function fetchRoute(from: LatLng, to: LatLng): Promise<RouteResult> {
    const coordinates = `${from[1]},${from[0]};${to[1]},${to[0]}`;
    const response = await fetch(`https://router.project-osrm.org/route/v1/driving/${coordinates}?overview=full&geometries=geojson`);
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

export function useRoutes(points: RoutedPoint[]): RouteLeg[] {
    const [results, setResults] = useState<Record<string, RouteResult>>({});
    const requested = useRef(new Set<string>());

    const pairs = points.slice(1).map((to, index) => {
        const from = points[index];
        return { key: legKey(from.coords, to.coords), from, to };
    });
    const signature = pairs.map((pair) => pair.key).join("|");

    useEffect(() => {
        if (!signature) return;
        for (const key of signature.split("|")) {
            if (requested.current.has(key)) continue;
            requested.current.add(key);
            const [from, to] = key.split(";").map((part) => part.split(",").map(Number) as LatLng);
            fetchRoute(from, to)
                .catch((): RouteResult => "failed")
                .then((result) => setResults((current) => ({ ...current, [key]: result })));
        }
    }, [signature]);

    return pairs.map(({ key, from, to }) => {
        const result = results[key];
        const base = { key, fromId: from.id, toId: to.id };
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
