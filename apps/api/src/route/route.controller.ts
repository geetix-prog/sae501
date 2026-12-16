import { BadGatewayException, BadRequestException, Controller, Get, Param, Req, UnauthorizedException } from "@nestjs/common";
import type { Request } from "express";
import { SESSION_COOKIE, getSessionUser } from "../auth/session.js";

const TRAIN_ROUTER = "https://signal.eu.org/osm/eu/route/v1/train";
const COORDINATE = "-?\\d{1,3}(\\.\\d+)?,-?\\d{1,2}(\\.\\d+)?";
const COORDINATES = new RegExp(`^${COORDINATE}(;${COORDINATE}){1,24}$`);

@Controller("route")
export class RouteController {
    @Get("train/:coordinates")
    async train(@Req() req: Request, @Param("coordinates") coordinates: string) {
        const user = await getSessionUser(req.cookies[SESSION_COOKIE]);
        if (!user) throw new UnauthorizedException("Non connecté");

        if (!COORDINATES.test(coordinates)) throw new BadRequestException("Coordonnées invalides");

        const response = await fetch(`${TRAIN_ROUTER}/${coordinates}?overview=full&geometries=geojson`, {
            signal: AbortSignal.timeout(15_000),
        }).catch(() => null);

        if (!response) throw new BadGatewayException("Service d'itinéraire ferroviaire injoignable");

        const data = await response.json().catch(() => null);
        if (!data) throw new BadGatewayException("Réponse invalide du service d'itinéraire ferroviaire");

        return data;
    }
}
