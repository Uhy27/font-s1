import { randomUUID } from "node:crypto";
import { db } from "../db.js";
import { ensureCollections } from "../repositories/dataStore.js";

const getUsers = () => {
    ensureCollections();
    return db.data.users || [];
};

export async function findUserByEmail(email) {
    return getUsers().find((u) => u.email === email) || null;
}

export async function findUserById(id) {
    return getUsers().find((u) => u.id === id) || null;
}

export async function findUserByFacebookId(facebookId) {
    if (!facebookId) return null;
    return getUsers().find((u) => u.facebookId === String(facebookId)) || null;
}

export async function listUsers() {
    return getUsers().map(toPublicUser);
}

export async function createUser({
    email,
    name,
    phone = "",
    passwordHash = null,
    role = "user",
    facebookId = null,
    authProvider = "local",
    emailVerified = false,
    avatarUrl = "",
}) {
    const user = {
        id: randomUUID(),
        email,
        name,
        phone,
        passwordHash,
        role,
        facebookId: facebookId ? String(facebookId) : null,
        authProvider,
        emailVerified,
        avatarUrl,
        tokenVersion: 1,
        status: "active",
        points: 0,
        tier: "Bronze",
        addresses: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
    };
    db.data = { ...db.data, users: [...getUsers(), user] };
    await db.write();
    return user;
}

export async function updateUser(id, updater) {
    const users = getUsers();
    const idx = users.findIndex((u) => u.id === id);
    if (idx === -1) return null;
    const current = users[idx];
    const patch = typeof updater === "function" ? updater(current) : updater;
    const updated = { ...current, ...patch, id: current.id, updatedAt: new Date().toISOString() };
    users[idx] = updated;
    db.data.users = users;
    await db.write();
    return updated;
}

export function computeTier(points) {
    if (points >= 2000) return "Gold";
    if (points >= 500) return "Silver";
    return "Bronze";
}

/** Bỏ passwordHash trước khi trả về client. */
export function toPublicUser({ passwordHash, tokenVersion, ...rest }) {
    return {
        status: "active",
        phone: "",
        points: 0,
        tier: "Bronze",
        addresses: [],
        authProvider: "local",
        emailVerified: false,
        ...rest,
    };
}
