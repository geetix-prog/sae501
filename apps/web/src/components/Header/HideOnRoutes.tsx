"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";

const HIDDEN_ROUTES = ["/login"];

export default function HideOnRoutes({ children }: { children: ReactNode }) {
    const pathname = usePathname();
    return HIDDEN_ROUTES.includes(pathname) ? null : children;
}
