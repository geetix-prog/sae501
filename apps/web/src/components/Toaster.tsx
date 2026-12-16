"use client";

import { dismissToast, useToasts } from "@/lib/toast";

export default function Toaster() {
    const toasts = useToasts();

    return (
        <div aria-live="polite" className="fixed z-1300 bottom-4 left-4 right-4 md:left-auto md:right-6 md:bottom-6 flex flex-col items-stretch md:items-end gap-2 pointer-events-none">
            {toasts.map((toast) => (
                <div
                    key={toast.id}
                    role="status"
                    className="pointer-events-auto bg-foreground text-background rounded-xl pl-4 pr-2 py-2.5 shadow-lg flex items-center gap-3 md:w-96"
                >
                    <span className="flex-1 text-sm">{toast.message}</span>
                    <button
                        type="button"
                        onClick={() => dismissToast(toast.id)}
                        aria-label="Fermer la notification"
                        className="size-7 rounded-lg hover:bg-background/15 text-lg leading-none cursor-pointer"
                    >
                        ×
                    </button>
                </div>
            ))}
        </div>
    );
}
