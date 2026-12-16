"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { getSocket } from "./socket";

export type PresenceUser = { id: number; email: string; name: string | null; firstName: string | null };

type RoomState = {
    travel: { id: number; title: string } | null;
    viewers: PresenceUser[];
    connected: boolean;
};

let state: RoomState = { travel: null, viewers: [], connected: false };
const listeners = new Set<() => void>();

const setState = (next: Partial<RoomState>) => {
    state = { ...state, ...next };
    listeners.forEach((listener) => listener());
};

const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
};

const serverState: RoomState = { travel: null, viewers: [], connected: false };

export function useTravelRoomState() {
    return useSyncExternalStore(subscribe, () => state, () => serverState);
}

export function useTravelRoom(travel: { id: number; title: string }) {
    const { id, title } = travel;

    useEffect(() => {
        const socket = getSocket();
        setState({ travel: { id, title }, viewers: [], connected: socket.connected });

        const join = () => {
            setState({ connected: true });
            socket.emit("travel:join", { travelId: id });
        };
        const onDisconnect = () => setState({ connected: false, viewers: [] });
        const onPresence = (payload: { travelId: number; users: PresenceUser[] }) => {
            if (payload.travelId === id) setState({ viewers: payload.users });
        };

        socket.on("connect", join);
        socket.on("disconnect", onDisconnect);
        socket.on("presence", onPresence);
        if (socket.connected) join();

        return () => {
            socket.off("connect", join);
            socket.off("disconnect", onDisconnect);
            socket.off("presence", onPresence);
            socket.emit("travel:leave");
            setState({ travel: null, viewers: [] });
        };
    }, [id, title]);
}

export type TravelEvent = {
    travelId: number;
    type: string;
    data: unknown;
    by: PresenceUser;
};

export function useTravelEvents(travelId: number, handler: (event: TravelEvent) => void) {
    const handlerRef = useRef(handler);

    useEffect(() => {
        handlerRef.current = handler;
    });

    useEffect(() => {
        const socket = getSocket();
        const onEvent = (event: TravelEvent) => {
            if (event.travelId === travelId) handlerRef.current(event);
        };
        socket.on("travel:event", onEvent);
        return () => {
            socket.off("travel:event", onEvent);
        };
    }, [travelId]);
}
