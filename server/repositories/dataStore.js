import { db } from "../db.js";

let writeQueue = Promise.resolve();

/**
 * Serializes mutations + disk writes through a Promise mutex so concurrent
 * requests (orders, stock updates, vouchers) cannot overwrite each other.
 */
export function withDbLock(task) {
    const run = writeQueue.then(() => task());
    writeQueue = run.catch(() => {});
    return run;
}

/**
 * Data access layer wrapping Lowdb so business logic stays independent
 * of the underlying storage engine (can be swapped to MySQL later).
 */
export function ensureCollections() {
    const defaults = {
        users: [],
        products: [],
        categories: [],
        orders: [],
        vouchers: [],
        voucherUsages: [],
        reviews: [],
        wishlists: [],
        carts: [],
        rewardsHistory: [],
        rewardCatalog: [],
        blogs: [],
        contacts: [],
        newsletters: [],
        policies: [],
        passwordResets: [],
        oauthStates: [],
        paymentWebhooks: [],
        paymentTransactions: [],
    };
    db.data = { ...defaults, ...(db.data || {}) };
    return db.data;
}

export function getCollection(name) {
    ensureCollections();
    if (!Array.isArray(db.data[name])) {
        db.data[name] = [];
    }
    return db.data[name];
}

export async function setCollection(name, items) {
    return withDbLock(async () => {
        ensureCollections();
        db.data[name] = items;
        await db.write();
        return db.data[name];
    });
}

export async function saveDb() {
    return withDbLock(async () => {
        await db.write();
    });
}
