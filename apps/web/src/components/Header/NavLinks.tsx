"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export const links = [
    { href: "/travel", label: "Mes voyages" },
    { href: "/inspiration", label: "Inspirations" },
];

export default function NavLinks() {
    const pathname = usePathname();

    return (
        <nav>
            <ul className="flex gap-10">
                {links.map(({ href, label }) => {
                    const active = pathname === href || pathname.startsWith(`${href}/`);

                    return (
                        <li key={href}>
                            <Link
                                href={href}
                                aria-current={active ? "page" : undefined}
                                className={`underline-offset-15 decoration-2 transition-colors hover:text-secondary ${
                                    active ? "text-secondary gap underline decoration-secondary" : ""
                                }`}
                            >
                                {label}
                            </Link>
                        </li>
                    );
                })}
            </ul>
        </nav>
    );
}
