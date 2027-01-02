require("dotenv").config();
const express = require("express");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const { timingSafeEqual } = require("node:crypto");

const app = express();
const PORT = process.env.PORT || 8000;

// Allow the configured frontend and local Vite development origins.
const configuredOrigins = (process.env.FRONTEND_URL || "")
  .split(",")
  .map((origin) => origin.trim().replace(/\/+$/, ""))
  .filter(Boolean);
const localDevelopmentOrigin = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

app.use(
  cors({
    origin(origin, callback) {
      const allowed = !origin || configuredOrigins.length === 0 || configuredOrigins.includes("*") || configuredOrigins.includes(origin) || localDevelopmentOrigin.test(origin);
      callback(allowed ? null : new Error("Origin tidak diizinkan oleh kebijakan CORS."), allowed);
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    optionsSuccessStatus: 204,
  }),
);
app.use(express.json());

const { Pool } = require("pg");

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

let userSchemaInitialization = null;

async function ensureUserRegistrationSchema() {
  if (!process.env.DATABASE_URL) {
    const error = new Error("Database belum dikonfigurasi.");
    error.code = "DATABASE_URL_MISSING";
    throw error;
  }

  if (!userSchemaInitialization) {
    userSchemaInitialization = pool
      .query(
        `
        ALTER TABLE users
          ADD COLUMN IF NOT EXISTS email TEXT,
          ADD COLUMN IF NOT EXISTS no_hp TEXT,
          ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'PENGURUS',
          ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'APPROVED',
          ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      `,
      )
      .catch((error) => {
        userSchemaInitialization = null;
        throw error;
      });
  }

  await userSchemaInitialization;
}

// Penyimpanan sementara (cache multi-kurs, 15 menit)
let cacheKurs = {
  usdToIdr: 16000,
  ratesToIdr: {
    USD: 16000,
    EUR: 17500,
    SGD: 12000,
    MYR: 3600,
    JPY: 105,
    CNY: 2200,
    GBP: 20500,
    AUD: 10500,
  },
  updatedAt: null,
  terakhirUpdate: 0,
};

// Daftar mata uang asing yang mau diambil
const MATA_UANG_TARGET = ["USD", "EUR", "SGD", "MYR", "JPY", "CNY", "GBP", "AUD"];

// Fungsi ambil banyak kurs sekaligus ke IDR (Frankfurter API)
async function getKursOtomatis() {
  const sekarang = Date.now();
  const limaBelasMenit = 15 * 60 * 1000;

  if (cacheKurs.updatedAt && sekarang - cacheKurs.terakhirUpdate < limaBelasMenit) {
    return {
      usdToIdr: cacheKurs.usdToIdr,
      ratesToIdr: cacheKurs.ratesToIdr,
      updatedAt: cacheKurs.updatedAt,
      source: "cache",
    };
  }

  try {
    const ratesToIdr = {};
    let updatedAt = null;

    await Promise.all(
      MATA_UANG_TARGET.map(async (kode) => {
        const res = await fetch(`https://api.frankfurter.app/latest?from=${kode}&to=IDR`);
        const data = await res.json();
        ratesToIdr[kode] = Math.round(data.rates.IDR);
        if (!updatedAt) updatedAt = data.date;
      }),
    );

    cacheKurs = {
      usdToIdr: ratesToIdr.USD || cacheKurs.usdToIdr,
      ratesToIdr,
      updatedAt: updatedAt || cacheKurs.updatedAt,
      terakhirUpdate: sekarang,
    };

    return {
      usdToIdr: cacheKurs.usdToIdr,
      ratesToIdr: cacheKurs.ratesToIdr,
      updatedAt: cacheKurs.updatedAt,
      source: "live",
    };
  } catch (err) {
    return {
      usdToIdr: cacheKurs.usdToIdr,
      ratesToIdr: cacheKurs.ratesToIdr,
      updatedAt: cacheKurs.updatedAt || "default",
      source: "fallback",
    };
  }
}

// 1. Cek server dan koneksi tabel akun tanpa membaca data pengguna.
app.get("/api/health", async (req, res) => {
  try {
    await ensureUserRegistrationSchema();
    const result = await pool.query("SELECT column_name FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = 'users'");
    const actualColumns = new Set(result.rows.map((row) => row.column_name));
    const requiredColumns = ["id", "nama_lengkap", "email", "no_hp", "password_hash", "role", "status", "created_at"];
    const missingColumns = requiredColumns.filter((column) => !actualColumns.has(column));
    if (missingColumns.length > 0) {
      return res.status(503).json({
        status: "error",
        message: "Database terhubung, tetapi skema tabel users berbeda dari backend.",
        database: "connected",
        missingColumns,
      });
    }
    res.json({ status: "success", message: "Backend dan database siap.", database: "connected" });
  } catch (error) {
    console.error("[Health] Database check failed:", error);
    res.status(503).json({
      status: "error",
      message: "Backend aktif, tetapi database akun belum bisa diakses.",
      database: "unavailable",
      databaseError: error.code || error.name || "UNKNOWN",
    });
  }
});

// 2. Ambil multi-kurs ke IDR
app.get("/api/exchange-rate", async (req, res) => {
  const data = await getKursOtomatis();
  res.json({ status: "success", data });
});

// 3. Rekomendasi harga AI (Gemini API + simpan ke PostgreSQL)
app.post("/api/pricing/recommend", async (req, res) => {
  const { commodity, quantityKg, operationalCost, shelfLifeDays } = req.body;

  if (!commodity || !quantityKg || !operationalCost || !shelfLifeDays) {
    return res.status(400).json({
      status: "error",
      message: "Data panen belum lengkap.",
    });
  }

  try {
    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({ status: "error", message: "Layanan rekomendasi AI belum dikonfigurasi." });
    }

    const { GoogleGenAI } = require("@google/genai");
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const kurs = await getKursOtomatis();
    const modalPerKg = operationalCost / quantityKg;

    const prompt = `
Kamu adalah Agen AI Ahli Penetapan Harga Pertanian B2B di Indonesia.
Analisis data panen berikut dan berikan rekomendasi harga jual per kilogram dalam Rupiah (IDR):
- Komoditas: ${commodity}
- Jumlah Panen: ${quantityKg} kg
- Total Biaya Operasional: Rp ${operationalCost} (Modal bersih sekitar Rp ${Math.round(modalPerKg)}/kg)
- Sisa Umur Simpan (sebelum busuk): ${shelfLifeDays} hari
- Kurs USD/IDR saat ini: Rp ${kurs.usdToIdr}

Aturan analisis:
1. safePricePerKg: Harga batas bawah aman agar petani tetap untung (minimal di atas modal bersih Rp ${Math.round(modalPerKg)}/kg, pertimbangkan urgensi sisa umur simpan).
2. targetBuyerPricePerKg: Harga penawaran ideal untuk pembeli B2B (di atas safePricePerKg, realistis di pasar Indonesia).
3. reasoning: Penjelasan singkat, padat, dan logis dalam bahasa Indonesia (2-3 kalimat) yang menyebutkan pertimbangan modal, sisa umur simpan, dan kurs saat ini.

Balas HANYA dalam format JSON murni dengan struktur persis seperti ini (tanpa teks tambahan, tanpa markdown \`\`\`json):
{
  "safePricePerKg": 0,
  "targetBuyerPricePerKg": 0,
  "reasoning": "..."
}
`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      },
    });

    const aiResult = JSON.parse(response.text);
    const safePricePerKg = Math.round(Number(aiResult.safePricePerKg));
    const targetBuyerPricePerKg = Math.round(Number(aiResult.targetBuyerPricePerKg));
    const reasoning = aiResult.reasoning;

    const id = Date.now().toString();
    const date = new Date().toISOString().split("T")[0];

    await pool.query(
      `INSERT INTO pricing_history 
        (id, date, commodity, quantity_kg, operational_cost, shelf_life_days, usd_to_idr, safe_price_per_kg, target_buyer_price_per_kg, reasoning, decision)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'PENDING')`,
      [id, date, commodity, Number(quantityKg), Number(operationalCost), Number(shelfLifeDays), kurs.usdToIdr, safePricePerKg, targetBuyerPricePerKg, reasoning],
    );

    res.json({
      status: "success",
      data: {
        id,
        usdToIdr: kurs.usdToIdr,
        safePricePerKg,
        targetBuyerPricePerKg,
        reasoning,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ status: "error", message: "Gagal menghasilkan rekomendasi harga dari AI." });
  }
});

// 4. Keputusan pengurus (update di PostgreSQL)
app.post("/api/pricing/approve", async (req, res) => {
  const { id, decision, revisedPricePerKg } = req.body;

  if (!id || !decision) {
    return res.status(400).json({ status: "error", message: "Field id dan decision wajib diisi." });
  }

  try {
    const result = await pool.query(
      `UPDATE pricing_history 
       SET decision = $1, revised_price_per_kg = $2 
       WHERE id = $3 
       RETURNING *`,
      [decision, revisedPricePerKg != null ? Number(revisedPricePerKg) : null, id],
    );

    if (result.rows.length === 0) {
      return res.status(400).json({ status: "error", message: "Data tidak ditemukan." });
    }

    const row = result.rows[0];
    res.json({
      status: "success",
      data: {
        id: row.id,
        date: row.date,
        commodity: row.commodity,
        quantityKg: row.quantity_kg,
        operationalCost: Number(row.operational_cost),
        shelfLifeDays: row.shelf_life_days,
        usdToIdr: Number(row.usd_to_idr),
        safePricePerKg: row.safe_price_per_kg,
        targetBuyerPricePerKg: row.target_buyer_price_per_kg,
        reasoning: row.reasoning,
        decision: row.decision,
        revisedPricePerKg: row.revised_price_per_kg,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ status: "error", message: "Gagal memperbarui keputusan di database." });
  }
});

// 5. Riwayat rekomendasi (ambil dari PostgreSQL)
app.get("/api/history", async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM pricing_history ORDER BY id DESC");
    const data = result.rows.map((row) => ({
      id: row.id,
      date: row.date,
      commodity: row.commodity,
      quantityKg: row.quantity_kg,
      operationalCost: Number(row.operational_cost),
      shelfLifeDays: row.shelf_life_days,
      usdToIdr: Number(row.usd_to_idr),
      safePricePerKg: row.safe_price_per_kg,
      targetBuyerPricePerKg: row.target_buyer_price_per_kg,
      reasoning: row.reasoning,
      decision: row.decision,
      revisedPricePerKg: row.revised_price_per_kg,
    }));

    res.json({ status: "success", data });
  } catch (err) {
    console.error(err);
    res.status(500).json({ status: "error", message: "Gagal mengambil riwayat dari database." });
  }
});

// Cache berita sementara (1 jam)
let cacheBerita = { items: [], terakhirUpdate: 0 };

// 6. Ambil Berita Pertanian Indonesia
app.get("/api/berita", async (req, res) => {
  const limit = parseInt(req.query.limit, 10) || 5;
  const sekarang = Date.now();
  const satuJam = 60 * 60 * 1000;

  if (cacheBerita.items.length > 0 && sekarang - cacheBerita.terakhirUpdate < satuJam) {
    return res.json({
      status: "success",
      source: "cache",
      data: cacheBerita.items.slice(0, limit),
    });
  }

  try {
    const rssUrl = encodeURIComponent("https://news.google.com/rss/search?q=pertanian+indonesia&hl=id&gl=ID&ceid=ID:id");
    const url = `https://api.rss2json.com/v1/api.json?rss_url=${rssUrl}`;

    const response = await fetch(url);
    const json = await response.json();

    const formatted = (json.items || []).map((item) => ({
      title: item.title,
      link: item.link,
      pubDate: item.pubDate,
      thumbnail: item.thumbnail || null,
      author: item.author || "Google News",
    }));

    cacheBerita = { items: formatted, terakhirUpdate: sekarang };

    res.json({
      status: "success",
      source: "live",
      data: formatted.slice(0, limit),
    });
  } catch (err) {
    res.status(500).json({
      status: "error",
      message: "Gagal mengambil berita pertanian.",
    });
  }
});

// 7. Register (sesuai kolom users: Nama lengkap, Email, Nomor HP, password_hash)
app.post("/api/auth/register", async (req, res) => {
  const { namaLengkap, email, noHp, password } = req.body;
  const normalizedName = String(namaLengkap || "").trim();
  const normalizedEmail = String(email || "")
    .trim()
    .toLowerCase();
  const normalizedPhone = String(noHp || "").trim();

  if (!normalizedName || !normalizedEmail || !normalizedPhone || !password) {
    return res.status(400).json({ status: "error", message: "Semua field wajib diisi." });
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return res.status(400).json({ status: "error", message: "Format email tidak valid." });
  }

  if (password.length < 8) {
    return res.status(400).json({ status: "error", message: "Kata sandi minimal 8 karakter." });
  }

  try {
    await ensureUserRegistrationSchema();

    const cek = await pool.query("SELECT id FROM users WHERE LOWER(email) = $1", [normalizedEmail]);
    if (cek.rows.length > 0) {
      return res.status(400).json({ status: "error", message: "Email sudah terdaftar." });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const result = await pool.query(
      `INSERT INTO users (nama_lengkap, email, no_hp, password_hash, role, status)
       VALUES ($1, $2, $3, $4, 'PENGURUS', 'PENDING')
       RETURNING id, nama_lengkap, email, no_hp, role, status, created_at`,
      [normalizedName, normalizedEmail, normalizedPhone, passwordHash],
    );

    res.status(201).json({
      status: "success",
      message: "Pendaftaran berhasil! Akun aktif setelah disetujui Admin.",
      data: result.rows[0],
    });
  } catch (err) {
    console.error("[Register] Pendaftaran gagal:", err.code || err.name || "UNKNOWN");

    if (err.code === "DATABASE_URL_MISSING") {
      return res.status(503).json({ status: "error", message: "Database belum dikonfigurasi pada backend. Atur DATABASE_URL." });
    }
    if (err.code === "23505") {
      return res.status(409).json({ status: "error", message: "Email sudah terdaftar." });
    }
    if (err.code === "42703" || err.code === "42P01" || err.code === "42501" || err.code === "42804") {
      return res.status(503).json({ status: "error", message: "Skema tabel users belum sesuai atau akun database belum memiliki izin migrasi. Pastikan kolom nama_lengkap, email, no_hp, password_hash dan id tersedia." });
    }

    return res.status(500).json({ status: "error", message: "Pendaftaran gagal karena layanan database bermasalah. Coba kembali beberapa saat lagi." });
  }
});

// 8. Login menggunakan email dan password_hash
app.post("/api/auth/login", async (req, res) => {
  const { email, username, password } = req.body;
  const identifier = String(email || username || "")
    .trim()
    .toLowerCase();

  if (!identifier || !password) {
    return res.status(400).json({ status: "error", message: "Email/username dan kata sandi wajib diisi." });
  }

  if (!process.env.DATABASE_URL) {
    return res.status(503).json({ status: "error", message: "Database belum dikonfigurasi. Atur DATABASE_URL pada backend." });
  }

  try {
    await ensureUserRegistrationSchema();
    const result = await pool.query("SELECT * FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1", [identifier]);
    if (result.rows.length === 0) {
      return res.status(401).json({ status: "error", message: "Akun dengan email tersebut tidak ditemukan." });
    }

    const user = result.rows[0];
    const storedPassword = typeof user.password_hash === "string" ? user.password_hash : "";
    let cocok = await bcrypt.compare(String(password), storedPassword);

    // Upgrade legacy rows that still contain a plain password.
    // Bcrypt hashes are never compared as plaintext if normal bcrypt verification fails.
    if (!cocok && !/^\$2[aby]\$\d{2}\$/.test(storedPassword)) {
      const submittedBytes = Buffer.from(String(password));
      const storedBytes = Buffer.from(storedPassword);
      if (submittedBytes.length === storedBytes.length && timingSafeEqual(submittedBytes, storedBytes)) {
        const upgradedHash = await bcrypt.hash(String(password), 10);
        await pool.query("UPDATE users SET password_hash = $1 WHERE id = $2 AND password_hash = $3", [upgradedHash, user.id, storedPassword]);
        cocok = true;
      }
    }

    if (!cocok) {
      return res.status(401).json({ status: "error", message: "Kata sandi salah." });
    }

    if (String(user.status).toUpperCase() === "PENDING") {
      return res.status(403).json({ status: "error", message: "Akun masih menunggu persetujuan Admin." });
    }
    if (String(user.status).toUpperCase() === "REJECTED") {
      return res.status(403).json({ status: "error", message: "Pendaftaran akun kamu ditolak." });
    }

    res.json({
      status: "success",
      data: {
        id: user.id,
        namaLengkap: user.nama_lengkap,
        email: user.email,
        noHp: user.no_hp,
        role: user.role,
        status: user.status,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ status: "error", message: "Gagal login." });
  }
});

// 9. List akun pendaftar (untuk halaman Admin Master)
app.get("/api/admin/users", async (req, res) => {
  const status = req.query.status ? String(req.query.status).toUpperCase() : null;
  const allowedStatuses = ["PENDING", "APPROVED", "REJECTED"];

  if (status && !allowedStatuses.includes(status)) {
    return res.status(400).json({ status: "error", message: "Status harus PENDING, APPROVED, atau REJECTED." });
  }

  try {
    await ensureUserRegistrationSchema();
    const result = await pool.query(
      `SELECT id, nama_lengkap, email, no_hp, role, status, created_at
       FROM users
       WHERE ($1::text IS NULL OR status = $1)
       ORDER BY created_at DESC`,
      [status],
    );
    res.json({ status: "success", data: result.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ status: "error", message: "Gagal mengambil daftar user." });
  }
});

// Persetujuan akun oleh Admin Master.
app.post("/api/admin/users/approve", async (req, res) => {
  const { id, status, role } = req.body;
  const normalizedStatus = String(status || "").toUpperCase();
  const normalizedRole = String(role || "PENGURUS").toUpperCase();

  if (!id || !["APPROVED", "REJECTED"].includes(normalizedStatus)) {
    return res.status(400).json({ status: "error", message: "Field id dan status APPROVED/REJECTED wajib diisi." });
  }

  if (normalizedStatus === "APPROVED" && !["ADMIN", "PENGURUS"].includes(normalizedRole)) {
    return res.status(400).json({ status: "error", message: "Role akun yang disetujui harus ADMIN atau PENGURUS." });
  }

  try {
    await ensureUserRegistrationSchema();
    const result = await pool.query(
      `UPDATE users
       SET status = $1, role = $2
       WHERE id = $3
       RETURNING id, nama_lengkap, email, no_hp, role, status, created_at`,
      [normalizedStatus, normalizedRole, id],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ status: "error", message: "Akun pendaftar tidak ditemukan." });
    }

    res.json({
      status: "success",
      message: normalizedStatus === "APPROVED" ? "Akun berhasil disetujui." : "Akun berhasil ditolak.",
      data: result.rows[0],
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ status: "error", message: "Gagal memperbarui persetujuan akun." });
  }
});

// 10. Persetujuan Admin Master (ubah status & tentukan role ADMIN atau PENGURUS)
app.patch("/api/admin/users/:id/approve", async (req, res) => {
  const { id } = req.params;
  const { action, role } = req.body;
  // action: 'APPROVE' atau 'REJECT'
  // role: 'ADMIN' atau 'PENGURUS' (wajib jika APPROVE)

  if (action === "APPROVE" && !["ADMIN", "PENGURUS"].includes(role)) {
    return res.status(400).json({ status: "error", message: "Role harus ADMIN atau PENGURUS." });
  }
  if (!["APPROVE", "REJECT"].includes(action)) {
    return res.status(400).json({ status: "error", message: "Action harus APPROVE atau REJECT." });
  }

  try {
    await ensureUserRegistrationSchema();
    const newStatus = action === "APPROVE" ? "APPROVED" : "REJECTED";
    const newRole = action === "APPROVE" ? role : "PENGURUS";

    const result = await pool.query(
      `UPDATE users
       SET status = $1, role = $2
       WHERE id = $3
       RETURNING id, nama_lengkap, email, no_hp, role, status`,
      [newStatus, newRole, id],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ status: "error", message: "User tidak ditemukan." });
    }

    res.json({
      status: "success",
      message: action === "APPROVE" ? `Akun disetujui sebagai ${role}.` : "Akun ditolak.",
      data: result.rows[0],
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ status: "error", message: "Gagal memperbarui status user." });
  }
});

// ============================================================
// 11. PETANI & BLOK LAHAN (4.1)
// ============================================================

app.get("/api/petani", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT p.*,
        COALESCE(
          (SELECT json_agg(b.* ORDER BY b.created_at DESC)
           FROM blok_lahan b WHERE b.petani_id = p.id),
          '[]'::json
        ) AS blok_lahan
      FROM petani p
      ORDER BY p.created_at DESC
    `);
    res.json({ status: "success", data: result.rows });
  } catch (err) {
    console.error("[GET /api/petani]", err);
    res.status(500).json({ status: "error", message: "Gagal mengambil data petani." });
  }
});

app.get("/api/petani/:id", async (req, res) => {
  try {
    const petaniRes = await pool.query("SELECT * FROM petani WHERE id = $1", [req.params.id]);
    if (petaniRes.rows.length === 0) {
      return res.status(404).json({ status: "error", message: "Petani tidak ditemukan." });
    }
    const blokRes = await pool.query("SELECT * FROM blok_lahan WHERE petani_id = $1 ORDER BY created_at DESC", [req.params.id]);
    res.json({ status: "success", data: { ...petaniRes.rows[0], blok_lahan: blokRes.rows } });
  } catch (err) {
    console.error("[GET /api/petani/:id]", err);
    res.status(500).json({ status: "error", message: "Gagal mengambil detail petani." });
  }
});

app.post("/api/petani", async (req, res) => {
  try {
    const { kode_petani, nama_lengkap, no_hp, desa, kecamatan, kabupaten, kode_wilayah, status_anggota, nomor_anggota, persetujuan_data, nik, rekening_ewallet, kode_blok, lokasi_blok, luas_ha, komoditas, tanggal_tanam, perkiraan_panen } =
      req.body;

    if (!nama_lengkap || !no_hp) {
      return res.status(400).json({ status: "error", message: "Nama lengkap dan nomor HP wajib diisi." });
    }

    const generatedKode = kode_petani || `PTN-${Date.now().toString().slice(-4)}`;
    const normalizedStatus = ["member", "non-member", "baru"].includes(String(status_anggota || "").toLowerCase()) ? String(status_anggota).toLowerCase() : "baru";

    const petaniRes = await pool.query(
      `INSERT INTO petani (
        kode_petani, nama_lengkap, no_hp, desa, kecamatan, kabupaten,
        kode_wilayah, status_anggota, nomor_anggota, persetujuan_data,
        nik, rekening_ewallet
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
      [generatedKode, nama_lengkap, no_hp, desa || null, kecamatan || null, kabupaten || null, kode_wilayah || null, normalizedStatus, nomor_anggota || null, persetujuan_data !== false, nik || null, rekening_ewallet || null],
    );

    const petani = petaniRes.rows[0];
    let blokAwal = null;

    if (kode_blok && komoditas) {
      const blokRes = await pool.query(
        `INSERT INTO blok_lahan (petani_id, kode_blok, lokasi, luas_ha, komoditas, tanggal_tanam, perkiraan_panen)
         VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
        [petani.id, kode_blok, lokasi_blok || desa || kabupaten || null, Number(String(luas_ha || 0).replace(",", ".")), komoditas, tanggal_tanam || null, perkiraan_panen || null],
      );
      blokAwal = blokRes.rows[0];
    }

    res.status(201).json({ status: "success", data: { ...petani, blok_lahan: blokAwal ? [blokAwal] : [] } });
  } catch (err) {
    console.error("[POST /api/petani]", err);
    res.status(500).json({ status: "error", message: "Gagal menyimpan data petani." });
  }
});

// Ubah data petani berdasarkan ID (mendukung PUT dan PATCH)
async function updatePetaniHandler(req, res) {
  const { id } = req.params;
  const { nama_lengkap, no_hp, desa, kecamatan, kabupaten, kode_wilayah, status_anggota, nomor_anggota, persetujuan_data, nik, rekening_ewallet } = req.body;

  // Normalisasi nilai status_anggota dari form UI ke format database
  let normalizedStatus = null;
  if (status_anggota !== undefined && status_anggota !== null) {
    const raw = String(status_anggota).trim().toLowerCase();
    if (raw === "anggota" || raw === "member") normalizedStatus = "member";
    else if (raw === "non-anggota" || raw === "non-member") normalizedStatus = "non-member";
    else if (raw === "baru") normalizedStatus = "baru";
  }

  try {
    const result = await pool.query(
      `UPDATE petani SET
        nama_lengkap = COALESCE($1, nama_lengkap),
        no_hp = COALESCE($2, no_hp),
        desa = COALESCE($3, desa),
        kecamatan = COALESCE($4, kecamatan),
        kabupaten = COALESCE($5, kabupaten),
        kode_wilayah = COALESCE($6, kode_wilayah),
        status_anggota = COALESCE($7, status_anggota),
        nomor_anggota = COALESCE($8, nomor_anggota),
        persetujuan_data = COALESCE($9, persetujuan_data),
        nik = COALESCE($10, nik),
        rekening_ewallet = COALESCE($11, rekening_ewallet)
      WHERE id = $12
      RETURNING *`,
      [
        nama_lengkap ?? null,
        no_hp ?? null,
        desa ?? null,
        kecamatan ?? null,
        kabupaten ?? null,
        kode_wilayah ?? null,
        normalizedStatus,
        nomor_anggota ?? null,
        persetujuan_data !== undefined ? Boolean(persetujuan_data) : null,
        nik ?? null,
        rekening_ewallet ?? null,
        id,
      ],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ status: "error", message: "Data petani tidak ditemukan." });
    }

    res.json({
      status: "success",
      message: "Data petani berhasil diperbarui.",
      data: result.rows[0],
    });
  } catch (err) {
    console.error("[PUT/PATCH /api/petani/:id]", err);
    res.status(500).json({ status: "error", message: "Gagal memperbarui data petani." });
  }
}

app.put("/api/petani/:id", updatePetaniHandler);
app.patch("/api/petani/:id", updatePetaniHandler);

app.get("/api/blok-lahan", async (req, res) => {
  const { petani_id } = req.query;
  try {
    const result = petani_id ? await pool.query("SELECT * FROM blok_lahan WHERE petani_id = $1 ORDER BY created_at DESC", [petani_id]) : await pool.query("SELECT * FROM blok_lahan ORDER BY created_at DESC");
    res.json({ status: "success", data: result.rows });
  } catch (err) {
    console.error("[GET /api/blok-lahan]", err);
    res.status(500).json({ status: "error", message: "Gagal mengambil data blok lahan." });
  }
});

app.post("/api/blok-lahan", async (req, res) => {
  try {
    const { petani_id, kode_blok, lokasi, luas_ha, komoditas, tanggal_tanam, perkiraan_panen } = req.body;
    if (!petani_id || !kode_blok || !komoditas) {
      return res.status(400).json({ status: "error", message: "petani_id, kode_blok, dan komoditas wajib diisi." });
    }
    const result = await pool.query(
      `INSERT INTO blok_lahan (petani_id, kode_blok, lokasi, luas_ha, komoditas, tanggal_tanam, perkiraan_panen)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [petani_id, kode_blok, lokasi || null, Number(String(luas_ha || 0).replace(",", ".")), komoditas, tanggal_tanam || null, perkiraan_panen || null],
    );
    res.status(201).json({ status: "success", data: result.rows[0] });
  } catch (err) {
    console.error("[POST /api/blok-lahan]", err);
    res.status(500).json({ status: "error", message: "Gagal menambahkan blok lahan." });
  }
});

// Ubah data blok lahan berdasarkan ID (mendukung PUT dan PATCH)
async function updateBlokLahanHandler(req, res) {
  const { id } = req.params;
  const { kode_blok, lokasi, luas_ha, komoditas, tanggal_tanam, perkiraan_panen } = req.body;

  const parsedLuas = luas_ha !== undefined && luas_ha !== null && String(luas_ha).trim() !== "" ? Number(String(luas_ha).replace(",", ".")) : null;

  try {
    const result = await pool.query(
      `UPDATE blok_lahan SET
        kode_blok = COALESCE($1, kode_blok),
        lokasi = COALESCE($2, lokasi),
        luas_ha = COALESCE($3, luas_ha),
        komoditas = COALESCE($4, komoditas),
        tanggal_tanam = COALESCE($5, tanggal_tanam),
        perkiraan_panen = COALESCE($6, perkiraan_panen)
      WHERE id = $7
      RETURNING *`,
      [kode_blok ?? null, lokasi ?? null, Number.isFinite(parsedLuas) ? parsedLuas : null, komoditas ?? null, tanggal_tanam || null, perkiraan_panen || null, id],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ status: "error", message: "Blok lahan tidak ditemukan." });
    }

    res.json({
      status: "success",
      message: "Data blok lahan berhasil diperbarui.",
      data: result.rows[0],
    });
  } catch (err) {
    console.error("[PUT/PATCH /api/blok-lahan/:id]", err);
    res.status(500).json({ status: "error", message: "Gagal memperbarui data blok lahan." });
  }
}

app.put("/api/blok-lahan/:id", updateBlokLahanHandler);
app.patch("/api/blok-lahan/:id", updateBlokLahanHandler);

app.delete("/api/blok-lahan/:id", async (req, res) => {
  try {
    const result = await pool.query("DELETE FROM blok_lahan WHERE id = $1 RETURNING id", [req.params.id]);
    if (result.rows.length === 0) return res.status(404).json({ status: "error", message: "Blok lahan tidak ditemukan." });
    res.json({ status: "success", message: "Blok lahan berhasil dihapus." });
  } catch (err) {
    console.error("[DELETE /api/blok-lahan/:id]", err);
    res.status(500).json({ status: "error", message: "Gagal menghapus blok lahan." });
  }
});

// ============================================================
// 12. LOT PANEN & BIAYA - JALUR A (4.2)
// ============================================================

app.get("/api/lot-panen", async (req, res) => {
  const { petani_id } = req.query;
  try {
    const result = petani_id ? await pool.query("SELECT * FROM lot_panen WHERE petani_id = $1 ORDER BY created_at DESC", [petani_id]) : await pool.query("SELECT * FROM lot_panen ORDER BY created_at DESC");
    res.json({ status: "success", data: result.rows });
  } catch (err) {
    console.error("[GET /api/lot-panen]", err);
    res.status(500).json({ status: "error", message: "Gagal mengambil data lot panen." });
  }
});

app.post("/api/lot-panen", async (req, res) => {
  try {
    const {
      petani_id,
      blok_lahan_id,
      komoditas,
      varietas,
      mutu_grade,
      catatan_sortir,
      berat_bersih_kg,
      tanggal_panen,
      sisa_umur_simpan_hari,
      biaya_produksi_total,
      biaya_pasca_panen_per_kg,
      perkiraan_susut_persen,
      fee_koperasi_persen,
      foto_hasil_panen_url,
    } = req.body;

    if (!petani_id || !komoditas || !mutu_grade || !berat_bersih_kg || !tanggal_panen || sisa_umur_simpan_hari == null) {
      return res.status(400).json({ status: "error", message: "Data wajib lot panen belum lengkap." });
    }

    const result = await pool.query(
      `INSERT INTO lot_panen (
        petani_id, blok_lahan_id, komoditas, varietas, mutu_grade, catatan_sortir,
        berat_bersih_kg, tanggal_panen, sisa_umur_simpan_hari, biaya_produksi_total,
        biaya_pasca_panen_per_kg, perkiraan_susut_persen, fee_koperasi_persen, foto_hasil_panen_url
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING *`,
      [
        petani_id,
        blok_lahan_id || null,
        komoditas,
        varietas || null,
        mutu_grade,
        catatan_sortir || null,
        Number(berat_bersih_kg),
        tanggal_panen,
        Number(sisa_umur_simpan_hari),
        Number(biaya_produksi_total || 0),
        Number(biaya_pasca_panen_per_kg || 0),
        Number(perkiraan_susut_persen || 0),
        Number(fee_koperasi_persen || 0),
        foto_hasil_panen_url || null,
      ],
    );
    res.status(201).json({ status: "success", data: result.rows[0] });
  } catch (err) {
    console.error("[POST /api/lot-panen]", err);
    res.status(500).json({ status: "error", message: "Gagal menyimpan lot panen." });
  }
});

// ============================================================
// 13. HARGA PASAR & KONDISI (4.3)
// ============================================================

app.get("/api/harga-pasar", async (req, res) => {
  const { komoditas, wilayah } = req.query;
  try {
    const result = await pool.query(
      `SELECT * FROM harga_pasar
       WHERE ($1::text IS NULL OR LOWER(komoditas) = LOWER($1))
         AND ($2::text IS NULL OR LOWER(wilayah) = LOWER($2))
       ORDER BY tanggal_data DESC, created_at DESC`,
      [komoditas || null, wilayah || null],
    );
    res.json({ status: "success", data: result.rows });
  } catch (err) {
    console.error("[GET /api/harga-pasar]", err);
    res.status(500).json({ status: "error", message: "Gagal mengambil data harga pasar." });
  }
});

app.post("/api/harga-pasar", async (req, res) => {
  try {
    const { komoditas, mutu_grade, satuan, tingkat_harga, wilayah, harga, tanggal_data, hpp_hap, prakiraan_cuaca_3hari, kurs_usd_idr, sumber_data } = req.body;

    if (!komoditas || !tingkat_harga || !wilayah || harga == null || !tanggal_data) {
      return res.status(400).json({ status: "error", message: "Data wajib harga pasar belum lengkap." });
    }

    const result = await pool.query(
      `INSERT INTO harga_pasar (
        komoditas, mutu_grade, satuan, tingkat_harga, wilayah,
        harga, tanggal_data, hpp_hap, prakiraan_cuaca_3hari, kurs_usd_idr, sumber_data
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
      [
        komoditas,
        mutu_grade || null,
        satuan || "Rp/kg",
        String(tingkat_harga).toLowerCase(),
        wilayah,
        Number(harga),
        tanggal_data,
        hpp_hap != null ? Number(hpp_hap) : null,
        prakiraan_cuaca_3hari ? JSON.stringify(prakiraan_cuaca_3hari) : null,
        kurs_usd_idr != null ? Number(kurs_usd_idr) : null,
        sumber_data || null,
      ],
    );
    res.status(201).json({ status: "success", data: result.rows[0] });
  } catch (err) {
    console.error("[POST /api/harga-pasar]", err);
    res.status(500).json({ status: "error", message: "Gagal menyimpan harga pasar." });
  }
});

// ============================================================
// 14. PEMBELI & KEBUTUHAN PEMBELI B2B (4.4)
// ============================================================

app.get("/api/pembeli", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT pb.*,
        COALESCE(
          (SELECT json_agg(k.* ORDER BY k.created_at DESC)
           FROM kebutuhan_pembeli k WHERE k.pembeli_id = pb.id),
          '[]'::json
        ) AS kebutuhan
      FROM pembeli pb
      ORDER BY pb.created_at DESC
    `);
    res.json({ status: "success", data: result.rows });
  } catch (err) {
    console.error("[GET /api/pembeli]", err);
    res.status(500).json({ status: "error", message: "Gagal mengambil data pembeli." });
  }
});

app.post("/api/pembeli", async (req, res) => {
  try {
    const { nama_usaha, nib, alamat, kontak_person, penilaian_ketepatan_bayar } = req.body;
    if (!nama_usaha || !alamat || !kontak_person) {
      return res.status(400).json({ status: "error", message: "nama_usaha, alamat, dan kontak_person wajib diisi." });
    }
    const result = await pool.query(
      `INSERT INTO pembeli (nama_usaha, nib, alamat, kontak_person, penilaian_ketepatan_bayar)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [nama_usaha, nib || null, alamat, kontak_person, penilaian_ketepatan_bayar || null],
    );
    res.status(201).json({ status: "success", data: result.rows[0] });
  } catch (err) {
    console.error("[POST /api/pembeli]", err);
    res.status(500).json({ status: "error", message: "Gagal menyimpan data pembeli." });
  }
});

app.get("/api/kebutuhan-pembeli", async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM kebutuhan_pembeli ORDER BY created_at DESC");
    res.json({ status: "success", data: result.rows });
  } catch (err) {
    console.error("[GET /api/kebutuhan-pembeli]", err);
    res.status(500).json({ status: "error", message: "Gagal mengambil kebutuhan pembeli." });
  }
});

app.post("/api/kebutuhan-pembeli", async (req, res) => {
  try {
    const { pembeli_id, komoditas, mutu_grade, volume_kg, periode, harga_beli_max, lokasi_terima, jadwal_terima, tempo_cara_bayar, masa_berlaku } = req.body;

    if (!pembeli_id || !komoditas || !volume_kg || !harga_beli_max || !lokasi_terima || !tempo_cara_bayar || !masa_berlaku) {
      return res.status(400).json({ status: "error", message: "Data wajib kebutuhan pembeli belum lengkap." });
    }

    const result = await pool.query(
      `INSERT INTO kebutuhan_pembeli (
        pembeli_id, komoditas, mutu_grade, volume_kg, periode,
        harga_beli_max, lokasi_terima, jadwal_terima, tempo_cara_bayar, masa_berlaku
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
      [pembeli_id, komoditas, mutu_grade || null, Number(volume_kg), periode || null, Number(harga_beli_max), lokasi_terima, jadwal_terima || null, tempo_cara_bayar, masa_berlaku],
    );
    res.status(201).json({ status: "success", data: result.rows[0] });
  } catch (err) {
    console.error("[POST /api/kebutuhan-pembeli]", err);
    res.status(500).json({ status: "error", message: "Gagal menyimpan kebutuhan pembeli." });
  }
});

// ============================================================
// 15. PENYEDIA ALAT, ALAT PERTANIAN & JADWAL SEWA - JALUR B (4.5)
// ============================================================

app.get("/api/penyedia-alat", async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM penyedia_alat ORDER BY created_at DESC");
    res.json({ status: "success", data: result.rows });
  } catch (err) {
    console.error("[GET /api/penyedia-alat]", err);
    res.status(500).json({ status: "error", message: "Gagal mengambil data penyedia alat." });
  }
});

app.post("/api/penyedia-alat", async (req, res) => {
  try {
    const { nama_penyedia, kontak, wilayah_layanan } = req.body;
    if (!nama_penyedia || !kontak || !wilayah_layanan) {
      return res.status(400).json({ status: "error", message: "nama_penyedia, kontak, dan wilayah_layanan wajib diisi." });
    }
    const result = await pool.query(
      `INSERT INTO penyedia_alat (nama_penyedia, kontak, wilayah_layanan)
       VALUES ($1,$2,$3) RETURNING *`,
      [nama_penyedia, kontak, wilayah_layanan],
    );
    res.status(201).json({ status: "success", data: result.rows[0] });
  } catch (err) {
    console.error("[POST /api/penyedia-alat]", err);
    res.status(500).json({ status: "error", message: "Gagal menyimpan penyedia alat." });
  }
});

app.get("/api/alat-pertanian", async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM alat_pertanian ORDER BY created_at DESC");
    res.json({ status: "success", data: result.rows });
  } catch (err) {
    console.error("[GET /api/alat-pertanian]", err);
    res.status(500).json({ status: "error", message: "Gagal mengambil data alat pertanian." });
  }
});

app.post("/api/alat-pertanian", async (req, res) => {
  try {
    const { penyedia_id, jenis_alat, kapasitas, tarif, satuan_tarif, biaya_operator, biaya_bbm, biaya_antar_jemput, uang_muka, denda, ketentuan_batal } = req.body;

    if (!penyedia_id || !jenis_alat || tarif == null || !satuan_tarif) {
      return res.status(400).json({ status: "error", message: "penyedia_id, jenis_alat, tarif, dan satuan_tarif wajib diisi." });
    }

    const result = await pool.query(
      `INSERT INTO alat_pertanian (
        penyedia_id, jenis_alat, kapasitas, tarif, satuan_tarif,
        biaya_operator, biaya_bbm, biaya_antar_jemput, uang_muka, denda, ketentuan_batal
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
      [
        penyedia_id,
        jenis_alat,
        kapasitas || null,
        Number(tarif),
        String(satuan_tarif).toLowerCase(),
        Number(biaya_operator || 0),
        Number(biaya_bbm || 0),
        Number(biaya_antar_jemput || 0),
        uang_muka != null ? Number(uang_muka) : null,
        denda != null ? Number(denda) : null,
        ketentuan_batal || null,
      ],
    );
    res.status(201).json({ status: "success", data: result.rows[0] });
  } catch (err) {
    console.error("[POST /api/alat-pertanian]", err);
    res.status(500).json({ status: "error", message: "Gagal menyimpan alat pertanian." });
  }
});

app.get("/api/jadwal-sewa-alat", async (req, res) => {
  const { petani_id } = req.query;
  try {
    const result = petani_id ? await pool.query("SELECT * FROM jadwal_sewa_alat WHERE petani_id = $1 ORDER BY tanggal_sewa DESC", [petani_id]) : await pool.query("SELECT * FROM jadwal_sewa_alat ORDER BY tanggal_sewa DESC");
    res.json({ status: "success", data: result.rows });
  } catch (err) {
    console.error("[GET /api/jadwal-sewa-alat]", err);
    res.status(500).json({ status: "error", message: "Gagal mengambil jadwal sewa alat." });
  }
});

app.post("/api/jadwal-sewa-alat", async (req, res) => {
  try {
    const { alat_id, petani_id, blok_lahan_id, tanggal_sewa, durasi, luas_ha, total_biaya, status } = req.body;
    if (!alat_id || !petani_id || !tanggal_sewa || durasi == null) {
      return res.status(400).json({ status: "error", message: "alat_id, petani_id, tanggal_sewa, dan durasi wajib diisi." });
    }
    const result = await pool.query(
      `INSERT INTO jadwal_sewa_alat (alat_id, petani_id, blok_lahan_id, tanggal_sewa, durasi, luas_ha, total_biaya, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [alat_id, petani_id, blok_lahan_id || null, tanggal_sewa, Number(durasi), luas_ha != null ? Number(String(luas_ha).replace(",", ".")) : null, Number(total_biaya || 0), status || "DRAF"],
    );
    res.status(201).json({ status: "success", data: result.rows[0] });
  } catch (err) {
    console.error("[POST /api/jadwal-sewa-alat]", err);
    res.status(500).json({ status: "error", message: "Gagal menyimpan jadwal sewa alat." });
  }
});

// ============================================================
// 16. DRAF KEPUTUSAN & AUDIT LOG (4.6)
// ============================================================

app.get("/api/draf-keputusan", async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM draf_keputusan ORDER BY created_at DESC");
    res.json({ status: "success", data: result.rows });
  } catch (err) {
    console.error("[GET /api/draf-keputusan]", err);
    res.status(500).json({ status: "error", message: "Gagal mengambil draf keputusan." });
  }
});

app.post("/api/draf-keputusan", async (req, res) => {
  try {
    const { nomor_draf, jenis, versi, status, angka_masukan, hasil_hitung, alasan_ai, peringatan_ai, dibuat_oleh } = req.body;
    if (!jenis) {
      return res.status(400).json({ status: "error", message: "Field jenis wajib diisi." });
    }
    const generatedNomor = nomor_draf || `DRF-${Date.now().toString().slice(-6)}`;
    const result = await pool.query(
      `INSERT INTO draf_keputusan (nomor_draf, jenis, versi, status, angka_masukan, hasil_hitung, alasan_ai, peringatan_ai, dibuat_oleh)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [generatedNomor, jenis, Number(versi || 1), status || "DRAF", JSON.stringify(angka_masukan || {}), JSON.stringify(hasil_hitung || {}), alasan_ai || null, peringatan_ai || null, dibuat_oleh || null],
    );
    res.status(201).json({ status: "success", data: result.rows[0] });
  } catch (err) {
    console.error("[POST /api/draf-keputusan]", err);
    res.status(500).json({ status: "error", message: "Gagal menyimpan draf keputusan." });
  }
});

app.get("/api/audit-log", async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM audit_log ORDER BY created_at DESC");
    res.json({ status: "success", data: result.rows });
  } catch (err) {
    console.error("[GET /api/audit-log]", err);
    res.status(500).json({ status: "error", message: "Gagal mengambil audit log." });
  }
});

app.post("/api/audit-log", async (req, res) => {
  try {
    const { draf_id, user_id, keputusan, nilai_lama, nilai_baru, alasan } = req.body;
    const result = await pool.query(
      `INSERT INTO audit_log (draf_id, user_id, keputusan, nilai_lama, nilai_baru, alasan)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [draf_id || null, user_id || null, keputusan || null, nilai_lama ? JSON.stringify(nilai_lama) : null, nilai_baru ? JSON.stringify(nilai_baru) : null, alasan || null],
    );
    res.status(201).json({ status: "success", data: result.rows[0] });
  } catch (err) {
    console.error("[POST /api/audit-log]", err);
    res.status(500).json({ status: "error", message: "Gagal menyimpan audit log." });
  }
});

// Listen only when this file is executed directly; serverless hosts import the app.
if (require.main === module && process.env.NODE_ENV !== "production") {
  app.listen(PORT, () => {
    console.log(`Server jalan di http://localhost:${PORT}`);
  });
}

// Wajib ada untuk Vercel
module.exports = app;