import { Controller, Get, Param, ParseIntPipe, Req } from "@nestjs/common";
import type { Request } from "express";
import { requireParticipant } from "../travel/access.js";
import { findMessages } from "./chat.service.js";

@Controller("travel/:travelId/messages")
export class ChatController {
    @Get()
    async list(@Req() req: Request, @Param("travelId", ParseIntPipe) travelId: number) {
        await requireParticipant(req, travelId);
        return findMessages(travelId);
    }
}
