const makeBlock = ({ id, label, areaHa, location, commodity, soilType = "Latosol" }) => ({
  id,
  label,
  areaHa,
  location,
  commodity,
  soilType,
  status: "tanam",
});

export const mockFarmers = [
  {
    id: "PTN-001",
    memberNo: "AGT-001",
    name: "Pak Budi",
    phone: "0812-0000-0000",
    region: "Wilayah A",
    membershipStatus: "aktif",
    joinedAt: "2026-01-10",
    dataConsent: true,
    consentDate: "2026-01-10",
    landBlocks: [makeBlock({ id: "BLK-A01", label: "Blok A", areaHa: 0.8, location: "Blok A, Wilayah A", commodity: "Cabai merah" })],
    history: [
      { id: "HIS-001", type: "jual", date: "2026-12-20", summary: "Setor cabai merah, mutu A", valueIdr: 1200000, status: "selesai" },
      { id: "HIS-002", type: "sewa", date: "2026-12-12", summary: "Sewa traktor roda 4", valueIdr: 450000, status: "selesai" },
      { id: "HIS-003", type: "jual", date: "2026-11-28", summary: "Setor cabai merah", valueIdr: 980000, status: "selesai" },
      { id: "HIS-004", type: "sewa", date: "2026-11-10", summary: "Sewa pompa air", valueIdr: 180000, status: "selesai" },
    ],
  },
  {
    id: "PTN-002",
    memberNo: "AGT-002",
    name: "Bu Sari",
    phone: "0813-0000-0000",
    region: "Wilayah B",
    membershipStatus: "aktif",
    joinedAt: "2026-02-02",
    dataConsent: true,
    consentDate: "2026-02-02",
    landBlocks: [makeBlock({ id: "BLK-B01", label: "Blok B", areaHa: 1.2, location: "Blok B, Wilayah B", commodity: "Padi" })],
    history: [{ id: "HIS-005", type: "jual", date: "2026-12-19", summary: "Setor gabah kering", valueIdr: 2250000, status: "selesai" }],
  },
  {
    id: "PTN-003",
    memberNo: "AGT-003",
    name: "Pak Joko",
    phone: "0857-0000-0000",
    region: "Wilayah C",
    membershipStatus: "calon",
    joinedAt: "2026-03-15",
    dataConsent: true,
    consentDate: "2026-03-15",
    landBlocks: [makeBlock({ id: "BLK-C01", label: "Blok C", areaHa: 0.6, location: "Blok C, Wilayah C", commodity: "Bawang merah" })],
    history: [],
  },
  {
    id: "PTN-004",
    memberNo: "AGT-004",
    name: "Bu Wati",
    phone: "0821-0000-0000",
    region: "Wilayah A",
    membershipStatus: "aktif",
    joinedAt: "2026-04-04",
    dataConsent: true,
    consentDate: "2026-04-04",
    landBlocks: [makeBlock({ id: "BLK-A02", label: "Blok A", areaHa: 0.9, location: "Blok A, Wilayah A", commodity: "Tomat" })],
    history: [{ id: "HIS-006", type: "jual", date: "2026-12-16", summary: "Setor tomat segar", valueIdr: 780000, status: "selesai" }],
  },
];

export function createMockFarmer(payload, farmers) {
  const nextNumber = Math.max(0, ...farmers.map((farmer) => Number(farmer.id.match(/\d+/)?.[0] || 0))) + 1;
  const sequence = String(nextNumber).padStart(3, "0");
  const farmerId = `PTN-${sequence}`;
  const blockId = `BLK-${sequence}-01`;
  const farmer = {
    id: farmerId,
    memberNo: `AGT-${sequence}`,
    name: payload.name.trim(),
    phone: payload.phone.trim(),
    region: payload.region.trim(),
    membershipStatus: payload.membershipStatus,
    joinedAt: new Date().toISOString().slice(0, 10),
    dataConsent: Boolean(payload.dataConsent),
    consentDate: payload.dataConsent ? new Date().toISOString().slice(0, 10) : null,
    landBlocks: [
      makeBlock({
        id: blockId,
        label: payload.blockLabel.trim() || `Blok ${sequence}`,
        areaHa: Number(payload.areaHa) || 0,
        location: payload.blockLocation?.trim() || payload.region.trim(),
        commodity: payload.commodity || "Cabai merah",
        soilType: payload.soilType || "Latosol",
      }),
    ],
    history: [],
  };
  return farmer;
}

export function saveMockLandBlock(farmer, updates) {
  const existingIndex = farmer.landBlocks.findIndex((block) => block.id === updates.id);
  const blockId = updates.id || `BLK-${farmer.id.replace(/\D/g, "")}-${String(farmer.landBlocks.length + 1).padStart(2, "0")}`;
  const block = makeBlock({
    id: blockId,
    label: updates.label?.trim() || `Blok ${String.fromCharCode(65 + existingIndex + 1)}`,
    areaHa: Number(updates.areaHa) || 0,
    location: updates.location.trim(),
    commodity: updates.commodity,
    soilType: updates.soilType || "Latosol",
  });
  const landBlocks = [...farmer.landBlocks];
  if (existingIndex >= 0) landBlocks[existingIndex] = { ...landBlocks[existingIndex], ...block };
  else landBlocks.push(block);
  return landBlocks;
}

export const mockSummary = {
  dateLabel: "27 Des 2026",
  pendingDrafts: 2,
  activeFarmers: 4,
  equipmentSchedules: 3,
  stalePrices: 1,
  priceSeries: [
    { day: "21", value: 50 },
    { day: "22", value: 62 },
    { day: "23", value: 58 },
    { day: "24", value: 74 },
    { day: "25", value: 78 },
    { day: "26", value: 82 },
    { day: "27", value: 100 },
  ],
  notifications: [
    { tone: "blue", label: "Draf penawaran cabai menunggu persetujuan", route: "/draf" },
    { tone: "amber", label: "Harga bawang merah perlu diperbarui", route: "/harga/input" },
    { tone: "green", label: "Jadwal traktor 30 Des tersedia", route: "/alat" },
  ],
  featuredArticle: "Tips merawat traktor sebelum musim tanam",
};
