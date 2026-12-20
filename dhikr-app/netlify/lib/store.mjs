// Subscriptions live in Netlify Blobs (store "push"): s/<sha256(endpoint)> → subscription + place + choices.
// Tests replace it with an in-memory store via setStore().
let impl = null;
export const setStore = s => { impl = s; };
export async function store() {
  if (impl) return impl;
  const { getStore } = await import("@netlify/blobs");
  return (impl = getStore({ name: "push", consistency: "strong" }));
}
