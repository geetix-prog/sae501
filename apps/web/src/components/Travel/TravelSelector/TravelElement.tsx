import Link from "next/link";

export type Travel = {
    id: number;
    title: string;
    description: string | null;
    startDate: string | null;
    endDate: string | null;
    role: string;
    joinedAt: string;
};

export type TravelPoint = {
    id: number;
    name: string;
    country: string;
    latitude: number | null;
    longitude: number | null;
    position: number;
    arrivalDate: string | null;
    departureDate: string | null;
};

export type TravelActivity = {
    id: number;
    stepId: number;
    title: string;
    category: string | null;
    description: string | null;
    startAt: string | null;
    endAt: string | null;
    address: string | null;
};

export type TransportMode = "car" | "train";

export type TravelTransport = {
    id: number;
    fromId: number;
    toId: number;
    mode: string;
};

export type TravelRange = { start: string | null; end: string | null };

export const formatDate = (value: string) => new Date(value).toLocaleDateString("fr-FR", { day: "numeric", month: "2-digit"});

export default function TravelElement({ travel, selected = false }: { travel: Travel; selected?: boolean }) {
    return (
        <Link
            href={`/travel?id=${travel.id}`}
            scroll={false}
            aria-current={selected ? "page" : undefined}
            className={`${selected ? "bg-secondary text-white" : "bg-white/50"} cursor-pointer hover:bg-secondary w-60 md:w-full shrink-0 snap-start rounded-2xl py-4 px-5 md:py-5 flex flex-col space-y-2 hover:text-white transition-colors duration-250`}
        >
            <h3 className="text-xl font-black truncate">{travel.title}</h3>
            {travel.startDate && travel.endDate && (
                <p>
                    {formatDate(travel.startDate)} - {formatDate(travel.endDate)}
                </p>
            )}
        </Link>
    );
}
