import { Module } from '@nestjs/common';
import { AuthController } from './auth/auth.controller.js';
import { RouteController } from './route/route.controller.js';
import { TravelController } from './travel/travel.controller.js';

@Module({
    imports: [],
    controllers: [AuthController, RouteController, TravelController],
    providers: [],
})
export class AppModule {}
