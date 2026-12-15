import { Module } from '@nestjs/common';
import { AuthController } from './auth/auth.controller.js';
import { TravelController } from './travel/travel.controller.js';

@Module({
    imports: [],
    controllers: [AuthController, TravelController],
    providers: [],
})
export class AppModule {}
