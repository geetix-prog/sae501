import {
    ConnectedSocket,
    MessageBody,
    OnGatewayConnection,
    OnGatewayDisconnect,
    SubscribeMessage,
    WebSocketGateway,
    WebSocketServer,
} from "@nestjs/websockets";
import type { Server, Socket } from "socket.io";
import { SESSION_COOKIE, getSessionUser } from "../auth/session.js";
import { findParticipation } from "../travel/access.js";
import { createMessage } from "../chat/chat.service.js";

export type PresenceUser = { id: number; email: string; name: string | null; firstName: string | null };

type SocketData = { user: PresenceUser; travelId: number | null };

const MAX_MESSAGE_LENGTH = 2000;

const readCookie = (header: string | undefined, name: string) => {
    for (const part of (header ?? "").split(";")) {
        const [key, ...rest] = part.trim().split("=");
        if (key === name) return decodeURIComponent(rest.join("="));
    }
    return null;
};

const travelRoom = (travelId: number) => `travel:${travelId}`;
const userRoom = (userId: number) => `user:${userId}`;

@WebSocketGateway({
    cors: {
        origin: process.env.FRONTEND_URL ?? "http://localhost:3000",
        credentials: true,
    },
})
export class RealtimeGateway implements OnGatewayConnection, OnGatewayDisconnect {
    @WebSocketServer()
    server!: Server;

    private readonly presence = new Map<number, Map<string, PresenceUser>>();

    async handleConnection(client: Socket) {
        const user = await getSessionUser(readCookie(client.handshake.headers.cookie, SESSION_COOKIE)).catch(() => null);
        if (!user) {
            client.emit("auth:error", "Non connecté");
            client.disconnect(true);
            return;
        }
        const data: SocketData = {
            user: { id: user.id, email: user.email, name: user.name, firstName: user.firstName },
            travelId: null,
        };
        client.data = data;
        client.join(userRoom(user.id));
    }

    handleDisconnect(client: Socket) {
        this.leaveTravel(client);
    }

    @SubscribeMessage("travel:join")
    async joinTravel(@ConnectedSocket() client: Socket, @MessageBody() body: { travelId?: unknown }) {
        const data = client.data as SocketData | undefined;
        const travelId = Number(body?.travelId);
        if (!data?.user || !Number.isInteger(travelId)) return { ok: false };

        const participation = await findParticipation(data.user.id, travelId);
        if (!participation) return { ok: false, error: "Vous ne participez pas à ce voyage" };

        if (data.travelId !== travelId) {
            this.leaveTravel(client);
            data.travelId = travelId;
            client.join(travelRoom(travelId));
            const viewers = this.presence.get(travelId) ?? new Map<string, PresenceUser>();
            viewers.set(client.id, data.user);
            this.presence.set(travelId, viewers);
        }
        this.broadcastPresence(travelId);
        return { ok: true };
    }

    @SubscribeMessage("travel:leave")
    leave(@ConnectedSocket() client: Socket) {
        this.leaveTravel(client);
        return { ok: true };
    }

    @SubscribeMessage("chat:send")
    async sendMessage(@ConnectedSocket() client: Socket, @MessageBody() body: { content?: unknown }) {
        const data = client.data as SocketData | undefined;
        if (!data?.user || data.travelId === null) return { ok: false, error: "Rejoignez un voyage d'abord" };

        const content = typeof body?.content === "string" ? body.content.trim() : "";
        if (!content) return { ok: false, error: "Message vide" };
        if (content.length > MAX_MESSAGE_LENGTH) return { ok: false, error: `Message trop long (${MAX_MESSAGE_LENGTH} caractères max)` };

        const participation = await findParticipation(data.user.id, data.travelId);
        if (!participation) return { ok: false, error: "Vous ne participez pas à ce voyage" };

        const message = await createMessage(participation.id, data.travelId, content);
        this.server.to(travelRoom(data.travelId)).emit("chat:message", message);
        return { ok: true, message };
    }

    @SubscribeMessage("chat:typing")
    typing(@ConnectedSocket() client: Socket) {
        const data = client.data as SocketData | undefined;
        if (!data?.user || data.travelId === null) return;
        client.to(travelRoom(data.travelId)).emit("chat:typing", { travelId: data.travelId, user: data.user });
    }

    notifyUser(userId: number, event: string, payload: unknown) {
        this.server?.to(userRoom(userId)).emit(event, payload);
    }

    notifyTravel(travelId: number, event: string, payload: unknown) {
        this.server?.to(travelRoom(travelId)).emit(event, payload);
    }

    broadcastChange(travelId: number, type: string, data: unknown, by: PresenceUser) {
        this.notifyTravel(travelId, "travel:event", {
            travelId,
            type,
            data,
            by: { id: by.id, email: by.email, name: by.name, firstName: by.firstName },
        });
    }

    private leaveTravel(client: Socket) {
        const data = client.data as SocketData | undefined;
        if (!data || data.travelId === null) return;
        const travelId = data.travelId;
        data.travelId = null;
        client.leave(travelRoom(travelId));
        const viewers = this.presence.get(travelId);
        viewers?.delete(client.id);
        if (viewers && viewers.size === 0) this.presence.delete(travelId);
        this.broadcastPresence(travelId);
    }

    private broadcastPresence(travelId: number) {
        const unique = new Map<number, PresenceUser>();
        for (const user of this.presence.get(travelId)?.values() ?? []) unique.set(user.id, user);
        this.server.to(travelRoom(travelId)).emit("presence", { travelId, users: [...unique.values()] });
    }
}
