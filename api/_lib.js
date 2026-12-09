// Shared helpers for the booking functions.
// Files starting with "_" are not turned into web addresses by Vercel.
import nodemailer from "nodemailer";

const env = name => (process.env[name] || "").trim();

/* ---------- Supabase (server side, full access via the secret key) ---------- */
export function dbConfigured() {
  return Boolean(env("SUPABASE_URL") && env("SUPABASE_SECRET_KEY"));
}

function keyHeaders(key) {
  const h = { apikey: key };
  if (key.startsWith("eyJ")) h.Authorization = `Bearer ${key}`; // older JWT-style keys
  return h;
}

export async function db(path, { method = "GET", body, prefer } = {}) {
  const r = await fetch(`${env("SUPABASE_URL")}/rest/v1/${path}`, {
    method,
    headers: {
      ...keyHeaders(env("SUPABASE_SECRET_KEY")),
      "Content-Type": "application/json",
      ...(prefer ? { Prefer: prefer } : {})
    },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  if (!r.ok) {
    const e = new Error(`Database ${method} ${path.split("?")[0]} failed: ${r.status} ${await r.text()}`);
    e.ref = `${method.toLowerCase()}-${path.split("?")[0]}-${r.status}`; // safe to show: no keys or data
    throw e;
  }
  return r.status === 204 ? null : r.json();
}

// Who is calling? Returns the signed-in user's email if they are in the admins table.
export async function adminEmail(req) {
  const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const r = await fetch(`${env("SUPABASE_URL")}/auth/v1/user`, {
    headers: { apikey: env("SUPABASE_SECRET_KEY"), Authorization: `Bearer ${token}` }
  });
  if (!r.ok) return null;
  const user = await r.json();
  if (!user.email) return null;
  const rows = await db(`admins?select=email&email=ilike.${encodeURIComponent(user.email)}`);
  return rows.length ? user.email : null;
}

export async function settings() {
  const rows = await db("settings?select=data&id=eq.1");
  return (rows[0] && rows[0].data) || {};
}

/* ---------- Dates (always South African time) ---------- */
export const todaySA = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Johannesburg" }).format(new Date());

export const isIsoDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s || "") && !isNaN(new Date(s + "T00:00:00Z"));

export function prettyDate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-ZA", {
    weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC"
  });
}
export const dateRange = (start, end) =>
  !end || end === start ? prettyDate(start) : `${prettyDate(start)} – ${prettyDate(end)}`;

/* ---------- Email through Gmail ---------- */
export const esc = (s = "") =>
  String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

let transport;
export function mailConfigured() {
  return Boolean(env("GMAIL_USER") && env("GMAIL_APP_PASSWORD"));
}
export async function sendMail({ to, subject, html, text, replyTo }) {
  if (!mailConfigured() || !to) return false;
  transport ||= nodemailer.createTransport({
    service: "gmail",
    auth: { user: env("GMAIL_USER"), pass: env("GMAIL_APP_PASSWORD").replace(/\s+/g, "") }
  });
  await transport.sendMail({
    from: `"${env("SITE_NAME") || "Khosi"}" <${env("GMAIL_USER")}>`,
    to, subject, html, text, replyTo
  });
  return true;
}

// Where her alerts go: NOTIFY_EMAIL if set, otherwise the Gmail account itself.
export const ownerEmail = () => env("NOTIFY_EMAIL") || env("GMAIL_USER");

// A simple, on-brand email layout.
export function emailLayout(title, rows, footer = "") {
  const body = rows.map(([k, v]) =>
    `<tr><td style="padding:8px 16px 8px 0;color:#6f4f48;font-size:12px;letter-spacing:.12em;text-transform:uppercase;vertical-align:top;white-space:nowrap">${esc(k)}</td>
         <td style="padding:8px 0;color:#3f2723;font-size:15px;white-space:pre-wrap">${v}</td></tr>`).join("");
  return `<div style="background:#f8e0dc;padding:32px 16px;font-family:Helvetica,Arial,sans-serif">
    <div style="max-width:560px;margin:0 auto;background:#fcf2ef;border:1px solid #ebc9c2;padding:32px">
      <p style="margin:0 0 6px;color:#7a564d;font-size:11px;letter-spacing:.28em;text-transform:uppercase">Khosi</p>
      <h1 style="margin:0 0 20px;font-family:Georgia,serif;font-weight:normal;color:#3f2723;font-size:26px">${esc(title)}</h1>
      <table style="border-collapse:collapse;width:100%">${body}</table>
      ${footer ? `<p style="margin:24px 0 0;color:#3f2723;font-size:14px;line-height:1.6">${footer}</p>` : ""}
    </div></div>`;
}

/* ---------- WhatsApp alert to her phone (CallMeBot) ---------- */
export async function sendWhatsApp(text) {
  const phone = env("CALLMEBOT_PHONE"), key = env("CALLMEBOT_APIKEY");
  if (!phone || !key) return false;
  const url = `https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(phone)}&text=${encodeURIComponent(text)}&apikey=${encodeURIComponent(key)}`;
  const r = await fetch(url);
  return r.ok;
}

// Run alerts without letting a failed email or message cancel the booking.
export async function quietly(label, fn) {
  try { return await fn(); } catch (e) { console.error(`${label} failed:`, e.message); return false; }
}

export function siteUrl(req) {
  return env("SITE_URL") || `https://${req.headers["x-forwarded-host"] || req.headers.host}`;
}
