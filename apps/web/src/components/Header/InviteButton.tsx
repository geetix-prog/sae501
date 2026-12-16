"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Avatar, { displayName } from "@/components/Avatar";
import { del, get, post } from "@/lib/api";
import { getSocket } from "@/lib/socket";
import { useTravelRoomState } from "@/lib/travelRoom";
import Peoples from "@/assets/peoples.svg";

type Member = { userId: number; email: string; firstName: string | null; name: string | null; role: string };
type Pending = { id: number; email: string; sentAt: string };
type Participants = { members: Member[]; pending: Pending[] };

function InviteDialog({ travel, onClose }: { travel: { id: number; title: string }; onClose: () => void }) {
    const [participants, setParticipants] = useState<Participants | null>(null);
    const [email, setEmail] = useState("");
    const [pending, setPending] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [sent, setSent] = useState<string | null>(null);
    const dialogRef = useRef<HTMLDivElement>(null);

    const load = useCallback(() => {
        get(`travel/${travel.id}/participants`).then((result) => {
            if (result && Array.isArray(result.members)) setParticipants(result);
        });
    }, [travel.id]);

    useEffect(() => {
        load();
        const socket = getSocket();
        const onChanged = (payload: { travelId: number }) => {
            if (payload.travelId === travel.id) load();
        };
        socket.on("participants:changed", onChanged);
        return () => {
            socket.off("participants:changed", onChanged);
        };
    }, [load, travel.id]);

    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if (event.key === "Escape") onClose();
        };
        document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
    }, [onClose]);

    const submit = async (event: FormEvent) => {
        event.preventDefault();
        setPending(true);
        setError(null);
        setSent(null);
        try {
            const invitation = await post(`travel/${travel.id}/invitations`, { email });
            setSent(invitation.email);
            setEmail("");
            load();
        } catch (e) {
            setError(e instanceof Error ? e.message : "Une erreur est survenue");
        } finally {
            setPending(false);
        }
    };

    const cancel = async (id: number) => {
        try {
            await del(`travel/${travel.id}/invitations/${id}`);
            load();
        } catch (e) {
            setError(e instanceof Error ? e.message : "Une erreur est survenue");
        }
    };

    return (
        <div
            className="fixed inset-0 z-1200 bg-foreground/40 flex items-end md:items-center justify-center md:p-4"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) onClose();
            }}
        >
            <div
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby="invite-title"
                className="bg-background w-full md:max-w-lg rounded-t-3xl md:rounded-3xl p-5 md:p-6 space-y-5 max-h-[90vh] overflow-y-auto"
            >
                <div className="flex items-start justify-between gap-4">
                    <div>
                        <h2 id="invite-title" className="text-2xl font-bold text-dark">Inviter au voyage</h2>
                        <p className="text-dark">« {travel.title} »</p>
                    </div>
                    <button type="button" onClick={onClose} aria-label="Fermer" className="text-dark hover:bg-dark/10 rounded-lg size-9 text-2xl leading-none cursor-pointer">
                        ×
                    </button>
                </div>

                <form onSubmit={submit} className="space-y-2">
                    <label htmlFor="invite-email" className="block text-sm text-dark">
                        Adresse email de la personne à inviter
                    </label>
                    <div className="flex gap-2">
                        <input
                            id="invite-email"
                            autoFocus
                            type="email"
                            required
                            value={email}
                            onChange={(event) => setEmail(event.target.value)}
                            placeholder="prenom@exemple.fr"
                            className="flex-1 min-w-0 bg-white rounded-xl px-4 py-2 border border-dark/20 outline-none focus:border-secondary"
                        />
                        <button type="submit" disabled={pending || !email.trim()} className="bg-secondary text-white rounded-xl px-4 py-2 font-bold cursor-pointer disabled:opacity-50">
                            {pending ? "…" : "Inviter"}
                        </button>
                    </div>
                    <p className="text-sm text-dark">
                        L&apos;invitation apparaîtra dans « Mes voyages » de cette personne, dès qu&apos;elle se connecte avec cette adresse.
                    </p>
                    {sent && <p className="text-sm text-green-700">Invitation envoyée à {sent}.</p>}
                    {error && <p className="text-sm text-red-600">{error}</p>}
                </form>

                <div className="space-y-2">
                    <h3 className="font-bold text-dark">Participants</h3>
                    {!participants ? (
                        <p className="text-dark">Chargement…</p>
                    ) : (
                        <ul className="space-y-2">
                            {participants.members.map((member) => (
                                <li key={member.userId} className="bg-white rounded-xl px-3 py-2 flex items-center gap-3">
                                    <Avatar user={{ id: member.userId, email: member.email, firstName: member.firstName, name: member.name }} />
                                    <div className="min-w-0 flex-1">
                                        <span className="block font-medium truncate">{displayName({ id: member.userId, ...member })}</span>
                                        <span className="block text-sm text-dark truncate">{member.email}</span>
                                    </div>
                                    <span className="text-xs font-bold uppercase tracking-wider text-dark">
                                        {member.role === "owner" ? "Organisateur" : "Membre"}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>

                {participants && participants.pending.length > 0 && (
                    <div className="space-y-2">
                        <h3 className="font-bold text-dark">En attente de réponse</h3>
                        <ul className="space-y-2">
                            {participants.pending.map((invitation) => (
                                <li key={invitation.id} className="bg-white/60 border border-dashed border-dark/30 rounded-xl px-3 py-2 flex items-center gap-3">
                                    <span className="min-w-0 flex-1 truncate">{invitation.email}</span>
                                    <button type="button" onClick={() => cancel(invitation.id)} className="text-sm text-red-600 hover:underline cursor-pointer">
                                        Annuler
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </div>
                )}
            </div>
        </div>
    );
}

export default function InviteButton() {
    const { travel } = useTravelRoomState();
    const [open, setOpen] = useState(false);
    const close = useCallback(() => setOpen(false), []);

    if (!travel) return null;

    return (
        <>
            <button
                type="button"
                onClick={() => setOpen(true)}
                aria-label="Inviter"
                aria-haspopup="dialog"
                className="bg-secondary flex items-center justify-center gap-3 text-background font-semibold text-lg px-3 rounded-2xl cursor-pointer"
            >
                <Image src={Peoples} alt="" className="h-6 w-6" />
                <span className="hidden md:inline">Inviter</span>
            </button>
            {open && <InviteDialog travel={travel} onClose={close} />}
        </>
    );
}
