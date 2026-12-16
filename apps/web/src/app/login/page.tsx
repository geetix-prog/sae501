"use client"

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { post } from "@/lib/api"
import FloatingInput from "@/components/FloatingInput";

type Mode = "login" | "register";

const credentials = (form: HTMLFormElement) => {
    const formData = new FormData(form);
    return {
        email: String(formData.get('email') ?? ''),
        password: String(formData.get('password') ?? ''),
    };
};

export default function LoginPage() {
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [mode, setMode] = useState<Mode>("login");

    const toggleAuth = () => {
        setMode((current) => (current === "login" ? "register" : "login"));
        setError('');
    };

    const submit = (action: Mode) => async (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setLoading(true);
        setError('');

        const body = credentials(e.currentTarget);

        try {
            if (action === "register") await post('auth/register', body);
            await post('auth/login', body);
            router.push('/travel');
            router.refresh();
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Une erreur est survenue');
            setLoading(false);
        }
    };

    const forms: { key: Mode; title: string; passwordComplete: string; switchLabel: string }[] = [
        { key: "register", title: "Inscription", passwordComplete: "new-password", switchLabel: "Déjà un compte ? Se connecter" },
        { key: "login", title: "Connexion", passwordComplete: "current-password", switchLabel: "Pas encore de compte ? S'inscrire" },
    ];

    return (
        <div className="relative min-h-screen flex flex-col md:block overflow-hidden">
            <div
                onClick={toggleAuth}
                className={`md:cursor-pointer md:absolute md:left-0 md:top-0 z-10 bg-secondary px-6 py-10 md:p-0 md:h-screen md:w-1/2 flex flex-col items-center justify-center text-center space-y-4 md:space-y-10 md:transition-transform md:duration-1000 md:ease-in-out ${mode === "register" ? "md:translate-x-full" : "md:translate-x-0"}`}
            >
                <h1 className="text-background uppercase font-black text-4xl md:text-5xl tracking-normal">feelease</h1>
                <p className="text-background font-medium">Votre planificateur de voyage personnel ou collaboratif.</p>
                <span className="hidden md:inline text-accent italic">Cliquez pour vous {mode === "register" ? "connecter" : "inscrire"}</span>
            </div>
            <div className="w-full flex-1 md:h-screen flex">
                {forms.map((form) => (
                    <form
                        key={form.key}
                        onSubmit={submit(form.key)}
                        className={`${mode === form.key ? "flex" : "hidden"} md:flex w-full md:w-1/2 md:h-screen flex-col items-center justify-start md:justify-center space-y-5 px-6 py-10`}
                    >
                        <h2 className="text-3xl font-bold text-secondary">{form.title}</h2>
                        <FloatingInput className="w-full max-w-sm" id={`${form.key}-email`} label="Email" type="email" name="email" autoComplete="email" required />
                        <FloatingInput className="w-full max-w-sm" id={`${form.key}-password`} label="Mot de passe" type="password" name="password" autoComplete={form.passwordComplete} required />
                        <button type="submit" disabled={loading} className="cursor-pointer uppercase font-semibold text-accent bg-secondary px-3 py-2 rounded-2xl disabled:opacity-50">
                            {loading ? "…" : "envoyer"}
                        </button>
                        {error && mode === form.key && <p role="alert" className="text-red-600 text-center">{error}</p>}
                        <button type="button" onClick={toggleAuth} className="md:hidden text-secondary underline cursor-pointer">
                            {form.switchLabel}
                        </button>
                    </form>
                ))}
            </div>
        </div>
    );
}
