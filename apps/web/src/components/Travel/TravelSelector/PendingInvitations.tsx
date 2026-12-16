"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { displayName } from "@/components/Avatar";
import { get, post } from "@/lib/api";
import { getSocket } from "@/lib/socket";
import { formatDate } from "./TravelElement";

type ReceivedInvitation = {
    id: number;
    travelId: number;
    travelTitle: string;
    startDate: string | null;
    endDate: string | null;
    senderFirstName: string | null;
    senderName: string | null;
    senderEmail: string;
};

function InvitationCard({ invitation, live, onDone }: { invitation: ReceivedInvitation; live: boolean; onDone: (id: number, joinedTravelId?: number) => void }) {
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!live) return;
        const frame = requestAnimationFrame(() => ref.current?.parentElement?.scrollTo({ left: 0, behavior: "smooth" }));
        return () => cancelAnimationFrame(frame);
    }, [live]);

    const [pending, setPending] = useState<"accept" | "decline" | null>(null);
    const [error, setError] = useState<string | null>(null);

    const respond = async (action: "accept" | "decline") => {
        setPending(action);
        setError(null);
        try {
            const result = await post(`invitations/${invitation.id}/${action}`, {});
            onDone(invitation.id, action === "accept" ? result.travelId : undefined);
        } catch (e) {
            setError(e instanceof Error ? e.message : "Une erreur est survenue");
            setPending(null);
        }
    };

    const sender = displayName({ id: 0, email: invitation.senderEmail, firstName: invitation.senderFirstName, name: invitation.senderName });

    return (
        <div ref={ref} className="bg-accent text-foreground w-60 md:w-full shrink-0 snap-start rounded-2xl py-4 px-5 flex flex-col gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-secondary">Invitation</span>
            <p className="text-sm">
                <span className="font-bold">{sender}</span> vous invite à rejoindre
            </p>
            <h3 className="text-xl font-black leading-tight wrap-break-word">{invitation.travelTitle}</h3>
            {invitation.startDate && invitation.endDate && (
                <p className="text-sm">{formatDate(invitation.startDate)} - {formatDate(invitation.endDate)}</p>
            )}
            <div className="flex gap-2 pt-1">
                <button
                    type="button"
                    onClick={() => respond("decline")}
                    disabled={pending !== null}
                    className="flex-1 border border-foreground/30 rounded-lg px-3 py-1.5 cursor-pointer hover:bg-foreground/10 transition-colors disabled:opacity-50"
                >
                    {pending === "decline" ? "…" : "Refuser"}
                </button>
                <button
                    type="button"
                    onClick={() => respond("accept")}
                    disabled={pending !== null}
                    className="flex-1 bg-secondary text-white rounded-lg px-3 py-1.5 font-bold cursor-pointer disabled:opacity-50"
                >
                    {pending === "accept" ? "…" : "Rejoindre"}
                </button>
            </div>
            {error && <p className="text-sm text-red-700">{error}</p>}
        </div>
    );
}

export default function PendingInvitations() {
    const router = useRouter();
    const [invitations, setInvitations] = useState<ReceivedInvitation[]>([]);
    const [liveIds, setLiveIds] = useState<number[]>([]);

    useEffect(() => {
        let cancelled = false;
        get("invitations").then((result) => {
            if (!cancelled && Array.isArray(result)) setInvitations(result);
        });

        const socket = getSocket();
        const onNew = (invitation: ReceivedInvitation) => {
            setLiveIds((current) => [...current, invitation.id]);
            setInvitations((current) => (current.some((item) => item.id === invitation.id) ? current : [invitation, ...current]));
        };
        const onRemoved = ({ id }: { id: number }) => setInvitations((current) => current.filter((item) => item.id !== id));

        socket.on("invitation:new", onNew);
        socket.on("invitation:removed", onRemoved);
        return () => {
            cancelled = true;
            socket.off("invitation:new", onNew);
            socket.off("invitation:removed", onRemoved);
        };
    }, []);

    if (invitations.length === 0) return null;

    return (
        <>
            {invitations.map((invitation) => (
                <InvitationCard
                    key={invitation.id}
                    invitation={invitation}
                    live={liveIds.includes(invitation.id)}
                    onDone={(id, joinedTravelId) => {
                        setInvitations((current) => current.filter((item) => item.id !== id));
                        if (joinedTravelId) {
                            router.push(`/travel?id=${joinedTravelId}`, { scroll: false });
                            router.refresh();
                        }
                    }}
                />
            ))}
        </>
    );
}
