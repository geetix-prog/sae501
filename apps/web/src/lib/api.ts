const apiURL= process.env.NEXT_PUBLIC_API_URL

export async function post(path: string, data: unknown) {
    const response = await fetch(`${apiURL}/${path}`, {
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

export async function get(path: string) {
    const response = await fetch(`${apiURL}/${path}`, {
        method: "GET",
        credentials: "include",
    });

    const result = await response.json().catch(() => null);

    return result;
}

export async function del(path: string) {
    const response = await fetch(`${apiURL}/${path}`, {
        method: "DELETE",
        credentials: "include",
    });

    const result = await response.json().catch(() => null);

    if (!response.ok) {
        throw new Error(result?.message ?? "Une erreur est survenue");
    }

    return result;
}

export async function patch(path: string, data: unknown) {
    const response = await fetch(`${apiURL}/${path}`, {
        method: "PATCH",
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
