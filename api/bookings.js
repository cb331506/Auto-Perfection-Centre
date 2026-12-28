// POST /api/bookings: validates a booking request, saves it to Supabase, and texts the workshop.
// Uses the service role key, which stays on the server (set in Vercel environment variables).

const SERVICES = ["Diagnostics", "Mechanical repair", "Spray painting", "Detailing", "Not sure"];

// Simple per-IP limit: 5 requests per 10 minutes per warm instance. Good for a small site;
// for stronger protection add Vercel Firewall rate limiting.
const hits = new Map();
function limited(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter(t => now - t < 10 * 60 * 1000);
  list.push(now);
  hits.set(ip, list);
  return list.length > 5;
}

function clean(v, max) {
  return String(v ?? "").trim().slice(0, max);
}

function validate(b) {
  const errors = {};
  const name = clean(b.name, 200);
  const phone = clean(b.phone, 40);
  const digits = phone.replace(/\D/g, "");
  if (name.length < 2 || name.length > 80) errors.name = "Please enter your name (2 to 80 characters).";
  if (!/^\+?[0-9 ()-]+$/.test(phone) || digits.length < 9 || digits.length > 15 || phone.length > 20) errors.phone = "Please enter a valid phone number.";
  if (!SERVICES.includes(b.service)) errors.service = "Please choose a service.";
  if (b.preferred) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(b.preferred)) errors.preferred = "Please choose a valid date.";
    else if (b.preferred < new Date().toISOString().slice(0, 10)) errors.preferred = "Please choose today or a later date.";
  }
  if (clean(b.vehicle, 200).length > 80) errors.vehicle = "Car details are too long.";
  if (clean(b.notes, 2000).length > 1000) errors.notes = "The description is too long.";
  return errors;
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const ip = (req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "unknown";
  if (limited(ip)) return res.status(429).json({ error: "Too many requests. Please try again in a few minutes, or call us." });

  const b = req.body || {};
  // Honeypot: real visitors leave this field empty. Pretend success so bots learn nothing.
  if (b.company) return res.status(201).json({ ok: true });

  const errors = validate(b);
  if (Object.keys(errors).length) return res.status(400).json({ error: Object.values(errors)[0], fields: errors });

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return res.status(500).json({ error: "Booking is not configured. Please call us." });

  const row = {
    name: clean(b.name, 80),
    phone: clean(b.phone, 20),
    vehicle: clean(b.vehicle, 80),
    service: b.service,
    preferred: b.preferred || null,
    notes: clean(b.notes, 1000),
    status: "new",
    source: "website",
  };

  try {
    const r = await fetch(`${url}/rest/v1/bookings`, {
      method: "POST",
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        "content-type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify(row),
    });
    if (!r.ok) {
      console.error("bookings insert failed", r.status, await r.text());
      return res.status(502).json({ error: "We could not save your request. Please call us." });
    }
    // Text the workshop. Saving the booking is what matters, so a text failure never fails the request.
    await notifyBySms(row).catch(err => console.error("booking text failed", err));
    return res.status(201).json({ ok: true });
  } catch (err) {
    console.error("bookings insert error", err);
    return res.status(502).json({ error: "We could not save your request. Please call us." });
  }
}

// Sends a short text to the workshop's phone number through Africa's Talking (https://africastalking.com).
// Needs AT_USERNAME, AT_API_KEY and NOTIFY_NUMBER (set in Vercel). Africa's Talking's "sandbox" username
// uses a different address and only sends to test numbers, so use your live username for real messages.
async function notifyBySms(row) {
  const username = process.env.AT_USERNAME;
  const apiKey = process.env.AT_API_KEY;
  const to = process.env.NOTIFY_NUMBER;
  if (!username || !apiKey || !to) return;

  const message = `New booking: ${row.service}. ${row.name}, ${row.phone}. Check /owner to confirm.`.slice(0, 160);
  const body = new URLSearchParams({ username, to, message });

  const r = await fetch("https://api.africastalking.com/version1/messaging", {
    method: "POST",
    headers: {
      apiKey,
      Accept: "application/json",
      "content-type": "application/x-www-form-urlencoded",
    },
    body,
  });
  if (!r.ok) throw new Error(`Africa's Talking ${r.status}: ${await r.text()}`);
}
