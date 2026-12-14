export async function post(path: string, data: unknown) {
    const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/${path}`, {
        method: "POST",
        credentials: "include",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
    });

    const result = await response.json().catch(() => null);

    if (!response.ok) {
        throw new Error(result?.message ?? "Une erreur est survenue");
    }

    return result;
}
