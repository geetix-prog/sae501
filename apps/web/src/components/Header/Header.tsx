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
        <div className="flex gap-5">
            <button className="bg-secondary flex items-center justify-center gap-3 text-background font-semibold text-lg px-3 rounded-2xl">
                <Image src={Peoples} alt="" className="h-6 w-6" />
                Inviter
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
        <header className={`${hidden ? "hidden" : ""} fixed h-20 border-b border-black/10 flex w-full bg-background justify-between items-center px-10 z-100`}>
            <Link href="/">
                <h1 className="text-secondary font-black text-2xl">FEELEASE</h1>
            </Link>
            <NavLinks />
            <div>
                <Suspense fallback={<span aria-hidden="true" />}>
                    <AccountLink />
                </Suspense>
            </div>
        </header>
    );
}
