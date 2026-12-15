"use client"

import { FormEvent, useState } from "react";
import { post } from "@/lib/api"
import FloatingInput from "@/components/FloatingInput"; 

export default function Home() {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [toggle, setToggle] = useState(false);

    const toggleAuth = () => {
        setToggle((toggle) => !toggle);
    }

    const handleSubmitRegister = async (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setLoading(true);
        setError('');

        const formData = new FormData(e.currentTarget);

        try {
            await post('auth/register', {
                email: String(formData.get('email') ?? ''),
                password: String(formData.get('password') ?? ''),
            });
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Une erreur est survenue');
        } finally {
            setLoading(false);
        }
    };

    const handleSubmitLogin = async (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setLoading(true);
        setError('');

        const formData = new FormData(e.currentTarget);

        try {
            await post('auth/login', {
                email: String(formData.get('email') ?? ''),
                password: String(formData.get('password') ?? ''),
            });
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Une erreur est survenue');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div>
            <div onClick={toggleAuth} className={`cursor-pointer absolute left-0 z-10 bg-secondary h-screen w-1/2 flex flex-col items-center justify-center space-y-10 transition-transform duration-1000 ease-in-out ${toggle ? 'translate-x-full' : 'translate-x-0'}`}>
                <h1 className="text-background uppercase font-black text-5xl tracking-normal">feelease</h1>
                <p className="text-background font-medium">Votre planificateur de voyage personnel ou collaboratif.</p>
                <span className="text-accent italic">Cliquez pour vous {toggle ? "connecter" : "inscrire"}</span>
            </div>
            <div className="w-full h-screen flex">
                <form onSubmit={handleSubmitRegister} className="w-1/2 h-screen flex flex-col items-center justify-center space-y-5">
                    <h2 className="text-3xl font-bold text-secondary">Inscription</h2>
                    <FloatingInput className="w-1/2" id="register-email" label="Email" type="email" name="email" autoComplete="email" required />
                    <FloatingInput className="w-1/2" id="register-password" label="Mot de passe" type="password" name="password" autoComplete="new-password" required />
                    <button type="submit" disabled={loading} className="cursor-pointer uppercase font-semibold text-accent bg-secondary px-3 py-2 rounded-2xl">envoyer</button>
                    {error && <p role="alert">{error}</p>}
                </form>
                <form onSubmit={handleSubmitLogin} className="w-1/2 h-screen flex flex-col items-center justify-center space-y-5">
                    <h2 className="text-3xl font-bold text-secondary">Connexion</h2>
                    <FloatingInput className="w-1/2" id="login-email" label="Email" type="email" name="email" autoComplete="email" required />
                    <FloatingInput className="w-1/2" id="login-password" label="Mot de passe" type="password" name="password" autoComplete="current-password" required />
                    <button type="submit" disabled={loading} className="cursor-pointer uppercase font-semibold text-accent bg-secondary px-3 py-2 rounded-2xl">envoyer</button>
                    {error && <p role="alert">{error}</p>}
                </form>
            </div>
        </div>
    );
}
