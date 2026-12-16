"use client";

import Avatar, { displayName } from "@/components/Avatar";
import { useTravelRoomState } from "@/lib/travelRoom";

const MAX_VISIBLE = 3;

export default function TravelPresence({ currentUserId }: { currentUserId: number }) {
    const { travel, viewers } = useTravelRoomState();
    const others = viewers.filter((viewer) => viewer.id !== currentUserId);

    if (!travel || others.length === 0) return null;

    const visible = others.slice(0, MAX_VISIBLE);
    const hidden = others.length - visible.length;
    const label = `${others.map(displayName).join(", ")} ${others.length > 1 ? "regardent" : "regarde"} ce voyage en ce moment`;

    return (
        <div role="status" aria-label={label} title={label} className="flex items-center">
            <div className="flex -space-x-2">
                {visible.map((viewer) => (
                    <span key={viewer.id} className="relative rounded-full ring-2 ring-background">
                        <Avatar user={viewer} size="md" />
                        <span aria-hidden="true" className="absolute bottom-0 right-0 size-2.5 rounded-full bg-green-500 ring-2 ring-background" />
                    </span>
                ))}
                {hidden > 0 && (
                    <span className="size-9 rounded-full ring-2 ring-background bg-white text-dark text-sm font-bold inline-flex items-center justify-center">
                        +{hidden}
                    </span>
                )}
            </div>
        </div>
    );
}
