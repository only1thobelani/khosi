/* ==========================================================
   SITE DATA — edit this file to update the website.
   No coding needed: just change the text between the quotes.
   ========================================================== */

const SITE = {
  name: "Khosi",
  tagline: "Model · Runway · Editorial · Commercial",
  location: "Johannesburg, South Africa",
  email: "bookings@example.com",      // <-- replace with her real booking email
  instagram: "https://instagram.com/", // <-- replace with her Instagram link
  quote: "Presence is the quiet thing you can't look away from.",
  bio: "Khosi is a Johannesburg-based model working across runway, editorial and commercial campaigns. Known for her poise on the catwalk and her range in front of the camera, she brings calm professionalism and quiet presence to every set.",
  // Main photo at the top. Leave src empty to use the first gallery photo.
  // tone "light" = photo on a pale backdrop: dark text, and the backdrop
  // colour fills the space beside the photo on wide screens.
  // (Stock placeholder from Unsplash, not Khosi.)
  hero: {
    src: "https://images.unsplash.com/photo-1783512784789-9168e3448bed?w=1800&q=80&auto=format",
    tone: "light",
    backdrop: "linear-gradient(#dbc1ae, #dfc1aa 70%, #e3c0a5)"
  },
  stats: [
    { label: "Height", value: "178 cm" },
    { label: "Bust",   value: "82 cm" },
    { label: "Waist",  value: "61 cm" },
    { label: "Hips",   value: "89 cm" },
    { label: "Shoe",   value: "UK 6" },
    { label: "Eyes",   value: "Brown" }
  ]
};

/* ----------------------------------------------------------
   GALLERY
   Put photos in the /images folder and list them here.
   "shape" controls the tile: "tall", "wide" or "square".
   "category" creates the filter tabs above the gallery.
   Leave src empty ("") to show a placeholder tile.
   ---------------------------------------------------------- */
// STOCK PLACEHOLDERS: free Unsplash photos (unsplash.com/license) so the
// design can be shown. They are NOT Khosi. Replace with her own photos
// (or upload hers in the Khosi area once Supabase is connected).
const GALLERY = [
  { src: "https://images.unsplash.com/photo-1527203561188-dae1bc1a417f?w=1400&q=80&auto=format&fit=crop",
    caption: "Editorial — Profile in tan", shape: "wide", category: "Editorial" },
  { src: "https://images.unsplash.com/photo-1747171463083-beb569d68189?w=1400&q=80&auto=format&fit=crop",
    caption: "Runway — Evening collection", shape: "tall", category: "Runway" },
  { src: "https://images.unsplash.com/photo-1632765854612-9b02b6ec2b15?w=1400&q=80&auto=format&fit=crop",
    caption: "Editorial — Studio portrait", shape: "square", category: "Editorial" },
  { src: "https://images.unsplash.com/photo-1632765866070-3fadf25d3d5b?w=1400&q=80&auto=format&fit=crop",
    caption: "Beauty — Gloss", shape: "square", category: "Beauty" },
  { src: "https://images.unsplash.com/photo-1747172096828-4052846455e9?w=1400&q=80&auto=format&fit=crop",
    caption: "Runway — Couture gown", shape: "tall", category: "Runway" },
  { src: "https://images.unsplash.com/photo-1583147610149-78ac5cb5a303?w=1400&q=80&auto=format&fit=crop",
    caption: "Commercial — Eyewear", shape: "square", category: "Commercial" },
  { src: "https://images.unsplash.com/photo-1613876215075-276fd62c89a4?w=1400&q=80&auto=format&fit=crop",
    caption: "Editorial — Head wrap", shape: "tall", category: "Editorial" },
  { src: "https://images.unsplash.com/photo-1593351799227-75df2026356b?w=1400&q=80&auto=format&fit=crop",
    caption: "Beauty — Botanical", shape: "square", category: "Beauty" },
  { src: "https://images.unsplash.com/photo-1589156229687-496a31ad1d1f?w=1400&q=80&auto=format&fit=crop",
    caption: "Commercial — Lifestyle", shape: "wide", category: "Commercial" },
  { src: "https://images.unsplash.com/photo-1747171503587-5e6c61fc56b5?w=1400&q=80&auto=format&fit=crop",
    caption: "Runway — Gold", shape: "tall", category: "Runway" }
];

/* ----------------------------------------------------------
   BOOKINGS / AVAILABILITY
   Every day NOT listed here shows as "Available".
   status:
     "booked"      – confirmed job (shows as unavailable)
     "hold"        – provisional / option hold
     "unavailable" – personal time, travel, etc.
   showClient: true shows the company name publicly,
               false shows only "Booked".
   Dates are YYYY-MM-DD. "end" is optional for one-day jobs.
   ---------------------------------------------------------- */
const BOOKINGS = [
  { start: "2026-12-09",                    status: "booked", client: "Lumière Beauty",   type: "Campaign shoot",   showClient: true  },
  { start: "2026-12-12", end: "2026-12-13", status: "booked", client: "Private client",   type: "Fashion show",     showClient: false },
  { start: "2026-12-17",                    status: "hold",   client: "Maison Noir",      type: "Lookbook",         showClient: true  },
  { start: "2026-12-24", end: "2026-12-27", status: "unavailable", type: "Holiday" },
  { start: "2027-01-08", end: "2027-01-10", status: "booked", client: "Cape Town Fashion Week", type: "Runway",     showClient: true  },
  { start: "2027-01-15",                    status: "hold",   client: "Private client",   type: "Editorial",        showClient: false },
  { start: "2027-01-22",                    status: "booked", client: "Vela Swimwear",    type: "Catalogue shoot",  showClient: true  }
];

/* ----------------------------------------------------------
   TRAVEL  (sample trips — replace with her real travel dates)
   When she's in another city or town, list it here.
   The site then shows:
     • an alert on the main photo for the next trip,
     • an "On tour" panel above the calendar (tap to expand),
     • a gold line on those days in the calendar,
     • a note in the booking form for those dates.
   Trips disappear by themselves once the end date has passed.
   "note" is optional.
   ---------------------------------------------------------- */
const TRAVEL = [
  { city: "Durban",    region: "KwaZulu-Natal", start: "2026-12-18", end: "2026-12-21",
    note: "Open for castings, shoots and appearances. No travel fees for bookings in Durban on these dates." },
  { city: "Cape Town", region: "Western Cape",  start: "2027-01-06", end: "2027-01-12",
    note: "In town for Cape Town Fashion Week. A few dates are still open for shoots and fittings." }
];

/* ----------------------------------------------------------
   RATES  (placeholder figures — set her real rates)
   ---------------------------------------------------------- */
const RATES = [
  {
    title: "Runway",
    price: "R 4,500",
    unit: "per show",
    features: ["Fittings included (up to 2 hrs)", "Hair & make-up call time", "Single show or presentation"]
  },
  {
    title: "Editorial & Campaign",
    price: "R 9,000",
    unit: "full day (8 hrs)",
    featured: true,
    features: ["Half day available — R 5,500", "Studio or location", "Usage rights quoted separately"]
  },
  {
    title: "Commercial & Brand",
    price: "R 1,500",
    unit: "per hour (min. 2 hrs)",
    features: ["Product, catalogue & e-commerce", "Social content shoots", "Event & brand appearances"]
  }
];

const RATE_NOTES = [
  "Travel outside Gauteng is billed at cost, plus accommodation where required.",
  "Bookings are confirmed with a 50% deposit; the balance is due on the day.",
  "Cancellations within 48 hours are charged at 50% of the agreed fee.",
  "Image usage and buy-out terms are agreed per project."
];
