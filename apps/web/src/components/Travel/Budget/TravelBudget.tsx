"use client";

import { useEffect, useState, type FormEvent } from "react";
import { get, post } from "@/lib/api";

type KittyType = "income" | "expense";

type KittyTransaction = {
    id: number;
    type: KittyType;
    amount: number;
    reason: string;
    createdAt: string;
    authorFirstName: string | null;
    authorName: string | null;
    authorEmail: string | null;
};

type Kitty = {
    balance: number;
    income: number;
    expense: number;
    transactions: KittyTransaction[];
};

const euros = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });

const authorOf = (transaction: KittyTransaction) =>
    [transaction.authorFirstName, transaction.authorName].filter(Boolean).join(" ") ||
    transaction.authorEmail ||
    "Ancien participant";

const formatDate = (value: string) =>
    new Date(value).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });

const summarize = (transactions: KittyTransaction[]): Kitty => {
    const income = transactions.filter((t) => t.type === "income").reduce((sum, t) => sum + t.amount, 0);
    const expense = transactions.filter((t) => t.type === "expense").reduce((sum, t) => sum + t.amount, 0);
    return { balance: income - expense, income, expense, transactions };
};

function TransactionForm({ travelId, onAdded, onCancel }: { travelId: number; onAdded: (transaction: KittyTransaction) => void; onCancel: () => void }) {
    const [type, setType] = useState<KittyType>("income");
    const [amount, setAmount] = useState("");
    const [reason, setReason] = useState("");
    const [pending, setPending] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const value = Number(amount.replace(",", "."));
    const valid = Number.isFinite(value) && value > 0 && reason.trim().length > 0;

    const submit = async (event: FormEvent) => {
        event.preventDefault();
        setPending(true);
        setError(null);
        try {
            const transaction = await post(`travel/${travelId}/kitty`, { type, amount: value, reason });
            onAdded(transaction);
        } catch (e) {
            setError(e instanceof Error ? e.message : "Une erreur est survenue");
            setPending(false);
        }
    };

    const typeButton = (key: KittyType, label: string) => (
        <button
            type="button"
            onClick={() => setType(key)}
            aria-pressed={type === key}
            className={`${type === key ? (key === "income" ? "bg-green-600 text-white" : "bg-red-600 text-white") : "hover:bg-dark/10"} flex-1 rounded-lg px-3 py-1.5 font-bold cursor-pointer transition-colors`}
        >
            {label}
        </button>
    );

    return (
        <form onSubmit={submit} className="bg-white rounded-2xl p-5 space-y-3">
            <div className="flex gap-2 bg-background rounded-xl p-1">
                {typeButton("income", "Rentrée")}
                {typeButton("expense", "Dépense")}
            </div>
            <div className="flex flex-wrap gap-3">
                <label className="flex flex-col text-sm text-dark w-40">
                    Montant (€)
                    <input
                        autoFocus
                        inputMode="decimal"
                        value={amount}
                        onChange={(event) => setAmount(event.target.value)}
                        placeholder="0,00"
                        className="border border-dark/30 rounded-lg px-3 py-2 text-foreground outline-none focus:border-secondary"
                    />
                </label>
                <label className="flex flex-col text-sm text-dark flex-1 min-w-48">
                    Motif
                    <input
                        value={reason}
                        maxLength={255}
                        onChange={(event) => setReason(event.target.value)}
                        placeholder={type === "income" ? "Ex : ma part du voyage" : "Ex : courses, essence…"}
                        className="border border-dark/30 rounded-lg px-3 py-2 text-foreground outline-none focus:border-secondary"
                    />
                </label>
            </div>
            <div className="flex justify-end gap-2">
                <button
                    type="button"
                    onClick={onCancel}
                    className="border border-dark/30 rounded-lg px-4 py-2 cursor-pointer hover:bg-dark/10 transition-colors"
                >
                    Annuler
                </button>
                <button
                    type="submit"
                    disabled={pending || !valid}
                    className="bg-secondary text-white rounded-lg px-4 py-2 font-bold cursor-pointer disabled:opacity-50"
                >
                    {pending ? "Ajout…" : "Ajouter"}
                </button>
            </div>
            {error && <p className="text-red-600 text-sm">{error}</p>}
        </form>
    );
}

export default function TravelBudget({ travelId }: { travelId: number }) {
    const [kitty, setKitty] = useState<Kitty | null>(null);
    const [failed, setFailed] = useState(false);
    const [adding, setAdding] = useState(false);

    useEffect(() => {
        let cancelled = false;
        get(`travel/${travelId}/kitty`).then((result) => {
            if (cancelled) return;
            if (result && Array.isArray(result.transactions)) setKitty(result);
            else setFailed(true);
        });
        return () => {
            cancelled = true;
        };
    }, [travelId]);

    if (failed) return <p className="text-red-600">Impossible de charger la cagnotte.</p>;
    if (!kitty) return <p className="text-dark">Chargement de la cagnotte…</p>;

    return (
        <div className="space-y-4">
            <div className="bg-secondary text-white rounded-2xl px-6 py-5 flex items-center justify-between gap-4">
                <div>
                    <span className="block uppercase text-sm opacity-75">Cagnotte</span>
                    <span className={`${kitty.balance < 0 ? "text-red-300" : ""} block text-4xl font-bold`}>
                        {euros.format(kitty.balance)}
                    </span>
                    <span className="text-sm opacity-90">
                        Rentrées {euros.format(kitty.income)} · Dépenses {euros.format(kitty.expense)}
                    </span>
                </div>
                <button
                    type="button"
                    onClick={() => setAdding((open) => !open)}
                    aria-expanded={adding}
                    className={`${adding ? "bg-white text-foreground" : "bg-white/20"} shrink-0 hover:bg-white hover:text-foreground rounded-xl px-5 py-3 font-bold cursor-pointer transition-colors`}
                >
                    + Ajouter
                </button>
            </div>

            {adding && (
                <TransactionForm
                    travelId={travelId}
                    onCancel={() => setAdding(false)}
                    onAdded={(transaction) => {
                        setAdding(false);
                        setKitty((current) => summarize([transaction, ...(current?.transactions ?? [])]));
                    }}
                />
            )}

            <div className="space-y-2">
                <span className="block uppercase text-dark text-sm">Historique</span>
                {kitty.transactions.length === 0 ? (
                    <p className="text-dark">Aucun mouvement pour le moment.</p>
                ) : (
                    <ul className="space-y-2">
                        {kitty.transactions.map((transaction) => {
                            const income = transaction.type === "income";
                            return (
                                <li key={transaction.id} className="bg-white/50 rounded-xl px-5 py-3 flex items-center justify-between gap-4">
                                    <div className="flex items-center gap-3 min-w-0">
                                        <span className={`${income ? "bg-green-600" : "bg-red-600"} size-8 shrink-0 rounded-full text-white font-bold flex items-center justify-center`}>
                                            {income ? "+" : "−"}
                                        </span>
                                        <div className="min-w-0">
                                            <span className="block font-bold truncate">{transaction.reason}</span>
                                            <span className="block text-sm text-dark">
                                                {authorOf(transaction)} · {formatDate(transaction.createdAt)}
                                            </span>
                                        </div>
                                    </div>
                                    <span className={`${income ? "text-green-700" : "text-red-600"} shrink-0 font-bold`}>
                                        {income ? "+" : "−"} {euros.format(transaction.amount)}
                                    </span>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </div>
        </div>
    );
}
