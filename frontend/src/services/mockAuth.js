/**
 * Prototype-only account data and flows. This is NOT production authentication:
 * demo credentials and account state live in client-side JavaScript memory and
 * can be inspected or changed by anyone using the browser. Replace this module
 * with a server-side identity provider before any real-world deployment.
 */
const APPROVED = "APPROVED";
const PENDING = "PENDING";

let accounts = [
  {
    id: "USR-001",
    name: "Pengurus 1",
    username: "pengurus.contoh",
    phone: "0812-0000-0001",
    role: "PENGURUS",
    status: APPROVED,
    password: "tanzora123",
  },
  {
    id: "USR-002",
    name: "Admin 1",
    username: "admin.contoh",
    phone: "0812-0000-0002",
    role: "ADMIN",
    status: APPROVED,
    password: "tanzora123",
  },
];

let pendingAccounts = [
  {
    id: "USR-003",
    name: "Pendaftar contoh",
    username: "pendaftar.contoh",
    phone: "08xx-xxxx-xxxx",
    role: "PENGURUS",
    status: PENDING,
    password: "contoh123",
  },
];

function toPublicUser(account) {
  const isAdmin = account.role === "ADMIN";
  return {
    id: account.id,
    name: account.name,
    username: account.username,
    email: account.username,
    phone: account.phone,
    role: isAdmin ? "admin" : "pengurus",
    roleLabel: isAdmin ? "Admin" : "Pengurus",
  };
}

export function authenticateMockUser({ username, password }) {
  const normalizedUsername = String(username || "")
    .trim()
    .toLowerCase();
  const account = accounts.find((item) => item.username.toLowerCase() === normalizedUsername && item.password === password && item.status === APPROVED);

  if (!account) throw new Error("Username atau kata sandi salah. Coba periksa kembali.");
  return toPublicUser(account);
}

export function registerMockAccount({ name, username, phone, password }) {
  const normalizedName = String(name || "").trim();
  const normalizedUsername = String(username || "")
    .trim()
    .toLowerCase();
  const normalizedPhone = String(phone || "").trim();
  if (!normalizedName || !normalizedUsername || !normalizedPhone) throw new Error("Lengkapi nama, username, dan nomor HP.");
  if (String(password || "").length < 8) throw new Error("Kata sandi minimal 8 karakter.");
  if ([...accounts, ...pendingAccounts].some((item) => item.username.toLowerCase() === normalizedUsername)) {
    throw new Error("Username sudah digunakan. Silakan pilih username lain.");
  }

  pendingAccounts = [
    ...pendingAccounts,
    {
      id: `USR-${String(Date.now()).slice(-6)}`,
      name: normalizedName,
      username: normalizedUsername,
      phone: normalizedPhone,
      role: "PENGURUS",
      status: PENDING,
      password,
    },
  ];
}

export function getMockAccounts() {
  return accounts.filter((item) => item.status === APPROVED).map(({ password: _password, ...item }) => ({ ...item }));
}

export function getMockPendingAccounts() {
  return pendingAccounts.map(({ password: _password, ...item }) => ({ ...item }));
}

export function decideMockAccount({ id, status, role = "PENGURUS" }) {
  const applicant = pendingAccounts.find((item) => String(item.id) === String(id));
  if (!applicant) return;

  pendingAccounts = pendingAccounts.filter((item) => String(item.id) !== String(id));
  if (status === APPROVED) accounts = [...accounts, { ...applicant, role, status: APPROVED }];
}

export function changeMockPassword({ userId, currentPassword, newPassword }) {
  const account = accounts.find((item) => String(item.id) === String(userId));
  if (!account || account.password !== currentPassword) throw new Error("Kata sandi saat ini tidak sesuai.");
  if (String(newPassword || "").length < 8) throw new Error("Kata sandi baru minimal 8 karakter.");
  account.password = newPassword;
}
