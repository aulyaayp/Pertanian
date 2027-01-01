import { useCallback, useEffect, useState } from "react";
import MobileFrame from "./components/MobileFrame.jsx";
import BottomNav from "./components/BottomNav.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";
import FarmersPage from "./pages/FarmersPage.jsx";
import TracksPage from "./pages/TracksPage.jsx";
import ApprovalPage from "./pages/ApprovalPage.jsx";
import AdminUsersPage from "./pages/AdminUsersPage.jsx";
import AuditLogPage from "./pages/AuditLogPage.jsx";
import { AccountPage, DirectoriesPage, InvoicesPage, MoreMenuPage, NewsPage, PricesPage, ReportsPage } from "./pages/ReferencePages.jsx";
import { CheckCircleIcon, XCircleIcon } from "./components/Icons.jsx";
import {
  createDraftTrackA,
  createDraftTrackB,
  createFarmer,
  decideDraft,
  fetchAppBootstrap,
  getSnapshot,
  loginUser,
  markMessageSent,
  refreshMarketData,
  reviseDraft,
  saveFarmerLandBlock,
  saveManualMarketPrice,
  updateFarmer,
} from "./services/api.js";

export default function App() {
  const [data, setData] = useState(null);
  const [source, setSource] = useState("mock");
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const [activeTab, setActiveTab] = useState("dashboard");
  const [hideBottomNav, setHideBottomNav] = useState(false);
  const [navigationHistory, setNavigationHistory] = useState(["dashboard"]);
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
      setSource(result.source);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const syncSnapshot = useCallback((fallbackResult) => {
    if (fallbackResult?.source) setSource(fallbackResult.source);
    setData(getSnapshot());
  }, []);

  const handleNavigate = useCallback(
    (tab, options = {}) => {
      setHideBottomNav(false);
      if (tab !== activeTab) setNavigationHistory((history) => [...history, activeTab]);
      if (tab === "tracks" && (options.track || options.farmerId)) {
        setTrackPreset((prev) => ({
          track: options.track || prev.track,
          farmerId: options.farmerId || null,
          nonce: prev.nonce + 1,
        }));
      }
      if (tab === "directories" && options.section) setDirectorySection(options.section);
      setActiveTab(tab);
      window.scrollTo({ top: 0, behavior: "instant" });
    },
    [activeTab],
  );

  const handleBack = useCallback(() => {
    const targetTab = navigationHistory[navigationHistory.length - 1] || "more";
    setActiveTab(targetTab);
    setNavigationHistory((history) => (history.length > 1 ? history.slice(0, -1) : history));
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [navigationHistory]);

  const handleLogin = useCallback(
    async ({ email, password }) => {
      setIsLoggingIn(true);
      try {
        const res = await loginUser({ email, password });
        setSource(res.source);
        setCurrentUser(res.data.user);
        setActiveTab("dashboard");
        setNavigationHistory(["dashboard"]);
        showToast(`Masuk sebagai ${res.data.user.name} (${res.data.user.roleLabel}).`);
      } finally {
        setIsLoggingIn(false);
      }
    },
    [showToast],
  );

  const handleRefreshMarket = useCallback(async () => {
    setIsSyncing(true);
    try {
      const res = await refreshMarketData(currentUser?.name || "Penjadwal Otomatis");
      setSource(res.source);
      setData(res.data);
      showToast("Data kurs mata uang diperbarui.");
    } finally {
      setIsSyncing(false);
    }
  }, [currentUser, showToast]);

  const handleSaveManualPrice = useCallback(
    async ({ priceId, pricePerKg, sourceNote }) => {
      const res = await saveManualMarketPrice({
        priceId,
        pricePerKg,
        sourceNote,
        actor: currentUser,
      });
      setSource(res.source);
      setData(res.data);
      showToast("Harga lokal manual disimpan & dicatat di audit log.");
    },
    [currentUser, showToast],
  );

  const handleCreateFarmer = useCallback(
    async (payload) => {
      setIsBusy(true);
      try {
        const res = await createFarmer(payload, currentUser);
        syncSnapshot(res);
        showToast(`Petani baru ${res.data.name} berhasil didaftarkan.`);
        return res.data;
      } catch (error) {
        showToast(error?.message || "Gagal menambah petani.", "danger");
        return null;
      } finally {
        setIsBusy(false);
      }
    },
    [currentUser, syncSnapshot, showToast],
  );

  const handleUpdateFarmer = useCallback(
    async (farmerId, updates) => {
      setIsBusy(true);
      try {
        const res = await updateFarmer(farmerId, updates, currentUser);
        syncSnapshot(res);
        showToast("Data petani berhasil diperbarui.");
        return true;
      } catch (error) {
        showToast(error?.message || "Gagal memperbarui data petani.", "danger");
        return false;
      } finally {
        setIsBusy(false);
      }
    },
    [currentUser, syncSnapshot, showToast],
  );

  const handleSaveLandBlock = useCallback(
    async (farmerId, block) => {
      setIsBusy(true);
      try {
        const res = await saveFarmerLandBlock(farmerId, block, currentUser);
        syncSnapshot(res);
        showToast("Blok lahan berhasil disimpan.");
        return true;
      } catch (error) {
        showToast(error?.message || "Gagal menyimpan blok lahan.", "danger");
        return false;
      } finally {
        setIsBusy(false);
      }
    },
    [currentUser, syncSnapshot, showToast],
  );

  const handleCreateDraftA = useCallback(
    async (payload) => {
      setIsBusy(true);
      try {
        const res = await createDraftTrackA({ ...payload, actor: currentUser });
        syncSnapshot(res);
        showToast("Draf penawaran Jalur A dibuat! Menunggu persetujuan pengurus.");
        handleNavigate("approval");
      } finally {
        setIsBusy(false);
      }
    },
    [currentUser, syncSnapshot, showToast, handleNavigate],
  );

  const handleCreateDraftB = useCallback(
    async (payload) => {
      setIsBusy(true);
      try {
        const res = await createDraftTrackB({ ...payload, actor: currentUser });
        syncSnapshot(res);
        showToast("Draf sewa alat Jalur B dibuat! Menunggu persetujuan pengurus.");
        handleNavigate("approval");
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
      } finally {
        setIsBusy(false);
      }
    },
    [currentUser, showToast],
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
        showToast(`${label} berhasil disalin.`);
      } catch {
        showToast(`${label} siap disalin secara manual.`);
      }
    },
    [showToast],
  );

  if (loading || !data) {
    return (
      <MobileFrame>
        <div className="space-y-4 animate-pulse pt-4" aria-label="Memuat aplikasi...">
          <div className="h-44 rounded-2xl bg-slate-200" />
          <div className="grid grid-cols-3 gap-2">
            <div className="h-24 rounded-2xl bg-slate-200" />
            <div className="h-24 rounded-2xl bg-slate-200" />
            <div className="h-24 rounded-2xl bg-slate-200" />
          </div>
          <div className="h-48 rounded-2xl bg-slate-200" />
        </div>
      </MobileFrame>
    );
  }

  if (!currentUser) {
    return <LoginPage onLogin={handleLogin} isSubmitting={isLoggingIn} />;
  }

  return (
    <MobileFrame bottomNav={hideBottomNav ? null : <BottomNav activeTab={activeTab} onChangeTab={handleNavigate} />} flushBottom={hideBottomNav}>
      {/* Toast notifikasi */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed top-16 left-1/2 -translate-x-1/2 z-[60] w-[calc(100%-2rem)] max-w-[416px] rounded-xl px-3.5 py-2.5 shadow-lg flex items-center gap-2 text-xs font-semibold ${
            toast.tone === "danger" ? "bg-rose-700 text-white" : "bg-emerald-800 text-white"
          }`}
        >
          {toast.tone === "danger" ? <XCircleIcon className="w-4 h-4 shrink-0" /> : <CheckCircleIcon className="w-4 h-4 shrink-0" />}
          <span className="line-clamp-2">{toast.message}</span>
        </div>
      )}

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

      {activeTab === "farmers" && (
        <FarmersPage
          farmers={data.farmers}
          onCreateFarmer={handleCreateFarmer}
          onUpdateFarmer={handleUpdateFarmer}
          onSaveLandBlock={handleSaveLandBlock}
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
          farmers={data.farmers}
          marketPrices={data.marketPrices}
          weatherForecast={data.weatherForecast}
          buyers={data.buyers}
          equipmentCatalog={data.equipmentCatalog}
          equipmentProviders={data.equipmentProviders}
          coopRules={data.coopRules}
          onCreateDraftA={handleCreateDraftA}
          onCreateDraftB={handleCreateDraftB}
          isSubmitting={isBusy}
        />
      )}

      {activeTab === "approval" && (
        <ApprovalPage
          drafts={data.drafts}
          equipmentCatalog={data.equipmentCatalog}
          onApprove={handleApproveDraft}
          onReject={handleRejectDraft}
          onRevise={handleReviseDraft}
          onRequeue={handleRequeueDraft}
          onMarkSent={handleMarkSent}
          onCopyText={handleCopyText}
          isBusy={isBusy}
          onBack={handleBack}
        />
      )}

      {activeTab === "admin-users" && String(currentUser?.role || "").toUpperCase() === "ADMIN" && <AdminUsersPage onBack={handleBack} />}

      {activeTab === "audit" && <AuditLogPage auditLogs={data.auditLogs} onBack={handleBack} />}

      {activeTab === "prices" && <PricesPage marketPrices={data.marketPrices} onSaveManualPrice={handleSaveManualPrice} onRefreshMarket={handleRefreshMarket} isSyncing={isSyncing} source={source} onBack={handleBack} />}

      {activeTab === "more" && <MoreMenuPage user={currentUser} onNavigate={handleNavigate} />}

      {activeTab === "directories" && (
        <DirectoriesPage key={directorySection} initialSection={directorySection} buyers={data.buyers} equipmentProviders={data.equipmentProviders} equipmentCatalog={data.equipmentCatalog} onBack={handleBack} />
      )}

      {activeTab === "invoices" && <InvoicesPage drafts={data.drafts} onNavigate={handleNavigate} onBack={handleBack} />}

      {activeTab === "reports" && <ReportsPage drafts={data.drafts} farmersCount={data.farmers.length} auditLogs={data.auditLogs} onNavigate={handleNavigate} onBack={handleBack} />}

      {activeTab === "account" && <AccountPage user={currentUser} cooperativeProfile={data.cooperativeProfile} onLogout={() => setCurrentUser(null)} onBack={handleBack} />}

      {activeTab === "news" && <NewsPage marketPrices={data.marketPrices} weatherForecast={data.weatherForecast} equipmentCatalog={data.equipmentCatalog} onBack={handleBack} />}
    </MobileFrame>
  );
}
