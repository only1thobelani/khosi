// GET /api/content — everything the public site shows, fetched from Supabase by Vercel's server.
// Visitors' phones then only talk to khosi-nine.vercel.app, so a network that blocks supabase.co
// can't break the site. Only public data is read: the calendar comes from the public_calendar view,
// which never includes clients' contact details.
//
// GET /api/content?only=calendar — just the calendar, never cached (used right after someone books).
import { db, dbConfigured, todaySA } from "./_lib.js";

export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ error: "Use GET." });
  if (!dbConfigured()) return res.status(503).json({ error: "Not connected yet." });

  const from = todaySA().slice(0, 8) + "01"; // first of this month, South African time
  const calendarPath = `public_calendar?select=id,start_date,end_date,status,client,type,show_client&end_date=gte.${from}&order=start_date.asc`;

  try {
    if (req.query.only === "calendar") {
      res.setHeader("Cache-Control", "no-store");
      return res.status(200).json({ calendar: await db(calendarPath) });
    }

    const [settings, gallery, calendar, travel] = await Promise.all([
      db("settings?select=data&id=eq.1"),
      db("gallery?select=src,caption,shape,category&order=sort.asc,created_at.asc"),
      db(calendarPath),
      db(`travel?select=city,region,start_date,end_date,note&end_date=gte.${from}&order=start_date.asc`)
    ]);

    // Vercel's edge keeps this for 30 seconds, then refreshes it in the background.
    // If Supabase has a hiccup, visitors keep getting the last good copy for up to 10 minutes.
    res.setHeader("Cache-Control", "public, s-maxage=30, stale-while-revalidate=600");
    return res.status(200).json({ settings, gallery, calendar, travel });
  } catch (e) {
    console.error(e);
    res.setHeader("Cache-Control", "no-store");
    return res.status(502).json({ error: "Couldn't load the latest content." });
  }
}
