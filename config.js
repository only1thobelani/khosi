/* ==========================================================
   CONNECTION SETTINGS
   Fill these in once the Supabase project exists
   (Supabase → Project Settings → API Keys).
   Both values are safe to be public: the database rules
   decide what visitors can read and change.
   While they're empty, the site uses data.js and the
   Khosi area runs as a demo that saves nothing.
   ========================================================== */
window.KHOSI_CONFIG = {
  supabaseUrl: "https://txfindrbsmrwfdkrlszr.supabase.co",
  supabaseKey: "sb_publishable_rPNA3AVFpFzlZeKCHD8MCw_5OVVtyIa",   // publishable: safe in public code

  // Usernames for the Khosi area, mapped to the email of her Supabase login.
  // She types the username; Supabase checks the password.
  // Any admin can also sign in by typing their full email instead.
  usernames: {
    khosi: ""               // e.g. "khosi@gmail.com"
  }
};
