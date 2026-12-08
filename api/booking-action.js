// POST /api/booking-action — Khosi accepts or declines a request from her Khosi area.
// Only works for a signed-in admin; then emails the client the answer.
import {
  db, dbConfigured, adminEmail, settings, dateRange, esc,
  sendMail, ownerEmail, emailLayout, quietly
} from "./_lib.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST." });
  if (!dbConfigured()) return res.status(503).json({ error: "Not connected yet." });

  try {
    if (!(await adminEmail(req))) return res.status(401).json({ error: "Please sign in again." });

    const { id, action, note } = req.body || {};
    if (!/^[0-9a-f-]{36}$/i.test(id || "")) return res.status(400).json({ error: "Unknown booking." });
    if (!["accept", "decline"].includes(action)) return res.status(400).json({ error: "Unknown action." });

    const [b] = await db(`bookings?select=*&id=eq.${id}`);
    if (!b) return res.status(404).json({ error: "That booking no longer exists." });

    const status = action === "accept" ? "booked" : "declined";
    if (action === "accept") {
      const clash = await db(`bookings?select=id&id=neq.${id}&status=in.(booked,unavailable)&start_date=lte.${b.end_date}&end_date=gte.${b.start_date}`);
      if (clash.length) return res.status(409).json({ error: "Another booking already covers this date. Change or remove it first." });
    }
    await db(`bookings?id=eq.${id}`, { method: "PATCH", body: { status } });

    let emailed = false;
    if (b.contact_email) {
      const s = await settings();
      const name = (s.site && s.site.name) || "Khosi";
      const when = dateRange(b.start_date, b.end_date);
      const extra = note ? `<br><br>${esc(note)}` : "";
      emailed = await quietly("Client email", () => sendMail({
        to: b.contact_email, replyTo: ownerEmail(),
        subject: action === "accept" ? `Booking confirmed · ${name} · ${when}` : `About your request · ${name} · ${when}`,
        html: emailLayout(
          action === "accept" ? "Your booking is confirmed" : "Thank you for your request",
          [["Date", esc(when)], ["Type of work", esc(b.type || "—")], ["Location", esc(b.location || "—")]],
          action === "accept"
            ? `Hi ${esc(b.contact_name)}, ${esc(name)} has confirmed this date. A quote and the details will follow.${extra}`
            : `Hi ${esc(b.contact_name)}, unfortunately ${esc(name)} isn't able to take this booking. Please feel free to request another date.${extra}`)
      }));
    }
    return res.status(200).json({ ok: true, status, emailed });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Something went wrong. Please try again." });
  }
}
