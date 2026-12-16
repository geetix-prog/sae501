"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { links } from "./NavLinks";
import { post } from "@/lib/api";
import { disconnectSocket } from "@/lib/socket";

type DropBoxProps = {
    initials: string;
    email: string;
};

export default function DropBox({ initials, email }: DropBoxProps) {
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);
    const router = useRouter();
    const pathname = usePathname();

    useEffect(() => {
        if (!open) return;

        const onClickOutside = (e: MouseEvent) => {
            if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
        };
        const onEscape = (e: KeyboardEvent) => {
            if (e.key === "Escape") setOpen(false);
        };

        document.addEventListener("mousedown", onClickOutside);
        document.addEventListener("keydown", onEscape);
        return () => {
            document.removeEventListener("mousedown", onClickOutside);
            document.removeEventListener("keydown", onEscape);
        };
    }, [open]);

    const logout = async () => {
        try {
            await post("auth/logout", {});
        } finally {
            disconnectSocket();
            setOpen(false);
            router.push("/login");
            router.refresh();
        }
    };

    return (
        <div ref={ref} className="relative">
            <button
                type="button"
                onClick={() => setOpen((open) => !open)}
                aria-haspopup="menu"
                aria-expanded={open}
                className="h-11 w-11 md:h-auto md:w-auto md:p-3 text-lg rounded-xl bg-accent cursor-pointer"
            >
                {initials}
            </button>

            {open && (
                <div
                    role="menu"
                    className="absolute right-0 top-full mt-2 z-20 w-56 rounded-2xl border border-black/10 bg-background p-2 shadow-lg"
                >
                    <p className="truncate px-3 py-2 text-sm text-dark">{email}</p>
                    {links.map(({ href, label }) => (
                        <Link
                            key={href}
                            href={href}
                            role="menuitem"
                            aria-current={pathname.startsWith(href) ? "page" : undefined}
                            onClick={() => setOpen(false)}
                            className={`${pathname.startsWith(href) ? "text-secondary font-bold" : ""} block rounded-xl px-3 py-2 hover:bg-black/5 md:hidden`}
                        >
                            {label}
                        </Link>
                    ))}
                    <Link
                        href="/account"
                        role="menuitem"
                        onClick={() => setOpen(false)}
                        className="block rounded-xl px-3 py-2 hover:bg-black/5"
                    >
                        Mon compte
                    </Link>
                    <button
                        type="button"
                        role="menuitem"
                        onClick={logout}
                        className="block w-full cursor-pointer rounded-xl px-3 py-2 text-left text-red-600 hover:bg-black/5"
                    >
                        Déconnexion
                    </button>
                </div>
            )}
        </div>
    );
}
