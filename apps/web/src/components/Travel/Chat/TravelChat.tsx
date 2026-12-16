"use client";

import { Fragment, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import Avatar, { displayName } from "@/components/Avatar";
import { get } from "@/lib/api";
import { getSocket } from "@/lib/socket";
import { useTravelRoomState, type PresenceUser } from "@/lib/travelRoom";

type ChatMessage = {
    id: number;
    travelId: number;
    content: string;
    publishedAt: string;
    userId: number;
    firstName: string | null;
    name: string | null;
    email: string;
};

const TYPING_TIMEOUT = 3000;

const authorOf = (message: ChatMessage): PresenceUser => ({
    id: message.userId,
    email: message.email,
    firstName: message.firstName,
    name: message.name,
});

const dayKey = (value: string) => new Date(value).toDateString();

const formatDay = (value: string) => {
    const date = new Date(value);
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);
    if (date.toDateString() === today.toDateString()) return "Aujourd'hui";
    if (date.toDateString() === yesterday.toDateString()) return "Hier";
    return date.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
};

const formatTime = (value: string) =>
    new Date(value).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

const typingLabel = (users: PresenceUser[]) => {
    const names = users.map((user) => user.firstName || displayName(user));
    if (names.length === 1) return `${names[0]} écrit…`;
    if (names.length === 2) return `${names[0]} et ${names[1]} écrivent…`;
    return "Plusieurs personnes écrivent…";
};

export default function TravelChat({ travelId, currentUserId }: { travelId: number; currentUserId: number }) {
    const { connected, viewers } = useTravelRoomState();
    const [messages, setMessages] = useState<ChatMessage[] | null>(null);
    const [failed, setFailed] = useState(false);
    const [draft, setDraft] = useState("");
    const [sending, setSending] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [typing, setTyping] = useState<Record<number, PresenceUser>>({});
    const listRef = useRef<HTMLDivElement>(null);
    const lastTypingSent = useRef(0);

    useEffect(() => {
        let cancelled = false;
        get(`travel/${travelId}/messages`).then((result) => {
            if (cancelled) return;
            if (Array.isArray(result)) setMessages(result);
            else setFailed(true);
        });

        const socket = getSocket();
        const timers = new Map<number, ReturnType<typeof setTimeout>>();

        const stopTyping = (userId: number) => {
            clearTimeout(timers.get(userId));
            timers.delete(userId);
            setTyping((current) => {
                if (!current[userId]) return current;
                const next = { ...current };
                delete next[userId];
                return next;
            });
        };

        const onMessage = (message: ChatMessage) => {
            if (message.travelId !== travelId) return;
            stopTyping(message.userId);
            setMessages((current) => (current && !current.some((item) => item.id === message.id) ? [...current, message] : current));
        };

        const onTyping = (payload: { travelId: number; user: PresenceUser }) => {
            if (payload.travelId !== travelId || payload.user.id === currentUserId) return;
            setTyping((current) => ({ ...current, [payload.user.id]: payload.user }));
            clearTimeout(timers.get(payload.user.id));
            timers.set(payload.user.id, setTimeout(() => stopTyping(payload.user.id), TYPING_TIMEOUT));
        };

        socket.on("chat:message", onMessage);
        socket.on("chat:typing", onTyping);

        return () => {
            cancelled = true;
            socket.off("chat:message", onMessage);
            socket.off("chat:typing", onTyping);
            timers.forEach((timer) => clearTimeout(timer));
        };
    }, [travelId, currentUserId]);

    const typingUsers = Object.values(typing);

    useEffect(() => {
        const list = listRef.current;
        if (list) list.scrollTop = list.scrollHeight;
    }, [messages, typingUsers.length]);

    const send = (event?: FormEvent) => {
        event?.preventDefault();
        const content = draft.trim();
        if (!content || sending) return;
        setSending(true);
        setError(null);
        getSocket()
            .timeout(10_000)
            .emit("chat:send", { content }, (timeoutError: Error | null, response?: { ok: boolean; error?: string; message?: ChatMessage }) => {
                setSending(false);
                if (timeoutError || !response?.ok) {
                    setError(response?.error ?? "Le message n'a pas pu être envoyé.");
                    return;
                }
                setDraft("");
                const message = response.message;
                if (message) setMessages((current) => (current && !current.some((item) => item.id === message.id) ? [...current, message] : current));
            });
    };

    const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
        if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            send();
        }
    };

    const onChange = (value: string) => {
        setDraft(value);
        const now = Date.now();
        if (value.trim() && now - lastTypingSent.current > TYPING_TIMEOUT / 2) {
            lastTypingSent.current = now;
            getSocket().emit("chat:typing");
        }
    };

    const online = viewers.filter((viewer) => viewer.id !== currentUserId);

    return (
        <div className="bg-white rounded-2xl flex flex-col h-[70vh] md:h-150 overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-4 md:px-5 py-3 border-b border-dark/10">
                <div className="min-w-0">
                    <h4 className="text-lg font-medium">Discussion du voyage</h4>
                    <p className="text-sm text-dark flex items-center gap-1.5">
                        <span aria-hidden="true" className={`${connected ? "bg-green-500" : "bg-dark/40"} size-2 rounded-full`} />
                        {!connected
                            ? "Connexion…"
                            : online.length === 0
                                ? "Personne d'autre en ligne"
                                : `${online.map((user) => user.firstName || displayName(user)).join(", ")} en ligne`}
                    </p>
                </div>
                <div className="flex -space-x-2 shrink-0">
                    {online.slice(0, 4).map((user) => (
                        <span key={user.id} className="rounded-full ring-2 ring-white">
                            <Avatar user={user} size="sm" />
                        </span>
                    ))}
                </div>
            </div>

            <div ref={listRef} className="flex-1 overflow-y-auto px-3 md:px-5 py-4 space-y-1" aria-live="polite">
                {failed ? (
                    <p className="text-red-600 text-center">Impossible de charger les messages.</p>
                ) : !messages ? (
                    <p className="text-dark text-center">Chargement des messages…</p>
                ) : messages.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center text-dark gap-1">
                        <span className="text-lg font-medium">Aucun message pour le moment</span>
                        <span className="text-sm">Lancez la discussion avec les autres participants.</span>
                    </div>
                ) : (
                    messages.map((message, index) => {
                        const previous = messages[index - 1];
                        const next = messages[index + 1];
                        const mine = message.userId === currentUserId;
                        const newDay = !previous || dayKey(previous.publishedAt) !== dayKey(message.publishedAt);
                        const firstOfGroup = newDay || previous.userId !== message.userId;
                        const lastOfGroup = !next || next.userId !== message.userId || dayKey(next.publishedAt) !== dayKey(message.publishedAt);

                        return (
                            <Fragment key={message.id}>
                                {newDay && (
                                    <div className="flex justify-center py-3">
                                        <span className="text-xs font-bold uppercase tracking-wider text-dark bg-background rounded-full px-3 py-1 first-letter:uppercase">
                                            {formatDay(message.publishedAt)}
                                        </span>
                                    </div>
                                )}
                                <div className={`${mine ? "justify-end" : "justify-start"} ${firstOfGroup ? "pt-2" : ""} flex items-end gap-2`}>
                                    {!mine && (
                                        <span className="w-7 shrink-0">
                                            {lastOfGroup && <Avatar user={authorOf(message)} size="sm" />}
                                        </span>
                                    )}
                                    <div className={`${mine ? "items-end" : "items-start"} flex flex-col max-w-[80%] md:max-w-[65%]`}>
                                        {firstOfGroup && !mine && (
                                            <span className="text-xs text-dark px-3 pb-0.5">{displayName(authorOf(message))}</span>
                                        )}
                                        <div
                                            className={`${mine ? "bg-secondary text-white rounded-br-md" : "bg-background text-foreground rounded-bl-md"} rounded-2xl px-3.5 py-2 whitespace-pre-wrap wrap-break-word`}
                                        >
                                            {message.content}
                                            <span className={`${mine ? "text-white/70" : "text-dark"} ml-2 text-[11px] align-bottom`}>
                                                {formatTime(message.publishedAt)}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </Fragment>
                        );
                    })
                )}
                {typingUsers.length > 0 && (
                    <p className="text-sm text-dark italic px-9 pt-2">{typingLabel(typingUsers)}</p>
                )}
            </div>

            <form onSubmit={send} className="border-t border-dark/10 p-3 flex items-end gap-2">
                <textarea
                    value={draft}
                    onChange={(event) => onChange(event.target.value)}
                    onKeyDown={onKeyDown}
                    rows={1}
                    maxLength={2000}
                    placeholder="Écrire un message…"
                    aria-label="Message"
                    className="flex-1 min-w-0 resize-none max-h-32 field-sizing-content bg-background rounded-2xl px-4 py-2.5 outline-none focus:ring-2 focus:ring-secondary/40"
                />
                <button
                    type="submit"
                    disabled={!connected || sending || !draft.trim()}
                    className="bg-secondary text-white rounded-2xl px-4 py-2.5 font-bold cursor-pointer disabled:opacity-50"
                >
                    Envoyer
                </button>
            </form>
            {error && <p className="text-sm text-red-600 px-4 pb-3">{error}</p>}
        </div>
    );
}
