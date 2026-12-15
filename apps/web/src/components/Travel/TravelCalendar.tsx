"use client";

import { useEffect, useState } from "react";
import { get } from "@/lib/api";
import type { TravelPoint, TravelRange } from "./TravelElement";

type Activity = {
    id: number;
    stepId: number;
    title: string;
    category: string | null;
    startAt: string | null;
    endAt: string | null;
    address: string | null;
};

type Segment = { point: TravelPoint; start: number; end: number; lane: number };

const WEEKDAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

const pad = (value: number) => String(value).padStart(2, "0");

const toKey = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

const fromKey = (key: string) => {
    const [year, month, day] = key.split("-").map(Number);
    return new Date(year, month - 1, day);
};

const formatTime = (value: string) =>
    new Date(value).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

const buildWeeks = (month: Date) => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const offset = (first.getDay() + 6) % 7;
    const cursor = new Date(first.getFullYear(), first.getMonth(), 1 - offset);
    const weeks: Date[][] = [];
    do {
        const week: Date[] = [];
        for (let i = 0; i < 7; i++) {
            week.push(new Date(cursor));
            cursor.setDate(cursor.getDate() + 1);
        }
        weeks.push(week);
    } while (cursor.getMonth() === month.getMonth());
    return weeks;
};

const weekSegments = (week: Date[], points: TravelPoint[]) => {
    const keys = week.map(toKey);
    const segments: Segment[] = [];
    const laneEnds: number[] = [];

    for (const point of points) {
        if (!point.arrivalDate) continue;
        const arrival = point.arrivalDate;
        const departure = point.departureDate ?? point.arrivalDate;
        if (departure < keys[0] || arrival > keys[6]) continue;

        const start = Math.max(0, keys.findIndex((key) => key >= arrival));
        const lastIndex = keys.findLastIndex((key) => key <= departure);
        const end = lastIndex === -1 ? 6 : lastIndex;

        let lane = laneEnds.findIndex((laneEnd) => laneEnd < start);
        if (lane === -1) {
            lane = laneEnds.length;
            laneEnds.push(end);
        } else {
            laneEnds[lane] = end;
        }
        segments.push({ point, start, end, lane });
    }

    return { segments, lanes: laneEnds.length };
};

type TravelCalendarProps = {
    travelId: number;
    travelRange: TravelRange;
    points: TravelPoint[];
};

export default function TravelCalendar({ travelId, travelRange, points }: TravelCalendarProps) {
    const startId = points.find((point) => point.latitude !== null && point.longitude !== null)?.id;
    const initial = travelRange.start ?? points.find((point) => point.arrivalDate)?.arrivalDate ?? null;
    const [month, setMonth] = useState(() => {
        const base = initial ? fromKey(initial) : new Date();
        return new Date(base.getFullYear(), base.getMonth(), 1);
    });
    const [activities, setActivities] = useState<Activity[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let cancelled = false;
        get(`travel/${travelId}/activities`).then((result) => {
            if (cancelled) return;
            setActivities(Array.isArray(result) ? result : []);
            setLoading(false);
        });
        return () => {
            cancelled = true;
        };
    }, [travelId]);

    const colorOf = (stepId: number) => (stepId === startId ? "bg-dark" : "bg-secondary");

    const activitiesByDay = new Map<string, Activity[]>();
    for (const activity of activities) {
        if (!activity.startAt) continue;
        const key = toKey(new Date(activity.startAt));
        activitiesByDay.set(key, [...(activitiesByDay.get(key) ?? []), activity]);
    }

    const today = toKey(new Date());
    const inTrip = (key: string) =>
        Boolean(travelRange.start && travelRange.end && key >= travelRange.start && key <= travelRange.end);

    const undated = points.filter((point) => !point.arrivalDate);
    const weeks = buildWeeks(month);
    const shiftMonth = (delta: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + delta, 1));

    return (
        <div className="space-y-3">
            <div className="flex items-center justify-between">
                <button
                    type="button"
                    onClick={() => shiftMonth(-1)}
                    aria-label="Mois précédent"
                    className="rounded-xl px-4 py-2 font-bold cursor-pointer hover:bg-secondary hover:text-white transition-colors"
                >
                    ←
                </button>
                <h4 className="text-2xl font-bold text-dark capitalize">
                    {month.toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}
                </h4>
                <button
                    type="button"
                    onClick={() => shiftMonth(1)}
                    aria-label="Mois suivant"
                    className="rounded-xl px-4 py-2 font-bold cursor-pointer hover:bg-secondary hover:text-white transition-colors"
                >
                    →
                </button>
            </div>

            <div className="rounded-2xl overflow-hidden bg-white/50">
                <div className="grid grid-cols-7 text-center text-sm text-dark font-bold">
                    {WEEKDAYS.map((day) => (
                        <div key={day} className="py-2">{day}</div>
                    ))}
                </div>

                {weeks.map((week) => {
                    const { segments, lanes } = weekSegments(week, points);
                    return (
                        <div
                            key={toKey(week[0])}
                            className="grid grid-cols-7 gap-y-1"
                            style={{ gridTemplateRows: `auto repeat(${lanes}, auto) 1fr` }}
                        >
                            {week.map((day, index) => {
                                const key = toKey(day);
                                const outside = day.getMonth() !== month.getMonth();
                                return (
                                    <div
                                        key={`bg-${key}`}
                                        style={{ gridColumn: index + 1, gridRow: "1 / -1" }}
                                        className={`${inTrip(key) ? "bg-white" : ""} ${outside ? "opacity-40" : ""} border-t border-l first:border-l-0 border-dark/10 min-h-28`}
                                    />
                                );
                            })}

                            {week.map((day, index) => {
                                const key = toKey(day);
                                const outside = day.getMonth() !== month.getMonth();
                                return (
                                    <div
                                        key={`num-${key}`}
                                        style={{ gridColumn: index + 1, gridRow: 1 }}
                                        className={`${outside ? "opacity-40" : ""} px-2 pt-1 text-sm`}
                                    >
                                        <span className={`${key === today ? "bg-primary text-white" : ""} inline-flex size-6 items-center justify-center rounded-full`}>
                                            {day.getDate()}
                                        </span>
                                    </div>
                                );
                            })}

                            {segments.map(({ point, start, end, lane }) => (
                                <div
                                    key={`seg-${point.id}`}
                                    style={{ gridColumn: `${start + 1} / ${end + 2}`, gridRow: lane + 2 }}
                                    className={`${colorOf(point.id)} text-white text-sm font-bold rounded-lg mx-1 px-2 py-0.5 truncate`}
                                    title={point.name}
                                >
                                    {point.name}
                                </div>
                            ))}

                            {week.map((day, index) => {
                                const key = toKey(day);
                                const dayActivities = activitiesByDay.get(key) ?? [];
                                if (dayActivities.length === 0) return null;
                                return (
                                    <ul
                                        key={`act-${key}`}
                                        style={{ gridColumn: index + 1, gridRow: lanes + 2 }}
                                        className="px-1 pb-1 space-y-1 min-w-0"
                                    >
                                        {dayActivities.map((activity) => (
                                            <li
                                                key={activity.id}
                                                title={[activity.title, activity.address].filter(Boolean).join(" · ")}
                                                className="flex items-center gap-1 text-xs min-w-0"
                                            >
                                                <span className={`${colorOf(activity.stepId)} size-2 shrink-0 rounded-full`} />
                                                {activity.startAt && <span className="text-dark shrink-0">{formatTime(activity.startAt)}</span>}
                                                <span className="truncate">{activity.title}</span>
                                            </li>
                                        ))}
                                    </ul>
                                );
                            })}
                        </div>
                    );
                })}
            </div>

            {loading && <p className="text-sm text-dark">Chargement des activités…</p>}
            {undated.length > 0 && (
                <p className="text-sm text-dark">
                    Sans dates : {undated.map((point) => point.name).join(", ")}. Ajoutez-les depuis l&apos;onglet Carte.
                </p>
            )}
        </div>
    );
}
