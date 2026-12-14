"use client"

import { FormEvent, useState } from "react";
import { post } from "@/lib/api"


export default function Home() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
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

  return (
    <form onSubmit={handleSubmit}>
      <input className="border" type="email" name="email" id="email" />
      <input className="border" type="password" name="password" id="password" />
      <button type="submit" disabled={loading}>envoyer</button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
