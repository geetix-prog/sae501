"use client";

import { useEffect, useState, type FormEvent } from "react";
import { get, post } from "@/lib/api";
import { displayName } from "@/components/Avatar";
import { showToast } from "@/lib/toast";
import { useTravelEvents } from "@/lib/travelRoom";
import PersonalBudget from "./PersonalBudget";
import { BudgetSection, ChoiceGroup, FormActions, ListCard, ListRow, SummaryCard, inputClass, labelClass, moneyFormatter } from "./BudgetUI";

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

const formatEuros = moneyFormatter("EUR");

const KITTY_TYPES: { key: KittyType; label: string; activeClass: string }[] = [
    { key: "income", label: "Versement", activeClass: "bg-green-600 text-white" },
    { key: "expense", label: "Dépense", activeClass: "bg-red-600 text-white" },
];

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

    const value = Number(amount.replace(/\s/g, "").replace(",", "."));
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

    return (
        <form onSubmit={submit} className="bg-white rounded-2xl p-5 space-y-3">
            <span className="block font-bold">Nouveau mouvement dans la cagnotte</span>
            <ChoiceGroup label="Type de mouvement" options={KITTY_TYPES} value={type} onChange={setType} />
            <p className="text-sm text-dark">
                {type === "income" ? "Vous ajoutez de l'argent dans la cagnotte du groupe." : "Vous payez quelque chose avec l'argent de la cagnotte."}
            </p>
            <div className="flex flex-wrap gap-3">
                <label className={`${labelClass} flex-1 min-w-full md:min-w-48`}>
                    Motif
                    <input
                        autoFocus
                        value={reason}
                        maxLength={255}
                        onChange={(event) => setReason(event.target.value)}
                        placeholder={type === "income" ? "Ex : ma part du voyage" : "Ex : courses, essence…"}
                        className={inputClass}
                    />
                </label>
                <label className={`${labelClass} w-full md:w-36`}>
                    Montant
                    <input inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="0,00" className={inputClass} />
                </label>
            </div>
            <FormActions pending={pending} valid={valid} error={error} onCancel={onCancel} />
        </form>
    );
}

const withTransaction = (kitty: Kitty | null, transaction: KittyTransaction) =>
    summarize([transaction, ...(kitty?.transactions ?? []).filter((item) => item.id !== transaction.id)]);

function SharedKitty({ travelId, currentUserId }: { travelId: number; currentUserId: number }) {
    const [kitty, setKitty] = useState<Kitty | null>(null);
    const [failed, setFailed] = useState(false);
    const [adding, setAdding] = useState(false);

    useTravelEvents(travelId, (event) => {
        if (event.type !== "kitty:added") return;
        const transaction = event.data as KittyTransaction;
        setKitty((current) => (current ? withTransaction(current, transaction) : current));
        if (event.by.id !== currentUserId) {
            const who = event.by.firstName || displayName(event.by);
            showToast(transaction.type === "income"
                ? `${who} a versé ${formatEuros(transaction.amount)} dans la cagnotte`
                : `${who} a dépensé ${formatEuros(transaction.amount)} de la cagnotte`);
        }
    });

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

    const content = () => {
        if (failed) return <p className="text-red-600">Impossible de charger la cagnotte.</p>;
        if (!kitty) return <p className="text-dark">Chargement de la cagnotte…</p>;

        return (
            <>
                <SummaryCard
                    label="Solde disponible"
                    amount={formatEuros(kitty.balance)}
                    negative={kitty.balance < 0}
                    progress={kitty.income > 0 ? { value: kitty.expense, max: kitty.income, label: "Part de la cagnotte dépensée" } : null}
                    action={{ label: "Ajouter un mouvement", open: adding, onToggle: () => setAdding((open) => !open) }}
                    footer={kitty.income > 0 || kitty.expense > 0 ? (
                        <p>{formatEuros(kitty.expense)} dépensés sur {formatEuros(kitty.income)} versés par le groupe</p>
                    ) : (
                        <p>Personne n&apos;a encore versé d&apos;argent.</p>
                    )}
                />

                {adding && (
                    <TransactionForm
                        travelId={travelId}
                        onCancel={() => setAdding(false)}
                        onAdded={(transaction) => {
                            setAdding(false);
                            setKitty((current) => withTransaction(current, transaction));
                        }}
                    />
                )}

                <ListCard title="Historique" empty={kitty.transactions.length === 0 ? "Aucun mouvement pour le moment. Commencez par verser votre part." : null}>
                    {kitty.transactions.map((transaction) => {
                        const income = transaction.type === "income";
                        return (
                            <ListRow
                                key={transaction.id}
                                title={transaction.reason}
                                detail={`${income ? "Versement" : "Dépense"} · ${authorOf(transaction)} · ${formatDate(transaction.createdAt)}`}
                                amount={`${income ? "+" : "−"} ${formatEuros(transaction.amount)}`}
                                amountClass={income ? "text-green-700" : "text-red-600"}
                            />
                        );
                    })}
                </ListCard>
            </>
        );
    };

    return (
        <BudgetSection
            title="Cagnotte commune"
            badge="Partagé"
            description="L'argent mis en commun par tous les participants, et ce qu'il a servi à payer."
        >
            {content()}
        </BudgetSection>
    );
}

export default function TravelBudget({ travelId, currentUserId }: { travelId: number; currentUserId: number }) {
    return (
        <div className="space-y-12">
            <PersonalBudget travelId={travelId} />
            <SharedKitty travelId={travelId} currentUserId={currentUserId} />
        </div>
    );
}
