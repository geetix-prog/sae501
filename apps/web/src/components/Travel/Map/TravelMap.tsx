"use client";

import "leaflet/dist/leaflet.css";
import { Fragment, useEffect, useState, type FormEvent, type KeyboardEvent } from "react";
import L from "leaflet";
import { MapContainer, Marker, Polyline, Popup, TileLayer, Tooltip, useMapEvents } from "react-leaflet";
import { del, post } from "@/lib/api";
import type { TransportMode, TravelActivity, TravelPoint, TravelRange, TravelTransport } from "../TravelSelector/TravelElement";
import TravelStepCard from "./TravelStepCard";
import { formatDistance, formatDuration, pairKey, useRoutes, type LatLng, type RouteLeg } from "./useRoutes";
import MarkerSVG from '@/assets/marker.svg';

const pinIcon = (color: string) =>
    L.divIcon({
        className: "",
        html: `<div style="width:32px;height:40px;background-color:${color};mask:url(${MarkerSVG.src}) center / contain no-repeat;-webkit-mask:url(${MarkerSVG.src}) center / contain no-repeat"></div>`,
        iconSize: [32, 40],
        iconAnchor: [16, 39],
        popupAnchor: [0, -36],
    });

const startIcon = pinIcon("var(--color-dark)");
const stepIcon = pinIcon("var(--color-secondary)");

type Draft = { position: LatLng; name: string; country: string };

type SearchResult = {
    id: string;
    name: string;
    detail: string;
    country: string;
    position: LatLng;
};

type PhotonFeature = {
    geometry: { coordinates: [number, number] };
    properties: { osm_type?: string; osm_id?: number; name?: string; city?: string; state?: string; country?: string };
};

const toSearchResult = (feature: PhotonFeature, index: number): SearchResult => {
    const { osm_type, osm_id, name, city, state, country } = feature.properties;
    const [lon, lat] = feature.geometry.coordinates;
    return {
        id: `${osm_type ?? ""}${osm_id ?? index}`,
        name: name ?? city ?? state ?? country ?? "Lieu sans nom",
        detail: [city !== name ? city : null, state, country].filter(Boolean).join(", "),
        country: country ?? "",
        position: [lat, lon],
    };
};

function ClickToAdd({ onClick }: { onClick: (position: LatLng) => void }) {
    useMapEvents({ click: (event) => onClick([event.latlng.lat, event.latlng.lng]) });
    return null;
}

function SearchBar({ onSelect }: { onSelect: (result: SearchResult) => void }) {
    const [query, setQuery] = useState("");
    const [results, setResults] = useState<SearchResult[]>([]);
    const [resultsFor, setResultsFor] = useState("");
    const [open, setOpen] = useState(false);
    const [highlighted, setHighlighted] = useState(0);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const text = query.trim();
        if (text.length < 2) return;

        const controller = new AbortController();
        const timer = setTimeout(async () => {
            setPending(true);
            setError(null);
            try {
                const params = new URLSearchParams({ q: text, limit: "6", lang: "fr" });
                const response = await fetch(`https://photon.komoot.io/api/?${params}`, { signal: controller.signal });
                if (!response.ok) throw new Error();
                const data: { features: PhotonFeature[] } = await response.json();
                setResults(data.features.map(toSearchResult));
                setResultsFor(text);
                setHighlighted(0);
            } catch {
                if (controller.signal.aborted) return;
                setError("La recherche a échoué, réessayez.");
                setResults([]);
            } finally {
                if (!controller.signal.aborted) setPending(false);
            }
        }, 300);

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [query]);

    const select = (result: SearchResult) => {
        onSelect(result);
        setQuery(result.name);
        setOpen(false);
    };

    const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === "Escape") {
            setOpen(false);
            return;
        }
        if (!open || results.length === 0) return;
        if (event.key === "ArrowDown") {
            event.preventDefault();
            setHighlighted((index) => (index + 1) % results.length);
        } else if (event.key === "ArrowUp") {
            event.preventDefault();
            setHighlighted((index) => (index - 1 + results.length) % results.length);
        } else if (event.key === "Enter") {
            event.preventDefault();
            select(results[highlighted]);
        }
    };

    const searching = pending && query.trim().length >= 2;
    const showList = open && query.trim().length >= 2 && !searching && (results.length > 0 || (!error && resultsFor === query.trim()));

    return (
        <div className="relative">
            <input
                value={query}
                onChange={(event) => {
                    setQuery(event.target.value);
                    setOpen(true);
                }}
                onFocus={() => setOpen(true)}
                onBlur={() => setOpen(false)}
                onKeyDown={onKeyDown}
                placeholder="Rechercher un lieu…"
                className="w-full bg-white rounded-xl px-4 py-2 border border-dark/20 outline-none focus:border-secondary"
            />
            {searching && <span className="absolute right-4 top-2 text-dark">…</span>}
            {error && <p className="text-red-600 text-sm mt-1">{error}</p>}
            {showList && (
                <ul className="absolute z-1000 mt-2 w-full bg-white rounded-xl shadow-lg overflow-hidden">
                    {results.length === 0 ? (
                        <li className="px-4 py-2 text-dark">Aucun résultat.</li>
                    ) : (
                        results.map((result, index) => (
                            <li key={result.id}>
                                <button
                                    type="button"
                                    onMouseDown={(event) => event.preventDefault()}
                                    onMouseEnter={() => setHighlighted(index)}
                                    onClick={() => select(result)}
                                    className={`${index === highlighted ? "bg-secondary text-white" : ""} w-full text-left px-4 py-2 cursor-pointer`}
                                >
                                    <span className="font-bold">{result.name}</span>
                                    {result.detail && <span className="block text-sm opacity-75 truncate">{result.detail}</span>}
                                </button>
                            </li>
                        ))
                    )}
                </ul>
            )}
        </div>
    );
}

function PointPopup({ travelId, point, onRemoved }: { travelId: number; point: TravelPoint; onRemoved: (id: number) => void }) {
    const [confirming, setConfirming] = useState(false);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const remove = async () => {
        setPending(true);
        setError(null);
        try {
            await del(`travel/${travelId}/points/${point.id}`);
            onRemoved(point.id);
        } catch (e) {
            setError(e instanceof Error ? e.message : "Une erreur est survenue");
            setPending(false);
        }
    };

    return (
        <div onClick={(event) => event.stopPropagation()} className="flex flex-col gap-2 min-w-40">
            <div>
                <span className="font-bold">{point.name}</span>
                {point.country && <span className="block text-dark">{point.country}</span>}
            </div>
            {confirming ? (
                <div className="flex gap-2">
                    <button
                        type="button"
                        onClick={() => setConfirming(false)}
                        disabled={pending}
                        className="flex-1 border border-dark/30 rounded-lg px-2 py-1 cursor-pointer"
                    >
                        Annuler
                    </button>
                    <button
                        type="button"
                        onClick={remove}
                        disabled={pending}
                        className="flex-1 bg-red-600 text-white rounded-lg px-2 py-1 font-bold cursor-pointer disabled:opacity-50"
                    >
                        {pending ? "…" : "Confirmer"}
                    </button>
                </div>
            ) : (
                <button
                    type="button"
                    onClick={() => setConfirming(true)}
                    className="text-red-600 border border-red-600 rounded-lg px-2 py-1 font-bold cursor-pointer hover:bg-red-600 hover:text-white transition-colors"
                >
                    Supprimer
                </button>
            )}
            {error && <p className="text-red-600 text-sm">{error}</p>}
        </div>
    );
}

function NewPointForm({ travelId, draft, onAdded, onCancel }: { travelId: number; draft: Draft; onAdded: (point: TravelPoint) => void; onCancel: () => void }) {
    const [name, setName] = useState(draft.name);
    const [error, setError] = useState<string | null>(null);
    const [pending, setPending] = useState(false);

    const submit = async (event: FormEvent) => {
        event.preventDefault();
        setPending(true);
        setError(null);
        try {
            const point = await post(`travel/${travelId}/points`, {
                name,
                country: draft.country,
                latitude: draft.position[0],
                longitude: draft.position[1],
            });
            onAdded(point);
        } catch (e) {
            setError(e instanceof Error ? e.message : "Une erreur est survenue");
        } finally {
            setPending(false);
        }
    };

    return (
        <form onSubmit={submit} className="absolute top-3 right-3 left-14 md:left-auto z-1000 md:w-64 bg-white rounded-2xl shadow-lg p-4 flex flex-col gap-2">
            <span className="font-bold">Nouveau point</span>
            {draft.country && <span className="text-sm text-dark">{draft.country}</span>}
            <input
                autoFocus
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Nom du lieu"
                className="border border-dark/30 rounded-lg px-2 py-1"
            />
            <div className="flex gap-2">
                <button
                    type="button"
                    onClick={onCancel}
                    className="flex-1 border border-dark/30 rounded-lg px-2 py-1 cursor-pointer"
                >
                    Annuler
                </button>
                <button
                    type="submit"
                    disabled={pending || !name.trim()}
                    className="flex-1 bg-secondary text-white rounded-lg px-2 py-1 font-bold cursor-pointer disabled:opacity-50"
                >
                    {pending ? "Ajout…" : "Ajouter"}
                </button>
            </div>
            {error && <p className="text-red-600 text-sm">{error}</p>}
        </form>
    );
}

type TravelMapProps = {
    travelId: number;
    travelRange: TravelRange;
    points: TravelPoint[];
    activities: TravelActivity[];
    transports: TravelTransport[];
    onAdded: (point: TravelPoint) => void;
    onRemoved: (id: number) => void;
    onUpdated: (point: Pick<TravelPoint, "id" | "arrivalDate" | "departureDate">) => void;
    onActivityAdded: (activity: TravelActivity) => void;
    onActivityRemoved: (id: number) => void;
    onTransportChanged: (transport: TravelTransport) => void;
};

const MODES: { mode: TransportMode; label: string; inline: string; missing: string; line: L.PathOptions }[] = [
    { mode: "car", label: "Voiture", inline: "en voiture", missing: "Pas d'itinéraire routier trouvé", line: { color: "#3713E3", weight: 4, opacity: 0.85 } },
    { mode: "train", label: "Train", inline: "en train", missing: "Pas d'itinéraire ferroviaire trouvé", line: { color: "#E3133B", weight: 4, opacity: 0.85, dashArray: "1 7", lineCap: "round" } },
];

const modeInfo = (mode: TransportMode) => MODES.find((item) => item.mode === mode) ?? MODES[0];

function LegSummary({ leg }: { leg: RouteLeg }) {
    const info = modeInfo(leg.mode);
    if (leg.status === "loading") return <span className="opacity-75">Calcul de l&apos;itinéraire…</span>;
    if (leg.status === "failed" || leg.duration === null || leg.distance === null) {
        return <span className="opacity-75">{info.missing}</span>;
    }
    return (
        <span>
            <span className="font-bold">{formatDuration(leg.duration)}</span> {info.inline} · {formatDistance(leg.distance)}
        </span>
    );
}

function ModeSwitch({ travelId, leg, onChanged }: { travelId: number; leg: RouteLeg; onChanged: (transport: TravelTransport) => void }) {
    const [pending, setPending] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const choose = async (mode: TransportMode) => {
        if (mode === leg.mode || pending) return;
        setPending(true);
        setError(null);
        try {
            const transport = await post(`travel/${travelId}/transports`, { fromId: leg.fromId, toId: leg.toId, mode });
            onChanged(transport);
        } catch (e) {
            setError(e instanceof Error ? e.message : "Une erreur est survenue");
        } finally {
            setPending(false);
        }
    };

    return (
        <div className="flex flex-wrap items-center gap-2">
            <div role="group" aria-label="Mode de transport" className="flex bg-white/60 rounded-lg p-0.5">
                {MODES.map(({ mode, label }) => (
                    <button
                        key={mode}
                        type="button"
                        onClick={() => choose(mode)}
                        disabled={pending}
                        aria-pressed={leg.mode === mode}
                        className={`${leg.mode === mode ? "bg-secondary text-white" : "hover:bg-secondary/20"} rounded-md px-2 py-0.5 font-bold cursor-pointer transition-colors disabled:cursor-wait`}
                    >
                        {label}
                    </button>
                ))}
            </div>
            {error && <span className="text-red-600">{error}</span>}
        </div>
    );
}

export default function TravelMap({ travelId, travelRange, points, activities, transports, onAdded, onRemoved, onUpdated, onActivityAdded, onActivityRemoved, onTransportChanged }: TravelMapProps) {
    const [map, setMap] = useState<L.Map | null>(null);
    const [draft, setDraft] = useState<Draft | null>(null);

    const located = points
        .filter((point) => point.latitude !== null && point.longitude !== null)
        .map((point) => ({ ...point, coords: [point.latitude, point.longitude] as LatLng }));

    const modes = Object.fromEntries(
        transports.map((transport) => [pairKey(transport.fromId, transport.toId), transport.mode === "train" ? "train" : "car"] as const),
    );
    const legs = useRoutes(located, modes);
    const routed = legs.filter((leg) => leg.duration !== null && leg.distance !== null);
    const totalDuration = routed.reduce((sum, leg) => sum + (leg.duration ?? 0), 0);
    const totalDistance = routed.reduce((sum, leg) => sum + (leg.distance ?? 0), 0);

    const view = located.length > 0
        ? { bounds: L.latLngBounds(located.map((point) => point.coords)), boundsOptions: { padding: [40, 40] as L.PointTuple, maxZoom: 10 } }
        : { center: [46.6, 2.4] as LatLng, zoom: 5 };

    const selectResult = (result: SearchResult) => {
        setDraft({ position: result.position, name: result.name, country: result.country });
        map?.flyTo(result.position, Math.max(map.getZoom(), 12), { duration: 0.8 });
    };

    return (
        <div className="space-y-2">
            <SearchBar onSelect={selectResult} />
            <p className="text-sm text-dark">Recherchez un lieu ou cliquez sur la carte pour ajouter un point.</p>
            <div className="relative">
                <MapContainer ref={setMap} {...view} scrollWheelZoom className="h-80 md:h-125 w-full rounded-2xl z-0">
                    <TileLayer
                        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    />
                    <ClickToAdd onClick={(position) => setDraft({ position, name: "", country: "" })} />
                    {located.map((point, index) => (
                        <Marker key={point.id} position={point.coords} icon={index === 0 ? startIcon : stepIcon}>
                            <Popup>
                                <PointPopup travelId={travelId} point={point} onRemoved={onRemoved} />
                            </Popup>
                        </Marker>
                    ))}
                    {legs.map((leg) => (
                        <Polyline
                            key={leg.key}
                            positions={leg.positions}
                            pathOptions={leg.status === "ok"
                                ? modeInfo(leg.mode).line
                                : { color: modeInfo(leg.mode).line.color, weight: 2, opacity: 0.5, dashArray: "6 8" }}
                        >
                            <Tooltip sticky>
                                <LegSummary leg={leg} />
                            </Tooltip>
                        </Polyline>
                    ))}
                    {draft && <Marker position={draft.position} icon={stepIcon} opacity={0.6} />}
                </MapContainer>
                {draft && (
                    <NewPointForm
                        key={draft.position.join(",")}
                        travelId={travelId}
                        draft={draft}
                        onCancel={() => setDraft(null)}
                        onAdded={(point) => {
                            setDraft(null);
                            onAdded(point);
                        }}
                    />
                )}
            </div>
            {routed.length > 0 && (
                <p className="text-sm text-dark">
                    Trajet total : <span className="font-bold">{formatDuration(totalDuration)}</span> · {formatDistance(totalDistance)}
                    {routed.length < legs.length && " (hors étapes sans itinéraire trouvé)"}
                </p>
            )}
            {points.length > 0 && (
                <div className="space-y-3 pt-4">
                    {points.map((point, index) => {
                        const leg = legs.find((current) => current.toId === point.id);
                        return (
                            <Fragment key={point.id}>
                                {leg && (
                                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pl-4 md:pl-6 text-sm text-dark">
                                        <span aria-hidden="true" className="h-6 border-l-2 border-dashed border-secondary/60" />
                                        <ModeSwitch travelId={travelId} leg={leg} onChanged={onTransportChanged} />
                                        <LegSummary leg={leg} />
                                    </div>
                                )}
                                <TravelStepCard
                                    travelId={travelId}
                                    travelRange={travelRange}
                                    point={point}
                                    activities={activities.filter((activity) => activity.stepId === point.id)}
                                    suggestedArrival={points[index - 1]?.departureDate ?? travelRange.start}
                                    isStart={point.id === located[0]?.id}
                                    onUpdated={onUpdated}
                                    onActivityAdded={onActivityAdded}
                                    onActivityRemoved={onActivityRemoved}
                                />
                            </Fragment>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
