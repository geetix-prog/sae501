"use client";

import { useSyncExternalStore } from "react";

export type Toast = { id: number; message: string };

const DURATION = 5000;

let toasts: Toast[] = [];
let nextId = 1;
const listeners = new Set<() => void>();

const emit = () => listeners.forEach((listener) => listener());

export function dismissToast(id: number) {
    toasts = toasts.filter((toast) => toast.id !== id);
    emit();
}

export function showToast(message: string) {
    const id = nextId++;
    toasts = [...toasts.slice(-3), { id, message }];
    emit();
    setTimeout(() => dismissToast(id), DURATION);
}

const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
};

const empty: Toast[] = [];

export function useToasts() {
    return useSyncExternalStore(subscribe, () => toasts, () => empty);
}
