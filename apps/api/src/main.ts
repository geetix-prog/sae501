import 'dotenv/config';
import cookieParser from 'cookie-parser';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';

async function bootstrap() {
    const app = await NestFactory.create<NestExpressApplication>(AppModule);
    app.disable('x-powered-by');
    app.use((req: Request, res: Response, next: NextFunction) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Referrer-Policy', 'same-origin');
        next();
    });

    app.enableCors({
        origin: process.env.FRONTEND_URL ?? 'http://localhost:3000',
        credentials: true,
    });

    app.getHttpAdapter().getInstance().get('/', (_req: Request, res: Response) => {
        res.json({ message: 'API sae501' });
    });

    app.use(cookieParser());

    const port = process.env.PORT || 3002;
    const host = process.env.HOST || 'localhost';
    await app.listen(port, host);
    console.log(`Server running on http://${host}:${port}`);
}

bootstrap();
