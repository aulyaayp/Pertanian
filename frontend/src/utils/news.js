const NEWS_DATE_FIELDS = ["updatedAt", "updated_at", "updated", "pubDate", "publishedAt", "published_at", "date"];

export function getNewsDateValue(item) {
  return NEWS_DATE_FIELDS.map((field) => item?.[field]).find(Boolean) || "";
}

export function formatNewsByline(item) {
  const dateValue = getNewsDateValue(item);
  const date = new Date(dateValue);
  const formattedDate = Number.isNaN(date.getTime())
    ? "Tanggal tidak tersedia"
    : new Intl.DateTimeFormat("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "Asia/Jakarta",
      }).format(date);
  const source = item?.isMockFallback ? "Berita contoh" : item?.author || item?.source || "Google News";

  return `${source} · ${formattedDate}`;
}
