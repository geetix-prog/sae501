"use client";

import { useState, type ReactNode } from "react";

export function moneyFormatter(currency: string) {
    const whole = new Intl.NumberFormat("fr-FR", { style: "currency", currency, maximumFractionDigits: 0 });
    const cents = new Intl.NumberFormat("fr-FR", { style: "currency", currency });
    return (value: number) => (Number.isInteger(Math.round(value * 100) / 100) ? whole : cents).format(value);
}

export const inputClass = "border border-dark/30 rounded-lg px-3 py-2 text-foreground outline-none focus:border-secondary";
export const labelClass = "flex flex-col text-sm text-dark";

export function BudgetSection({ title, badge, description, children }: { title: string; badge: string; description: string; children: ReactNode }) {
    return (
        <section className="space-y-4">
            <header className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-2xl font-bold text-dark">{title}</h3>
                    <span className="text-xs font-bold uppercase tracking-wider bg-white/70 text-dark rounded-full px-2.5 py-1">{badge}</span>
                </div>
                <p className="text-dark">{description}</p>
            </header>
            {children}
        </section>
    );
}

type SummaryCardProps = {
    label: string;
    amount: string;
    negative?: boolean;
    progress: { value: number; max: number; label: string } | null;
    footer: ReactNode;
    action: { label: string; open: boolean; onToggle: () => void };
};

export function SummaryCard({ label, amount, negative = false, progress, footer, action }: SummaryCardProps) {
    const ratio = progress && progress.max > 0 ? Math.min(1, progress.value / progress.max) : 0;
    const over = progress !== null && progress.value > progress.max;

    return (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2 bg-secondary text-white rounded-2xl px-5 py-5 space-y-3">
                <span className="block uppercase text-sm tracking-wider opacity-75">{label}</span>
                <span className={`${negative ? "text-red-300" : ""} block text-4xl md:text-5xl font-medium`}>{amount}</span>
                {progress && (
                    <div
                        role="progressbar"
                        aria-label={progress.label}
                        aria-valuemin={0}
                        aria-valuemax={progress.max}
                        aria-valuenow={progress.value}
                        className="h-2 rounded-full bg-white/20 overflow-hidden"
                    >
                        <div className={`${over ? "bg-red-400" : "bg-accent"} h-full rounded-full`} style={{ width: `${ratio * 100}%` }} />
                    </div>
                )}
                <div className="text-sm opacity-90">{footer}</div>
            </div>
            <button
                type="button"
                onClick={action.onToggle}
                aria-expanded={action.open}
                className="bg-accent text-secondary rounded-2xl px-5 py-5 flex md:flex-col items-center justify-center gap-3 md:gap-2 font-medium text-lg cursor-pointer hover:brightness-95 transition"
            >
                <span aria-hidden="true" className="text-4xl font-light leading-none">{action.open ? "−" : "+"}</span>
                {action.label}
            </button>
        </div>
    );
}

export function ListCard({ title, empty, children }: { title: string; empty: string | null; children: ReactNode }) {
    return (
        <div className="bg-white rounded-2xl p-4 md:p-5 space-y-3">
            <h4 className="text-lg font-medium">{title}</h4>
            {empty ? <p className="text-dark">{empty}</p> : <ul className="space-y-2">{children}</ul>}
        </div>
    );
}

type ListRowProps = {
    title: string;
    detail: string;
    amount: string;
    amountClass?: string;
    removeLabel?: string;
    onRemove?: () => Promise<void>;
};

export function ListRow({ title, detail, amount, amountClass = "", removeLabel, onRemove }: ListRowProps) {
    return (
        <li className="group bg-background rounded-xl px-4 py-3 flex items-center justify-between gap-3">
            <div className="min-w-0">
                <span className="block font-medium text-lg truncate">{title}</span>
                <span className="block text-sm text-dark">{detail}</span>
            </div>
            <div className="shrink-0 flex items-center gap-2">
                <span className={`${amountClass} font-medium text-lg`}>{amount}</span>
                {onRemove && removeLabel && <RemoveButton label={removeLabel} onRemove={onRemove} />}
            </div>
        </li>
    );
}

function RemoveButton({ label, onRemove }: { label: string; onRemove: () => Promise<void> }) {
    const [confirming, setConfirming] = useState(false);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const remove = async () => {
        setPending(true);
        setError(null);
        try {
            await onRemove();
        } catch (e) {
            setError(e instanceof Error ? e.message : "Une erreur est survenue");
            setPending(false);
        }
    };

    if (confirming) {
        return (
            <div className="flex flex-col items-end gap-1">
                <div className="flex gap-2">
                    <button type="button" onClick={() => setConfirming(false)} disabled={pending} className="border border-dark/30 rounded-lg px-3 py-1 text-sm cursor-pointer hover:bg-dark/10 transition-colors">
                        Annuler
                    </button>
                    <button type="button" onClick={remove} disabled={pending} className="bg-red-600 text-white rounded-lg px-3 py-1 text-sm font-bold cursor-pointer disabled:opacity-50">
                        {pending ? "…" : "Supprimer"}
                    </button>
                </div>
                {error && <span className="text-sm text-red-600">{error}</span>}
            </div>
        );
    }

    return (
        <button
            type="button"
            onClick={() => setConfirming(true)}
            aria-label={label}
            className="text-dark hover:text-red-600 hover:bg-red-600/10 rounded-lg h-8 w-8 md:w-0 md:-ml-2 md:group-hover:w-8 md:group-hover:ml-0 md:focus:w-8 md:focus:ml-0 overflow-hidden shrink-0 flex items-center justify-center text-xl leading-none cursor-pointer transition-all"
        >
            ×
        </button>
    );
}

export function ChoiceGroup<T extends string>({ label, options, value, onChange }: { label: string; options: { key: T; label: string; activeClass?: string }[]; value: T; onChange: (value: T) => void }) {
    return (
        <div role="group" aria-label={label} className="flex gap-1 bg-background rounded-xl p-1">
            {options.map((option) => (
                <button
                    key={option.key}
                    type="button"
                    onClick={() => onChange(option.key)}
                    aria-pressed={value === option.key}
                    className={`${value === option.key ? option.activeClass ?? "bg-secondary text-white" : "hover:bg-dark/10"} flex-1 rounded-lg px-3 py-1.5 font-bold cursor-pointer transition-colors`}
                >
                    {option.label}
                </button>
            ))}
        </div>
    );
}

export function FormActions({ pending, valid, error, onCancel }: { pending: boolean; valid: boolean; error: string | null; onCancel: () => void }) {
    return (
        <>
            {error && <p className="text-red-600 text-sm">{error}</p>}
            <div className="flex justify-end gap-2">
                <button type="button" onClick={onCancel} className="border border-dark/30 rounded-lg px-4 py-2 cursor-pointer hover:bg-dark/10 transition-colors">
                    Annuler
                </button>
                <button type="submit" disabled={pending || !valid} className="bg-secondary text-white rounded-lg px-4 py-2 font-bold cursor-pointer disabled:opacity-50">
                    {pending ? "Ajout…" : "Ajouter"}
                </button>
            </div>
        </>
    );
}
