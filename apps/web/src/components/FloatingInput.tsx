import type { InputHTMLAttributes } from "react";

type FloatingInputProps = InputHTMLAttributes<HTMLInputElement> & {
    id: string;
    label: string;
};

export default function FloatingInput({ id, label, className = "", ...props }: FloatingInputProps) {
    return (
        <div className={`relative ${className}`}>
            <input
                id={id}
                placeholder=" "
                className="peer h-12 w-full rounded-2xl border-2 border-secondary bg-transparent px-4 text-foreground outline-none transition-colors focus:border-primary"
                {...props}
            />
            <label
                htmlFor={id}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 bg-background px-2 text-secondary transition-all duration-200 ease-out peer-focus:top-0 peer-focus:text-sm peer-focus:text-primary peer-[:not(:placeholder-shown)]:top-0 peer-[:not(:placeholder-shown)]:text-sm"
            >
                {label}
            </label>
        </div>
    );
}
