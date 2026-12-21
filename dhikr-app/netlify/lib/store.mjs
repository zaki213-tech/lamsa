// Subscriptions live in Netlify Blobs (store "push"): s/<sha256(endpoint)> → subscription + place + choices.
// Support-form rate limits live in store "contact" (hashed address → recent send times).
// Tests replace a store with an in-memory one via setStore(s, name).
const impl = {};
export const setStore = (s, name = "push") => { impl[name] = s; };
export async function store(name = "push") {
  if (impl[name]) return impl[name];
  const { getStore } = await import("@netlify/blobs");
  return (impl[name] = getStore({ name, consistency: "strong" }));
}
