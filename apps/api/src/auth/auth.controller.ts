import type { Request, Response } from "express";

import bcrypt from "bcrypt"
import { SignJWT, jwtVerify } from "jose";
import { and, eq } from "drizzle-orm";

import { db } from "../database/index.js";
// import { revokedSessions } from "./session.js";