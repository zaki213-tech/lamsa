// Public half of the VAPID key pair (the app uses the same value). The private half is the
// Netlify environment variable VAPID_PRIVATE_KEY (secret) — never in the repository.
export const VAPID_PUBLIC_KEY = "BHGnss2bjpYc0kyKIdtb3JeRnE0AWJDQC5MMba_Vx0RPo7XHdYkAYJmAtWe9yR15aMA1cGcQ0ZiOsOUIjo26A_Q";
export const vapid = () => ({
  publicKey: process.env.VAPID_PUBLIC_KEY || VAPID_PUBLIC_KEY,
  privateKey: process.env.VAPID_PRIVATE_KEY,
  subject: process.env.VAPID_SUBJECT || "https://lamsatok.netlify.app",
});
// Only real browser push services (the server posts to this URL, so nothing else is accepted).
export const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^web\.push\.apple\.com$/, /\.notify\.windows\.com$/, /^push\.services\.mozilla\.com$/];
