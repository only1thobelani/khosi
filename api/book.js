// POST /api/book — a visitor books (or requests) a date from the website.
import {
  db, dbConfigured, settings, todaySA, isIsoDate, dateRange, esc,
  sendMail, ownerEmail, emailLayout, sendWhatsApp, quietly, siteUrl
} from "./_lib.js";

const clip = (s, n) => String(s || "").trim().slice(0, n);
const emailOk = s => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST." });
  if (!dbConfigured()) return res.status(503).json({ error: "Online booking isn't switched on yet." });

  const b = req.body || {};
  if (b.website) return res.status(200).json({ ok: true, status: "requested" }); // spam trap field

  const f = {
    name: clip(b.name, 120), company: clip(b.company, 120), email: clip(b.email, 200).toLowerCase(),
    phone: clip(b.phone, 40), date: clip(b.date, 10), type: clip(b.type, 80),
    location: clip(b.location, 160), message: clip(b.message, 3000)
  };
  if (!f.name) return res.status(400).json({ error: "Please add your name." });
  if (!emailOk(f.email)) return res.status(400).json({ error: "Please check your email address." });
  if (!isIsoDate(f.date)) return res.status(400).json({ error: "Please choose a date." });
  if (f.date < todaySA()) return res.status(400).json({ error: "That date has already passed." });

  try {
    // Limit repeat requests from one address (3 per day).
    const since = new Date(Date.now() - 864e5).toISOString();
    const recent = await db(`bookings?select=id&source=eq.website&contact_email=eq.${encodeURIComponent(f.email)}&created_at=gte.${since}`);
    if (recent.length >= 3) return res.status(429).json({ error: "You've sent a few requests today. Please email directly for anything else." });

    // What's already on that day?
    const clash = await db(`bookings?select=status&status=in.(booked,unavailable,hold,requested)&start_date=lte.${f.date}&end_date=gte.${f.date}`);
    if (clash.some(c => c.status === "booked" || c.status === "unavailable")) {
      return res.status(409).json({ error: "Sorry, that date was just taken. Please pick another open date." });
    }

    const s = await settings();
    const name = (s.site && s.site.name) || "Khosi";
    const instant = s.booking_mode === "instant" && clash.length === 0; // a held date always needs her OK
    const status = instant ? "booked" : "requested";

    const [row] = await db("bookings", {
      method: "POST", prefer: "return=representation",
      body: {
        start_date: f.date, end_date: f.date, status, source: "website",
        client: f.company || f.name, type: f.type, show_client: false,
        contact_name: f.name, contact_email: f.email, contact_phone: f.phone,
        location: f.location, message: f.message
      }
    });

    const when = dateRange(f.date);
    const admin = `${siteUrl(req)}/khosi/`;
    const details = [
      ["Date", esc(when)], ["Name", esc(f.name)], ["Company", esc(f.company || "—")],
      ["Email", `<a href="mailto:${esc(f.email)}">${esc(f.email)}</a>`],
      ["Phone", esc(f.phone || "—")], ["Type of work", esc(f.type || "—")],
      ["Location", esc(f.location || "—")], ["Details", esc(f.message || "—")]
    ];
    if (clash.length) details.unshift(["Note", "This date already has a hold, so this came in as a second option."]);

    // 1. Alert Khosi by email and WhatsApp
    const alertTitle = instant ? `New booking: ${when}` : `New booking request: ${when}`;
    const emailed = await quietly("Owner email", () => sendMail({
      to: ownerEmail(), replyTo: f.email,
      subject: `${instant ? "New booking" : "Booking request"} · ${f.company || f.name} · ${when}`,
      html: emailLayout(alertTitle, details,
        instant ? `It's now marked Booked on your calendar. <a href="${admin}" style="color:#8c6d4f">Open your Khosi area</a>.`
                : `Accept or decline it in <a href="${admin}" style="color:#8c6d4f">your Khosi area</a>. Reply to this email to answer ${esc(f.name)} directly.`)
    }));
    await quietly("WhatsApp alert", () => sendWhatsApp(
      `${instant ? "📅 New booking" : "📩 Booking request"}\n${when}\n${f.name}${f.company ? " · " + f.company : ""}\n${f.type || ""}${f.location ? " · " + f.location : ""}\n${f.email}${f.phone ? " · " + f.phone : ""}\n${instant ? "" : "Approve: " + admin}`
    ));

    // 2. Let the client know it arrived
    await quietly("Client email", () => sendMail({
      to: f.email, replyTo: ownerEmail(),
      subject: instant ? `Booking confirmed · ${name} · ${when}` : `Request received · ${name} · ${when}`,
      html: emailLayout(instant ? "Your booking is confirmed" : "Your request has been received",
        [["Date", esc(when)], ["Type of work", esc(f.type || "—")], ["Location", esc(f.location || "—")]],
        instant ? `Thank you, ${esc(f.name)}. ${esc(name)} is booked for this date. You'll hear back shortly with a quote and the details.`
                : `Thank you, ${esc(f.name)}. ${esc(name)} will look at your request and confirm by email. Until then the date is marked as pending.`)
    }));

    return res.status(200).json({ ok: true, id: row.id, status, emailed });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Something went wrong saving your booking. Please try again or send an email.", ref: e.ref || "server" });
  }
}
