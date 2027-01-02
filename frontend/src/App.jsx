import { useCallback, useEffect, useState } from "react";
import MobileFrame from "./components/MobileFrame.jsx";
import BottomNav from "./components/BottomNav.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";
import SummaryPage from "./pages/SummaryPage.jsx";
import FarmersPage from "./pages/FarmersPage.jsx";
import TracksPage from "./pages/TracksPage.jsx";
import ApprovalPage from "./pages/ApprovalPage.jsx";
import AdminUsersPage from "./pages/AdminUsersPage.jsx";
import AuditLogPage from "./pages/AuditLogPage.jsx";
import { AccountPage, DirectoriesPage, InvoicesPage, MoreMenuPage, NewsPage, PricesPage, ReportsPage } from "./pages/ReferencePages.jsx";
import Toast from "./components/Toast.jsx";
import { ConditionPage, ConfirmationConditionModal, LoadingStatePage, ValidationStatePage } from "./pages/ConditionPages.jsx";
import {
  createBuyer,
  createDraftTrackA,
  createDraftTrackB,
  createEquipment,
  createEquipmentProvider,
  createFarmer,
  createHarvestLot,
  createPricingRecommendation,
  decideDraft,
  fetchAppBootstrap,
  getSnapshot,
  loginUser,
  markMessageSent,
  refreshMarketData,
  registerUser,
  reviseDraft,
  saveFarmerLandBlock,
  saveBuyerRequirements,
  saveCooperativeRules,
  saveManualMarketPrice,
  updateFarmer,
} from "./services/api.js";

const DEFAULT_DESTINATION = { tab: "dashboard", routeKey: "/", params: {}, hideBottomNav: false };
const VALID_TABS = new Set(["dashboard", "summary", "farmers", "tracks", "approval", "admin-users", "audit", "prices", "more", "directories", "invoices", "reports", "account", "news"]);
const SCREEN_DESTINATIONS = {
  "1. Login": "/login",
  "2. Beranda": "/",
  "3. Petani dan Lahan": "/petani",
  "4. Profil Petani": "/petani/:id",
  "5. Daftar Petani Baru": "/petani/baru",
  "6. Jual Panen - Input Lot": "/jual",
  "7. Estimasi dan Pembeli": "/jual/estimasi",
  "8. Sewa Alat": "/sewa",
  "9. Persetujuan Draf": "/draf",
  "10. Harga Pasar": "/harga",
  "11. Lainnya": "/lainnya",
  "12. Error Server 500": "/error/500",
  "13. Tidak Ada Internet": "state: offline",
  "14. Halaman Tidak Ditemukan": "*",
  "15. Akses Ditolak": "/error/403",
  "16. Sesi Berakhir": "state: sesi berakhir",
  "17. Pencarian Kosong": "state: kosong",
  "18. Gagal Tarik Harga": "state: gagal harga",
  "19. Berhasil": "/sukses",
  "20. Login Gagal": "/login",
  "21. Validasi Form": "state: validasi",
  "22. Memuat Data": "state: loading",
  "23. Dialog Konfirmasi": "modal",
  "25. Blok Lahan": "/petani/:id/blok",
  "26. Ubah Data Petani": "/petani/:id/ubah",
  "27. Draf Penawaran dan Pesan": "/jual/draf-pesan",
  "28. Draf Sewa Alat": "/sewa/draf",
  "29. Daftar Draf": "/draf",
  "30. Ubah Draf": "/draf/:id/ubah",
  "31. Tolak Draf": "/draf/:id/tolak",
  "32. Rencana Terkunci": "/draf/terkunci",
  "33. Input Harga Manual": "/harga/input",
  "34. Daftar Pembeli": "/pembeli",
  "35. Kebutuhan Pembeli": "/pembeli/:id",
  "36. Penyedia dan Alat": "/alat",
  "37. Jadwal Alat": "/alat/:id/jadwal",
  "38. Audit Log": "/laporan/audit",
  "39. Laporan": "/laporan",
  "40. Akun dan Hak Akses": "/admin/akun",
  "41. Master Data dan Fee": "/admin/master",
  "42. Akun Saya": "/akun",
  "47. Daftar Akun": "/daftar",
  "48. Menunggu Persetujuan": "/daftar/menunggu",
  "49. Persetujuan Akun": "/admin/persetujuan-akun",
  "50. Dashboard Ringkasan": "/ringkasan",
  "51. Berita Pertanian": "/berita",
  "52. Splash": "/splash",
  "54. Daftar Invoice": "/invoice",
  "55. Invoice Penjualan": "/invoice/:id/jual",
  "56. Invoice Sewa Alat": "/invoice/:id/sewa",
  "57. Nota Petani": "/invoice/:id/nota",
};

function resolveDestination(target, options = {}, { currentUser, data, farmers: farmerRecords = [] } = {}) {
  if (target === "KEMBALI" || target === "back") return { action: "back" };

  let destination = typeof target === "object" && target !== null ? target : {};
  let value = typeof target === "string" ? target.trim() : destination.route || destination.path || destination.tab || "";
  value = SCREEN_DESTINATIONS[value] || value;

  const normalize = (tab, routeKey, params = {}, hideBottomNav = false) => ({
    tab,
    routeKey,
    params: { ...params, ...Object.fromEntries(Object.entries(options).filter(([key]) => key !== "farmerRecord")), ...(destination.params || {}) },
    hideBottomNav,
  });

  if (VALID_TABS.has(value)) {
    if (!currentUser && value !== "login") return normalize("login", "/login", {}, true);
    if (value === "admin-users" && !isAdmin(currentUser)) return normalize("forbidden", "/error/403", { requestedRoute: value }, true);
    return normalize(value, `tab:${value}`);
  }

  const route = value.startsWith("/") ? value.replace(/\/+$/, "") || "/" : value;
  if (value === "state: sesi berakhir") return normalize("expired", value, {}, true);
  if (value === "state: validasi") return normalize("validation", value, {}, true);
  if (value === "state: loading") return normalize("loading-state", value, {}, true);
  if (value === "state: kosong") return normalize("empty", value, {}, true);
  if (value === "state: gagal harga") return normalize("error", value, { errorKind: "market" }, true);
  if (value === "/sukses") return normalize("success", value, {}, true);
  if (route === "modal") return normalize("confirmation", "/modal", { showConfirmation: true }, true);
  if (route === "/error/500") return normalize("error", route, { errorKind: "server" }, true);
  if (route === "/error/403") return normalize("forbidden", route, {}, true);
  if (route === "*") return normalize("not-found", route, { requestedRoute: route }, true);
  const isPublicRoute = ["/splash", "/login", "/daftar", "/daftar/menunggu"].includes(route);
  if (!currentUser && !isPublicRoute) return normalize("login", "/login", {}, true);
  if (route === "/") return normalize("dashboard", route);
  if (route === "/ringkasan") return normalize("summary", route, {}, true);
  if (route === "/lainnya") return normalize("more", route);
  if (["/login", "/daftar", "/daftar/menunggu", "/splash"].includes(route)) {
    return normalize(currentUser ? "dashboard" : "login", route);
  }
  if (route === "/petani") return normalize("farmers", route);
  if (route === "/petani/baru") return normalize("farmers", route, { view: "registration" }, true);
  const farmerMatch = route.match(/^\/petani\/([^/]+)(?:\/(ubah|blok))?$/);
  if (farmerMatch) {
    let farmerId;
    try {
      farmerId = decodeURIComponent(farmerMatch[1]);
    } catch {
      return normalize("not-found", route, { requestedRoute: route }, true);
    }
    if (farmerId === ":id") farmerId = farmerRecords[0]?.id;
    const farmerExists = farmerRecords.some((farmer) => String(farmer.id) === String(farmerId)) || String(options.farmerRecord?.id) === String(farmerId);
    if (!farmerExists) return normalize("not-found", route, { requestedRoute: route }, true);
    const view = farmerMatch[2] === "ubah" ? "edit" : farmerMatch[2] === "blok" ? "land-block" : "profile";
    const defaultBlockId = farmerRecords.find((farmer) => String(farmer.id) === String(farmerId))?.landBlocks?.[0]?.id || null;
    const blockId = Object.hasOwn(options, "blockId") ? options.blockId : defaultBlockId;
    return normalize("farmers", route, { view, farmerId, ...(view === "land-block" ? { blockId } : {}) }, view !== "profile");
  }
  if (["/jual", "/jual/estimasi", "/sewa"].includes(route)) {
    const params = route === "/jual/estimasi" ? { saleStep: "estimate" } : { track: route === "/sewa" ? "B" : "A" };
    return normalize("tracks", route, params, route === "/sewa");
  }
  if (route === "/sewa/draf") return normalize("approval", route, { initialTrackFilter: "B", autoOpenTrack: "B", routeTitle: "Draf Sewa Alat" }, true);
  if (route === "/jual/draf-pesan") return normalize("approval", route, { initialStatusFilter: "approved", initialTrackFilter: "A", autoOpenTrack: "A", autoOpenStatus: "approved", routeTitle: "Draf Penawaran dan Pesan" }, true);
  if (route === "/draf/terkunci") return normalize("approval", route, { initialStatusFilter: "approved" }, true);
  const draftMatch = route.match(/^\/draf\/([^/]+)(?:\/(ubah|tolak))?$/);
  if (draftMatch) {
    let draftId;
    try {
      draftId = decodeURIComponent(draftMatch[1]);
    } catch {
      return normalize("not-found", route, { requestedRoute: route }, true);
    }
    if (draftId === ":id") return normalize("approval", "/draf", { initialStatusFilter: "all" });
    const initialMode = draftMatch[2] === "ubah" ? "edit" : draftMatch[2] === "tolak" ? "reject" : "review";
    const routeTitle = initialMode === "edit" ? "Ubah Draf" : initialMode === "reject" ? "Tolak Draf" : null;
    return normalize("approval", route, { initialDraftId: draftId, initialMode, routeTitle }, Boolean(routeTitle));
  }
  if (route === "/draf") return normalize("approval", route);
  if (route === "/harga") return normalize("prices", route);
  if (route === "/harga/input") return normalize("prices", route, { openManualInput: true });
  if (["/pembeli", "/alat"].includes(route)) return normalize("directories", route, { section: route === "/alat" ? "equipment" : "buyers" }, route === "/alat");
  const buyerMatch = route.match(/^\/pembeli\/([^/]+)$/);
  if (buyerMatch) {
    let buyerId;
    try {
      buyerId = decodeURIComponent(buyerMatch[1]);
    } catch {
      return normalize("not-found", route, { requestedRoute: route }, true);
    }
    if (buyerId === ":id") return normalize("directories", "/pembeli", { section: "buyers" });
    if (!data?.buyers?.some((buyer) => String(buyer.id) === buyerId)) return normalize("not-found", route, { requestedRoute: route }, true);
    return normalize("directories", route, { section: "buyers", buyerId });
  }
  const equipmentMatch = route.match(/^\/alat\/([^/]+)\/jadwal$/);
  if (equipmentMatch) {
    let equipmentId;
    try {
      equipmentId = decodeURIComponent(equipmentMatch[1]);
    } catch {
      return normalize("not-found", route, { requestedRoute: route }, true);
    }
    if (equipmentId === ":id") {
      const firstEquipmentId = data?.equipmentCatalog?.[0]?.id;
      return firstEquipmentId
        ? normalize("directories", `/alat/${encodeURIComponent(firstEquipmentId)}/jadwal`, { section: "equipment", equipmentId: firstEquipmentId }, true)
        : normalize("not-found", route, { requestedRoute: route }, true);
    }
    if (!data?.equipmentCatalog?.some((item) => String(item.id) === equipmentId)) return normalize("not-found", route, { requestedRoute: route }, true);
    return normalize("directories", route, { section: "equipment", equipmentId }, true);
  }
  if (route === "/laporan") return normalize("reports", route);
  if (route === "/laporan/audit") return normalize("audit", route);
  if (["/admin/akun", "/admin/master", "/admin/persetujuan-akun"].includes(route)) {
    if (!isAdmin(currentUser)) return normalize("forbidden", route, { requestedRoute: route }, true);
    return normalize("admin-users", route, { adminRoute: route });
  }
  if (route === "/akun") return normalize("account", route);
  if (route === "/berita") return normalize("news", route);
  if (route === "/invoice") return normalize("invoices", route);
  const invoiceMatch = route.match(/^\/invoice\/([^/]+)\/(jual|sewa|nota)$/);
  if (invoiceMatch) {
    let invoiceId;
    try {
      invoiceId = decodeURIComponent(invoiceMatch[1]);
    } catch {
      return normalize("not-found", route, { requestedRoute: route }, true);
    }
    if (invoiceId === ":id") return normalize("invoices", "/invoice");
    const invoiceType = invoiceMatch[2];
    const isApprovedDraft = data?.drafts?.some((draft) => String(draft.id) === invoiceId && draft.status === "approved");
    if (!isApprovedDraft) return normalize("not-found", route, { requestedRoute: route }, true);
    return normalize("invoices", route, { invoiceId, invoiceType }, true);
  }
  if (value.startsWith("komponen:")) return normalize("dashboard", value);

  return normalize("not-found", route || value, { requestedRoute: route || value }, true);
}

function getInitialDestination() {
  const initialRoute = window.location.pathname === "/" ? "/splash" : window.location.pathname;
  return resolveDestination(initialRoute, {}, { currentUser: null, data: null });
}

function isAdmin(user) {
  return String(user?.role || "").toUpperCase() === "ADMIN";
}

export default function App() {
  const [data, setData] = useState(null);
  const [farmerRecords, setFarmerRecords] = useState([]);
  const [source, setSource] = useState("database");
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [registrationStatus, setRegistrationStatus] = useState("");

  const [activeTab, setActiveTab] = useState(() => getInitialDestination().tab);
  const [hideBottomNav, setHideBottomNav] = useState(false);
  const [openFarmerRegistration, setOpenFarmerRegistration] = useState(false);
  const [farmerRegistrationRequest, setFarmerRegistrationRequest] = useState(0);
  const [activeDestination, setActiveDestination] = useState(getInitialDestination);
  const [navigationHistory, setNavigationHistory] = useState([]);
  const [trackPreset, setTrackPreset] = useState({ track: "A", farmerId: null, nonce: 0 });
  const [directorySection, setDirectorySection] = useState("buyers");

  const [isBusy, setIsBusy] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, tone = "success") => {
    setToast({ message, tone, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  // Bootstrap data awal
  useEffect(() => {
    let cancelled = false;
    fetchAppBootstrap().then((result) => {
      if (cancelled) return;
      setData(result.data);
      setFarmerRecords(result.data.farmers || []);
      setSource(result.source);
      setLoading(false);
      if (result.databaseErrors?.length) {
        showToast(`Sebagian data database gagal dimuat (${result.databaseErrors.length} tabel). Data contoh tidak digunakan.`, "danger");
      }
      if (result.fallbackKind) {
        const isExpired = result.fallbackKind === "expired";
        const nextTab = isExpired ? "expired" : "error";
        setActiveDestination({ tab: nextTab, routeKey: result.fallbackKind === "server" ? "/error/500" : `state: ${result.fallbackKind}`, params: { errorKind: result.fallbackKind }, hideBottomNav: true });
        setActiveTab(nextTab);
        setHideBottomNav(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [showToast]);

  const syncSnapshot = useCallback((fallbackResult) => {
    if (fallbackResult?.source) setSource(fallbackResult.source);
    const snapshot = getSnapshot();
    setData(snapshot);
    setFarmerRecords(snapshot.farmers || []);
  }, []);

  const handleBack = useCallback(() => {
    const target = navigationHistory[navigationHistory.length - 1] || DEFAULT_DESTINATION;
    setActiveTab(target.tab);
    setActiveDestination(target);
    setHideBottomNav(Boolean(target.hideBottomNav));
    setOpenFarmerRegistration(target.tab === "farmers" && target.params?.view === "registration");
    const isSaleStepBack = target.tab === "tracks" && activeDestination.tab === "tracks" && ["/jual", "/jual/estimasi"].includes(target.routeKey) && ["/jual", "/jual/estimasi"].includes(activeDestination.routeKey);
    if (target.tab === "tracks" && target.params?.track && !isSaleStepBack) {
      setTrackPreset((previous) => ({ track: target.params.track, farmerId: target.params.farmerId || null, nonce: previous.nonce + 1 }));
    }
    if (target.tab === "directories" && target.params?.section) setDirectorySection(target.params.section);
    setNavigationHistory((history) => history.slice(0, -1));
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [activeDestination, navigationHistory]);

  const handleNavigate = useCallback(
    (target, options = {}) => {
      const destination = resolveDestination(target, options, { currentUser, data, farmers: farmerRecords });
      if (destination.action === "back") {
        handleBack();
        return;
      }
      if (destination.action === "logout") {
        setCurrentUser(null);
        setActiveDestination({ tab: "login", routeKey: "/login", params: {}, hideBottomNav: true });
        setActiveTab("login");
        setHideBottomNav(true);
        setNavigationHistory([]);
        return;
      }
      if (destination.tab === "expired") setCurrentUser(null);

      const isSameDestination = destination.tab === activeTab && destination.routeKey === activeDestination.routeKey;
      if (options.replace) setNavigationHistory([]);
      else if (options.replaceCurrent) {
        setNavigationHistory((history) => {
          const previousDestinationIndex = history.map((item) => item.routeKey).lastIndexOf(destination.routeKey);
          return previousDestinationIndex >= 0 ? history.slice(0, previousDestinationIndex) : history;
        });
      } else if (!isSameDestination) setNavigationHistory((history) => [...history, activeDestination]);

      const shouldOpenFarmerRegistration = destination.tab === "farmers" && destination.params?.view === "registration";
      setHideBottomNav(Boolean(destination.hideBottomNav));
      setOpenFarmerRegistration(shouldOpenFarmerRegistration);
      if (shouldOpenFarmerRegistration) setFarmerRegistrationRequest((request) => request + 1);
      const isSaleStepNavigation = destination.tab === "tracks" && activeTab === "tracks" && ["/jual", "/jual/estimasi"].includes(activeDestination.routeKey) && ["/jual", "/jual/estimasi"].includes(destination.routeKey);
      if (destination.tab === "tracks" && (destination.params?.track || destination.params?.farmerId) && !isSaleStepNavigation) {
        setTrackPreset((prev) => ({
          track: destination.params.track || prev.track,
          farmerId: destination.params.farmerId || prev.farmerId || null,
          nonce: prev.nonce + 1,
        }));
      }
      if (destination.tab === "directories" && destination.params?.section) setDirectorySection(destination.params.section);
      setActiveDestination(destination);
      setActiveTab(destination.tab);
      window.scrollTo({ top: 0, behavior: "instant" });
    },
    [activeDestination, activeTab, currentUser, data, farmerRecords, handleBack],
  );

  const handleApiError = useCallback(
    (error, fallbackKind = "server") => {
      const message = String(error?.message || "").toLowerCase();
      const status = Number(error?.status || message.match(/http\s+(\d{3})/)?.[1] || 0);
      if (status === 401) {
        handleNavigate("state: sesi berakhir", { replace: true });
        return true;
      }
      if (status >= 500) {
        handleNavigate("/error/500", { replace: true });
        return true;
      }
      if (!navigator.onLine || error instanceof TypeError || /failed to fetch|network|fetch failed|timeout/.test(message)) {
        handleNavigate("state: offline", { replace: true });
        return true;
      }
      if (fallbackKind === "market") {
        handleNavigate("state: gagal harga", { replace: true });
        return true;
      }
      return false;
    },
    [handleNavigate],
  );

  const handleLogin = useCallback(
    async ({ email, password }) => {
      setIsLoggingIn(true);
      try {
        const result = await loginUser({ email, password });
        const user = result.data.user;
        setSource(result.source);
        setCurrentUser(user);
        setLoginError("");
        setActiveTab("dashboard");
        setActiveDestination(DEFAULT_DESTINATION);
        setHideBottomNav(false);
        setNavigationHistory([]);
        showToast(`Masuk sebagai ${user.name} (${user.roleLabel}).`);
      } catch (error) {
        setLoginError(error?.message || "Email atau kata sandi salah. Coba periksa kembali.");
      } finally {
        setIsLoggingIn(false);
      }
    },
    [showToast],
  );

  const handleRegister = useCallback(
    async (registration) => {
      const account = await registerUser(registration);
      const status = String(account.status || "").toUpperCase();
      if (status !== "PENDING") throw new Error("Pendaftaran berhasil tetapi status akun tidak valid.");
      setRegistrationStatus(status);
      handleNavigate("/daftar/menunggu");
      return account;
    },
    [handleNavigate],
  );

  const handleRefreshMarket = useCallback(async () => {
    setIsSyncing(true);
    try {
      const res = await refreshMarketData(currentUser?.name || "Penjadwal Otomatis");
      setSource(res.source);
      setData(res.data);
      if (res.fallbackKind === "expired") handleNavigate("state: sesi berakhir", { replace: true });
      else if (res.fallbackKind === "server") handleNavigate("/error/500", { replace: true });
      else if (res.fallbackKind === "offline") handleNavigate("state: offline", { replace: true });
      else if (res.fallbackReason) handleNavigate("state: gagal harga", { replace: true });
      else showToast("Data kurs mata uang diperbarui.");
    } catch (error) {
      handleApiError(error, "market");
    } finally {
      setIsSyncing(false);
    }
  }, [currentUser, handleApiError, handleNavigate, showToast]);

  const handleSaveManualPrice = useCallback(
    async ({ priceId, pricePerKg, sourceNote, details }) => {
      try {
        const res = await saveManualMarketPrice({
          priceId,
          pricePerKg,
          sourceNote,
          details,
          actor: currentUser,
        });
        setSource(res.source);
        setData(res.data);
        showToast("Harga lokal manual disimpan & dicatat di audit log.");
      } catch (error) {
        handleApiError(error);
        throw error;
      }
    },
    [currentUser, handleApiError, showToast],
  );

  const handleSaveBuyerRequirements = useCallback(
    async (buyerId, requirements) => {
      try {
        const result = await saveBuyerRequirements(buyerId, requirements, currentUser);
        setSource(result.source);
        setData(result.data);
        showToast("Kebutuhan pembeli berhasil disimpan.");
        handleNavigate("/pembeli");
      } catch (error) {
        showToast(error?.message || "Gagal menyimpan kebutuhan pembeli.", "danger");
      }
    },
    [currentUser, handleNavigate, showToast],
  );

  const handleCreateDirectoryRecord = useCallback(
    async (kind, payload) => {
      setIsBusy(true);
      try {
        const actions = { buyer: createBuyer, provider: createEquipmentProvider, equipment: createEquipment };
        const action = actions[kind];
        if (!action) throw new Error("Jenis data tidak dikenal.");
        const result = await action(payload, currentUser);
        syncSnapshot(result);
        showToast("Data berhasil disimpan ke database.");
        return result.saved;
      } catch (error) {
        showToast(error?.message || "Data gagal disimpan ke database.", "danger");
        throw error;
      } finally {
        setIsBusy(false);
      }
    },
    [currentUser, showToast, syncSnapshot],
  );

  const handleSaveCooperativeRules = useCallback(
    (rules) => {
      try {
        setData(saveCooperativeRules(rules));
        showToast("Aturan master data berhasil disimpan.");
      } catch (error) {
        showToast(error?.message || "Aturan belum dapat disimpan ke database.", "danger");
      }
    },
    [showToast],
  );

  const handleCreateFarmer = useCallback(
    async (payload) => {
      setIsBusy(true);
      try {
        const farmer = await createFarmer(payload, currentUser);
        setFarmerRecords((previous) => [farmer, ...previous]);
        setData(getSnapshot());
        showToast(`Petani baru ${farmer.name} berhasil didaftarkan.`);
        return farmer;
      } catch (error) {
        showToast(error?.message || "Gagal menambah petani.", "danger");
        return null;
      } finally {
        setIsBusy(false);
      }
    },
    [currentUser, showToast],
  );

  const handleUpdateFarmer = useCallback(
    async (farmerId, updates) => {
      setIsBusy(true);
      try {
        const result = await updateFarmer(farmerId, updates, currentUser);
        setFarmerRecords(result.data.farmers);
        setData(result.data);
        showToast("Data petani berhasil diperbarui.");
        return true;
      } catch (error) {
        showToast(error?.message || "Gagal memperbarui data petani.", "danger");
        return false;
      } finally {
        setIsBusy(false);
      }
    },
    [currentUser, showToast],
  );

  const handleSaveLandBlock = useCallback(
    async (farmerId, block) => {
      setIsBusy(true);
      try {
        const result = await saveFarmerLandBlock(farmerId, block, currentUser);
        setFarmerRecords(result.data.farmers);
        setData(result.data);
        showToast("Blok lahan berhasil disimpan.");
        return true;
      } catch (error) {
        showToast(error?.message || "Gagal menyimpan blok lahan.", "danger");
        return false;
      } finally {
        setIsBusy(false);
      }
    },
    [currentUser, showToast],
  );

  const handleRecommendPricing = useCallback(
    async ({ harvestLot, ...payload }) => {
      setIsBusy(true);
      let savedLot = null;
      try {
        savedLot = await createHarvestLot(harvestLot, currentUser);
        syncSnapshot({ source: "database" });
        const recommendation = await createPricingRecommendation(payload);
        return { ...recommendation, harvestLot: savedLot };
      } catch (error) {
        if (savedLot) {
          syncSnapshot({ source: "database" });
          error.message = `Lot panen sudah tersimpan di database, tetapi estimasi gagal: ${error.message}`;
          showToast(error.message, "danger");
        } else {
          handleApiError(error);
        }
        throw error;
      } finally {
        setIsBusy(false);
      }
    },
    [currentUser, handleApiError, showToast, syncSnapshot],
  );

  const handleCreateDraftA = useCallback(
    async (payload) => {
      setIsBusy(true);
      try {
        const result = await createDraftTrackA({ ...payload, actor: currentUser });
        syncSnapshot(result);
        showToast("Draf jual panen tersimpan ke database dan menunggu persetujuan.");
        handleNavigate(`/draf/${encodeURIComponent(result.data.id)}`);
      } catch (error) {
        syncSnapshot({ source: "database" });
        showToast(error?.message || "Gagal menyimpan draf ke database.", "danger");
        throw error;
      } finally {
        setIsBusy(false);
      }
    },
    [currentUser, handleNavigate, showToast, syncSnapshot],
  );

  const handleCreateDraftB = useCallback(
    async (payload) => {
      setIsBusy(true);
      try {
        const res = await createDraftTrackB({ ...payload, actor: currentUser });
        syncSnapshot(res);
        showToast("Draf sewa alat Jalur B dibuat! Menunggu persetujuan pengurus.");
        handleNavigate("/sewa/draf", { initialDraftId: res.data.id });
      } catch (error) {
        syncSnapshot({ source: "database" });
        showToast(error?.message || "Gagal menyimpan draf sewa ke database.", "danger");
        throw error;
      } finally {
        setIsBusy(false);
      }
    },
    [currentUser, syncSnapshot, showToast, handleNavigate],
  );

  const handleApproveDraft = useCallback(
    async (draftId, note) => {
      setIsBusy(true);
      try {
        const res = await decideDraft({
          draftId,
          status: "approved",
          note,
          actor: currentUser,
        });
        setSource(res.source);
        setData(res.data.snapshot);
        showToast("Rencana disetujui & dikunci. Draf pesan siap dikirim!");
        handleNavigate("/sukses", { draftId, track: res.data.snapshot.drafts.find((draft) => String(draft.id) === String(draftId))?.track || "A" });
      } catch (error) {
        handleApiError(error);
        throw error;
      } finally {
        setIsBusy(false);
      }
    },
    [currentUser, handleApiError, handleNavigate, showToast],
  );

  const handleRejectDraft = useCallback(
    async (draftId, reason) => {
      setIsBusy(true);
      try {
        const res = await decideDraft({
          draftId,
          status: "rejected",
          note: reason,
          actor: currentUser,
        });
        setSource(res.source);
        setData(res.data.snapshot);
        showToast("Draf ditolak dan alasan tercatat di audit log.", "danger");
      } finally {
        setIsBusy(false);
      }
    },
    [currentUser, showToast],
  );

  const handleReviseDraft = useCallback(
    async (draftId, updatedInputs, note) => {
      setIsBusy(true);
      try {
        const res = await reviseDraft({
          draftId,
          updatedInputs,
          note,
          actor: currentUser,
        });
        syncSnapshot(res);
        showToast(`Draf diperbarui ke versi v${res.data.version} & dihitung ulang.`);
      } finally {
        setIsBusy(false);
      }
    },
    [currentUser, syncSnapshot, showToast],
  );

  const handleRequeueDraft = useCallback(
    async (draftId) => {
      setIsBusy(true);
      try {
        const res = await decideDraft({
          draftId,
          status: "pending_approval",
          note: "Dikembalikan ke antrean untuk tinjau ulang pengurus.",
          actor: currentUser,
        });
        setSource(res.source);
        setData(res.data.snapshot);
        showToast("Draf dikembalikan ke daftar Menunggu.");
      } finally {
        setIsBusy(false);
      }
    },
    [currentUser, showToast],
  );

  const handleMarkSent = useCallback(
    async (draftId, recipient) => {
      setIsBusy(true);
      try {
        const res = await markMessageSent({
          draftId,
          recipient,
          actor: currentUser,
        });
        setSource(res.source);
        setData(res.data.snapshot);
        showToast(`Pengiriman pesan ke ${recipient} dicatat di audit log.`);
      } finally {
        setIsBusy(false);
      }
    },
    [currentUser, showToast],
  );

  const handleCopyText = useCallback(
    async (text, label) => {
      try {
        await navigator.clipboard.writeText(text);
        showToast(`${label} berhasil disalin.`, "neutral");
      } catch {
        showToast(`${label} siap disalin secara manual.`, "neutral");
      }
    },
    [showToast],
  );

  if (activeTab === "login") {
    return (
      <LoginPage
        route={activeDestination.routeKey}
        onNavigate={handleNavigate}
        onLogin={handleLogin}
        onRegister={handleRegister}
        registrationStatus={registrationStatus}
        isSubmitting={isLoggingIn}
        loginError={loginError}
        onClearLoginError={() => setLoginError("")}
      />
    );
  }

  if (activeTab === "loading-state") {
    return (
      <MobileFrame>
        <LoadingStatePage onNavigate={handleNavigate} />
      </MobileFrame>
    );
  }

  if (activeTab === "validation") {
    return (
      <MobileFrame>
        <ValidationStatePage onBack={handleBack} onNavigate={handleNavigate} />
      </MobileFrame>
    );
  }

  if (["error", "forbidden", "not-found", "empty", "expired", "success"].includes(activeTab)) {
    const conditionKind = activeTab === "error" ? activeDestination.params?.errorKind || "offline" : activeTab === "not-found" ? "notFound" : activeTab;
    return (
      <MobileFrame>
        <ConditionPage kind={conditionKind} requestedRoute={activeTab === "success" ? activeDestination.params : activeDestination.params?.requestedRoute} onNavigate={handleNavigate} onBack={handleBack} onRetry={handleRefreshMarket} />
      </MobileFrame>
    );
  }

  if (loading || !data) {
    return (
      <MobileFrame>
        <LoadingStatePage onNavigate={handleNavigate} />
      </MobileFrame>
    );
  }

  return (
    <MobileFrame bottomNav={hideBottomNav ? null : <BottomNav activeTab={activeTab} onChangeTab={handleNavigate} />} flushBottom={hideBottomNav}>
      {toast && (
        <div className="fixed left-1/2 top-16 z-60 w-[calc(100%-2rem)] max-w-104 -translate-x-1/2">
          <Toast key={toast.id} message={toast.message} tone={toast.tone} onClose={() => setToast(null)} />
        </div>
      )}

      {activeTab === "confirmation" && (
        <ConfirmationConditionModal
          draft={data.drafts.find((draft) => String(draft.id) === String(activeDestination.params?.draftId)) || data.drafts.find((draft) => draft.status === "pending_approval") || data.drafts[0]}
          onClose={() => {
            const draft = data.drafts.find((item) => String(item.id) === String(activeDestination.params?.draftId)) || data.drafts.find((item) => item.status === "pending_approval") || data.drafts[0];
            handleNavigate(draft ? `/draf/${encodeURIComponent(draft.id)}` : "/draf", { replace: true });
          }}
          onConfirm={async () => {
            const draft = data.drafts.find((item) => String(item.id) === String(activeDestination.params?.draftId)) || data.drafts.find((item) => item.status === "pending_approval") || data.drafts[0];
            if (!draft) return handleNavigate("/draf");
            try {
              await handleApproveDraft(draft.id, "Disetujui melalui dialog konfirmasi.");
            } catch {
              // Error routing is handled by handleApproveDraft.
            }
          }}
        />
      )}

      <div className="screen-transition">
        {activeTab === "dashboard" && (
          <DashboardPage
            user={currentUser}
            cooperativeProfile={data.cooperativeProfile}
            farmersCount={data.farmers.length}
            drafts={data.drafts}
            marketPrices={data.marketPrices}
            exchangeRates={data.exchangeRates}
            onNavigate={handleNavigate}
            onRefreshMarket={handleRefreshMarket}
            onSaveManualPrice={handleSaveManualPrice}
            isSyncing={isSyncing}
            source={source}
          />
        )}

        {activeTab === "summary" && <SummaryPage data={data} onNavigate={handleNavigate} />}

        {activeTab === "farmers" && (
          <FarmersPage
            key={`${activeDestination.routeKey}-${openFarmerRegistration ? "farmer-registration" : "farmer-list"}-${farmerRegistrationRequest}`}
            farmers={farmerRecords}
            onCreateFarmer={handleCreateFarmer}
            onUpdateFarmer={handleUpdateFarmer}
            onSaveLandBlock={handleSaveLandBlock}
            openRegistration={openFarmerRegistration}
            initialFarmerId={activeDestination.params?.farmerId}
            initialProfileScreen={activeDestination.params?.view}
            initialBlockId={activeDestination.params?.blockId}
            onNavigate={handleNavigate}
            onBackFromRoute={/^\/petani\/[^/]+(?:\/(?:ubah|blok))?$/.test(activeDestination.routeKey) || activeDestination.routeKey === "/petani/baru" ? handleBack : undefined}
            onSubpageChange={setHideBottomNav}
            onStartTrack={(track, farmerId) => handleNavigate("tracks", { track, farmerId })}
            isSaving={isBusy}
          />
        )}

        {activeTab === "tracks" && (
          <TracksPage
            key={trackPreset.nonce}
            initialTrack={trackPreset.track}
            initialFarmerId={trackPreset.farmerId}
            saleStep={activeDestination.routeKey === "/jual/estimasi" ? "estimate" : "input"}
            farmers={farmerRecords}
            marketPrices={data.marketPrices}
            weatherForecast={data.weatherForecast}
            buyers={data.buyers}
            equipmentCatalog={data.equipmentCatalog}
            equipmentProviders={data.equipmentProviders}
            coopRules={data.coopRules}
            onCreateDraftB={handleCreateDraftB}
            onCreateDraftA={handleCreateDraftA}
            onRecommend={handleRecommendPricing}
            onSaveManualPrice={handleSaveManualPrice}
            onNavigate={handleNavigate}
            isSubmitting={isBusy}
          />
        )}

        {activeTab === "approval" && (
          <ApprovalPage
            key={activeDestination.routeKey}
            draftRecords={data.drafts}
            drafts={data.drafts}
            equipmentCatalog={data.equipmentCatalog}
            onApproveDraft={handleApproveDraft}
            onRejectDraft={handleRejectDraft}
            onReviseDraft={handleReviseDraft}
            onRequeueDraft={handleRequeueDraft}
            onMarkSent={handleMarkSent}
            onNavigate={handleNavigate}
            onCopyText={handleCopyText}
            isBusy={isBusy}
            initialDraftId={activeDestination.params?.initialDraftId}
            initialMode={activeDestination.params?.initialMode}
            initialStatusFilter={activeDestination.params?.initialStatusFilter}
            initialTrackFilter={activeDestination.params?.initialTrackFilter}
            autoOpenTrack={activeDestination.params?.autoOpenTrack}
            autoOpenStatus={activeDestination.params?.autoOpenStatus}
            routeTitle={activeDestination.params?.routeTitle}
            onBack={handleBack}
          />
        )}

        {activeTab === "admin-users" && String(currentUser?.role || "").toUpperCase() === "ADMIN" && (
          <AdminUsersPage
            key={activeDestination.routeKey}
            routeKey={activeDestination.routeKey}
            coopRules={data.coopRules}
            marketPrices={data.marketPrices}
            onSaveRules={handleSaveCooperativeRules}
            onNavigate={handleNavigate}
            onBack={handleBack}
          />
        )}

        {activeTab === "audit" && <AuditLogPage auditLogs={data.auditLogs} onBack={handleBack} />}

        {activeTab === "prices" && (
          <PricesPage
            key={activeDestination.routeKey}
            marketPrices={data.marketPrices}
            exchangeRates={data.exchangeRates}
            onSaveManualPrice={handleSaveManualPrice}
            onNavigate={handleNavigate}
            onRefreshMarket={handleRefreshMarket}
            isSyncing={isSyncing}
            source={source}
            manualInput={activeDestination.routeKey === "/harga/input"}
            selectedPriceId={activeDestination.params?.priceId}
            onBack={handleBack}
          />
        )}

        {activeTab === "more" && <MoreMenuPage user={currentUser} onNavigate={handleNavigate} />}

        {activeTab === "directories" && (
          <DirectoriesPage
            key={activeDestination.routeKey}
            initialSection={directorySection}
            equipmentId={activeDestination.params?.equipmentId}
            buyerId={activeDestination.params?.buyerId}
            buyers={data.buyers}
            equipmentProviders={data.equipmentProviders}
            equipmentCatalog={data.equipmentCatalog}
            rentalSchedules={data.rentalSchedules}
            onNavigate={handleNavigate}
            onSaveBuyerRequirements={handleSaveBuyerRequirements}
            onCreateBuyer={(payload) => handleCreateDirectoryRecord("buyer", payload)}
            onCreateProvider={(payload) => handleCreateDirectoryRecord("provider", payload)}
            onCreateEquipment={(payload) => handleCreateDirectoryRecord("equipment", payload)}
            onBack={handleBack}
          />
        )}

        {activeTab === "invoices" && (
          <InvoicesPage drafts={data.drafts} routeKey={activeDestination.routeKey} invoiceId={activeDestination.params?.invoiceId} invoiceType={activeDestination.params?.invoiceType} onNavigate={handleNavigate} onBack={handleBack} />
        )}

        {activeTab === "reports" && <ReportsPage drafts={data.drafts} farmersCount={data.farmers.length} auditLogs={data.auditLogs} onNavigate={handleNavigate} onBack={handleBack} />}

        {activeTab === "account" && (
          <AccountPage
            user={currentUser}
            cooperativeProfile={data.cooperativeProfile}
            onLogout={() => {
              setCurrentUser(null);
              setActiveTab("login");
              setActiveDestination({ tab: "login", routeKey: "/login", params: {}, hideBottomNav: true });
              setHideBottomNav(true);
              setNavigationHistory([]);
            }}
            onChangePassword={() => {
              throw new Error("Backend belum menyediakan endpoint ubah kata sandi. Kata sandi tidak diubah.");
            }}
            onBack={handleBack}
          />
        )}

        {activeTab === "news" && <NewsPage marketPrices={data.marketPrices} weatherForecast={data.weatherForecast} equipmentCatalog={data.equipmentCatalog} onBack={handleBack} />}
      </div>
    </MobileFrame>
  );
}
