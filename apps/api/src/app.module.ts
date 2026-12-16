import { Module } from '@nestjs/common';
import { AuthController } from './auth/auth.controller.js';
import { ChatController } from './chat/chat.controller.js';
import { InvitationController } from './invitation/invitation.controller.js';
import { RealtimeGateway } from './realtime/realtime.gateway.js';
import { RouteController } from './route/route.controller.js';
import { TravelController } from './travel/travel.controller.js';

@Module({
    imports: [],
    controllers: [AuthController, ChatController, InvitationController, RouteController, TravelController],
    providers: [RealtimeGateway],
})
export class AppModule {}
