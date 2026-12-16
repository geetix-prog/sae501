type AvatarUser = { id: number; email: string; name: string | null; firstName: string | null };

const COLORS = ["bg-secondary", "bg-tertiary", "bg-primary", "bg-dark", "bg-emerald-600", "bg-rose-600", "bg-sky-600"];

export const displayName = (user: AvatarUser) =>
    [user.firstName, user.name].filter(Boolean).join(" ") || user.email;

const initialsOf = (user: AvatarUser) => {
    if (user.firstName || user.name) {
        return [user.firstName, user.name].filter(Boolean).map((part) => part!.trim()[0]).join("").slice(0, 2).toUpperCase();
    }
    return user.email.slice(0, 2).toUpperCase();
};

const SIZES = {
    sm: "size-7 text-[11px]",
    md: "size-9 text-sm",
    lg: "size-11 text-base",
};

export default function Avatar({ user, size = "md", className = "" }: { user: AvatarUser; size?: keyof typeof SIZES; className?: string }) {
    return (
        <span
            title={displayName(user)}
            className={`${COLORS[user.id % COLORS.length]} ${SIZES[size]} ${className} shrink-0 inline-flex items-center justify-center rounded-full text-white font-bold select-none`}
        >
            {initialsOf(user)}
        </span>
    );
}
