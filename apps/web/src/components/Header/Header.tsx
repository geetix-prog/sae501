import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { getCurrentUser } from "@/lib/session";
import NavLinks from "@/components/Header/NavLinks";
import DropBox from "@/components/Header/DropBox";
import Peoples from "@/assets/peoples.svg";

interface Props{
    hidden?: boolean,
}

async function AccountLink() {
    const user = await getCurrentUser();

    return user ? (
        <div className="flex gap-2 md:gap-5">
            <button
                type="button"
                aria-label="Inviter"
                className="bg-secondary flex items-center justify-center gap-3 text-background font-semibold text-lg px-3 rounded-2xl cursor-pointer"
            >
                <Image src={Peoples} alt="" className="h-6 w-6" />
                <span className="hidden md:inline">Inviter</span>
            </button>
            <DropBox
                initials={(user.name ?? user.email).slice(0, 2).toUpperCase()}
                email={user.email}
            />
        </div>
    ) : (
        <Link href="/login">Connexion</Link>
    );
}

export default function Header({ hidden = false }: Props) {
    return (
        <header className={`${hidden ? "hidden" : ""} sticky top-0 shrink-0 h-16 md:h-20 border-b border-black/10 flex w-full bg-background justify-between items-center gap-4 px-4 md:px-10 z-1100`}>
            <Link href="/">
                <h1 className="text-secondary font-black text-xl md:text-2xl">FEELEASE</h1>
            </Link>
            <div className="hidden md:block">
                <NavLinks />
            </div>
            <div>
                <Suspense fallback={<span aria-hidden="true" />}>
                    <AccountLink />
                </Suspense>
            </div>
        </header>
    );
}
