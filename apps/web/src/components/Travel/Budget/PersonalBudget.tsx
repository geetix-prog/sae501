"use client";

import { useEffect, useState, type FormEvent } from "react";
import { del, get, patch, post } from "@/lib/api";
import { BudgetSection, ChoiceGroup, FormActions, ListCard, ListRow, SummaryCard, inputClass, labelClass, moneyFormatter } from "./BudgetUI";

type BudgetStatus = "planned" | "booked" | "paid";

type BudgetItem = {
    id: number;
    label: string;
    category: string;
    plannedAmount: number | null;
    actualAmount: number | null;
    status: string | null;
};

type Budget = {
    maxAmount: number | null;
    currency: string;
    items: BudgetItem[];
    categories: string[];
};

const STATUSES: { key: BudgetStatus; label: string }[] = [
    { key: "planned", label: "À prévoir" },
    { key: "booked", label: "Réservé" },
    { key: "paid", label: "Payé" },
];

const statusLabel = (status: string | null) => STATUSES.find((item) => item.key === status)?.label ?? "À prévoir";

const amountOf = (item: BudgetItem) => item.actualAmount ?? item.plannedAmount ?? 0;

const parseAmount = (value: string) => Number(value.replace(/\s/g, "").replace(",", "."));

function ExpenseForm({ travelId, categories, onAdded, onCancel }: { travelId: number; categories: string[]; onAdded: (item: BudgetItem) => void; onCancel: () => void }) {
    const [label, setLabel] = useState("");
    const [category, setCategory] = useState(categories[0] ?? "");
    const [amount, setAmount] = useState("");
    const [status, setStatus] = useState<BudgetStatus>("planned");
    const [pending, setPending] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const value = parseAmount(amount);
    const valid = label.trim().length > 0 && Boolean(category) && Number.isFinite(value) && value > 0;

    const submit = async (event: FormEvent) => {
        event.preventDefault();
        setPending(true);
        setError(null);
        try {
            const item = await post(`travel/${travelId}/budget/items`, { label, category, amount: value, status });
            onAdded(item);
        } catch (e) {
            setError(e instanceof Error ? e.message : "Une erreur est survenue");
            setPending(false);
        }
    };

    return (
        <form onSubmit={submit} className="bg-white rounded-2xl p-5 space-y-3">
            <span className="block font-bold">Nouvelle dépense personnelle</span>
            <div className="flex flex-wrap gap-3">
                <label className={`${labelClass} flex-1 min-w-full md:min-w-48`}>
                    Libellé
                    <input autoFocus value={label} maxLength={255} onChange={(event) => setLabel(event.target.value)} placeholder="Ex : trains régionaux" className={inputClass} />
                </label>
                <label className={`${labelClass} w-full md:w-44`}>
                    Catégorie
                    <select value={category} onChange={(event) => setCategory(event.target.value)} className={`${inputClass} bg-white`}>
                        {categories.map((name) => (
                            <option key={name} value={name}>{name}</option>
                        ))}
                    </select>
                </label>
                <label className={`${labelClass} w-full md:w-36`}>
                    Montant
                    <input inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="0,00" className={inputClass} />
                </label>
            </div>
            <ChoiceGroup label="Statut" options={STATUSES} value={status} onChange={setStatus} />
            <FormActions pending={pending} valid={valid} error={error} onCancel={onCancel} />
        </form>
    );
}

function MaxAmountForm({ travelId, maxAmount, onSaved, onCancel }: { travelId: number; maxAmount: number | null; onSaved: (maxAmount: number | null) => void; onCancel: () => void }) {
    const [amount, setAmount] = useState(maxAmount ? String(maxAmount).replace(".", ",") : "");
    const [pending, setPending] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const value = parseAmount(amount);
    const valid = amount.trim() === "" || (Number.isFinite(value) && value > 0);

    const submit = async (event: FormEvent) => {
        event.preventDefault();
        setPending(true);
        setError(null);
        try {
            const budget = await patch(`travel/${travelId}/budget`, { maxAmount: amount.trim() ? value : null });
            onSaved(budget.maxAmount);
        } catch (e) {
            setError(e instanceof Error ? e.message : "Une erreur est survenue");
            setPending(false);
        }
    };

    return (
        <form onSubmit={submit} className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2">
                Budget prévu
                <input
                    autoFocus
                    inputMode="decimal"
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                    placeholder="0"
                    className="bg-white text-foreground rounded-lg px-2 py-1 w-28 outline-none"
                />
            </label>
            <button type="button" onClick={onCancel} className="border border-white/60 rounded-lg px-3 py-1 cursor-pointer hover:bg-white/20 transition-colors">
                Annuler
            </button>
            <button type="submit" disabled={pending || !valid} className="bg-white text-foreground rounded-lg px-3 py-1 font-bold cursor-pointer disabled:opacity-50">
                {pending ? "…" : "Enregistrer"}
            </button>
            {error && <span className="w-full">{error}</span>}
        </form>
    );
}

export default function PersonalBudget({ travelId }: { travelId: number }) {
    const [budget, setBudget] = useState<Budget | null>(null);
    const [failed, setFailed] = useState(false);
    const [adding, setAdding] = useState(false);
    const [editingMax, setEditingMax] = useState(false);

    useEffect(() => {
        let cancelled = false;
        get(`travel/${travelId}/budget`).then((result) => {
            if (cancelled) return;
            if (result && Array.isArray(result.items)) setBudget(result);
            else setFailed(true);
        });
        return () => {
            cancelled = true;
        };
    }, [travelId]);

    const content = () => {
        if (failed) return <p className="text-red-600">Impossible de charger votre budget.</p>;
        if (!budget) return <p className="text-dark">Chargement du budget…</p>;

        const format = moneyFormatter(budget.currency);
        const total = budget.items.reduce((sum, item) => sum + amountOf(item), 0);
        const paid = budget.items.filter((item) => item.status === "paid").reduce((sum, item) => sum + amountOf(item), 0);
        const left = budget.maxAmount !== null ? budget.maxAmount - total : null;

        return (
            <>
                <SummaryCard
                    label="Total de mes dépenses"
                    amount={format(total)}
                    progress={budget.maxAmount !== null ? { value: total, max: budget.maxAmount, label: "Part du budget prévu" } : null}
                    action={{ label: "Ajouter une dépense", open: adding, onToggle: () => setAdding((open) => !open) }}
                    footer={editingMax ? (
                        <MaxAmountForm
                            travelId={travelId}
                            maxAmount={budget.maxAmount}
                            onCancel={() => setEditingMax(false)}
                            onSaved={(maxAmount) => {
                                setEditingMax(false);
                                setBudget((current) => (current ? { ...current, maxAmount } : current));
                            }}
                        />
                    ) : (
                        <div className="space-y-1">
                            <p>
                                {left === null ? (
                                    <span>Aucun budget prévu.</span>
                                ) : left >= 0 ? (
                                    <span>sur {format(budget.maxAmount!)} prévus · <span className="font-bold">reste {format(left)}</span></span>
                                ) : (
                                    <span>sur {format(budget.maxAmount!)} prévus · <span className="font-bold text-red-300">dépassé de {format(-left)}</span></span>
                                )}
                                {" "}
                                <button type="button" onClick={() => setEditingMax(true)} className="underline underline-offset-2 cursor-pointer hover:opacity-75">
                                    {budget.maxAmount === null ? "Définir mon budget" : "Modifier"}
                                </button>
                            </p>
                            {total > 0 && <p className="opacity-75">Déjà payé {format(paid)} · Reste à payer {format(total - paid)}</p>}
                        </div>
                    )}
                />

                {adding && (
                    <ExpenseForm
                        travelId={travelId}
                        categories={budget.categories}
                        onCancel={() => setAdding(false)}
                        onAdded={(item) => {
                            setAdding(false);
                            setBudget((current) => (current ? { ...current, items: [...current.items, item] } : current));
                        }}
                    />
                )}

                <ListCard title="Répartition" empty={budget.items.length === 0 ? "Aucune dépense pour le moment. Ajoutez vos billets, hébergements ou repas pour suivre votre budget." : null}>
                    {budget.items.map((item) => (
                        <ListRow
                            key={item.id}
                            title={item.label}
                            detail={`${item.category} · ${statusLabel(item.status)}`}
                            amount={format(amountOf(item))}
                            removeLabel={`Supprimer la dépense ${item.label}`}
                            onRemove={async () => {
                                await del(`travel/${travelId}/budget/items/${item.id}`);
                                setBudget((current) => (current ? { ...current, items: current.items.filter((entry) => entry.id !== item.id) } : current));
                            }}
                        />
                    ))}
                </ListCard>
            </>
        );
    };

    return (
        <BudgetSection
            title="Mon budget"
            badge="Privé"
            description="Vos dépenses personnelles pour ce voyage. Vous seul pouvez les voir."
        >
            {content()}
        </BudgetSection>
    );
}
