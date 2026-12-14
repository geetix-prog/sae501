import {
    BadRequestException,
    UnauthorizedException,
    Body,
    ConflictException,
    Controller,
    Post,
    HttpCode,
    Get,
    Req,
    Res
} from "@nestjs/common";
import bcrypt from "bcrypt";
import { eq } from "drizzle-orm";
import type { Request, Response } from "express";
import {
    SESSION_COOKIE, cookieOptions, createSession, deleteSession, getSessionUser,
} from "./session.js";

import { db } from "../database/index.js";
import { users } from "../database/schema.js";
import { string } from "drizzle-orm/cockroach-core";

async function checkEmail(email: string) {
    return await db.select({id: users.id}).from(users).where(eq(users.email, email));
}

@Controller("auth")
export class AuthController {
    @Post("register")
    async register(@Body() body: { email?: string; password?: string }) {
        const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
        const password = typeof body?.password === "string" ? body.password : "";

        if (!email || !password) {
            throw new BadRequestException("Email ou mot de passe manquant");
        }

        const existing = await checkEmail(email)

        if (existing) {
            throw new ConflictException("Cet email est déjà utilisé");
        }

        const passwordHash = await bcrypt.hash(password, 12);

        const [user] = await db
            .insert(users)
            .values({ email, password: passwordHash })
            .returning({ id: users.id, email: users.email });

        return user;
    }
    @Post("login")
    @HttpCode(200)
    async login(
        @Body() body: { email?: string; password?: string },
        @Res({ passthrough: true }) res: Response,
    ) {
        const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
        const password = typeof body?.password === "string" ? body.password : "";

        if (!email || !password) {
            throw new BadRequestException("Email ou mot de passe manquant");
        }

        const [user] = await db
            .select()
            .from(users)
            .where(eq(users.email, email));

        const valid = user?.password ? await bcrypt.compare(password, user.password) : false;

        if (!user || !valid) {
            throw new UnauthorizedException("Email ou mot de passe incorrect");
        }

        const { token, expiresAt } = await createSession(user.id);
        res.cookie(SESSION_COOKIE, token, { ...cookieOptions, expires: expiresAt });

        return { id: user.id, email: user.email };
    }
    
    @Get("me")
    async me(@Req() req: Request) {
        const user = await getSessionUser(req.cookies[SESSION_COOKIE]);
        if (!user) throw new UnauthorizedException("Non connecté");
        return user;
    }
    
    @Post("logout")
    @HttpCode(204)
    async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
        await deleteSession(req.cookies[SESSION_COOKIE]);
        res.clearCookie(SESSION_COOKIE, cookieOptions);
    }
}
