import { formatIdr, formatKg, formatShortDate } from './formatters.js';

/**
 * Perhitungan deterministik untuk Jalur A (Jual Panen).
 * Digunakan saat menyusun draf baru maupun saat pengurus merevisi angka.
 */
export function calculateTrackA({
  inputs,
  farmer,
  buyer,
  marketPrice,
  coopFeePctDefault = 3.5,
}) {
  const netWeightKg = Math.max(0, Number(inputs.netWeightKg) || 0);
  const shrinkagePct = Math.max(0, Number(inputs.shrinkagePct) || 0);
  const coopFeePct =
    inputs.coopFeePct !== undefined && inputs.coopFeePct !== ''
      ? Math.max(0, Number(inputs.coopFeePct))
      : coopFeePctDefault;

  const productionCostIdr = Math.max(0, Number(inputs.productionCostIdr) || 0);
  const transportCostIdr = Math.max(0, Number(inputs.transportCostIdr) || 0);
  const sortingCostIdr = Math.max(0, Number(inputs.sortingCostIdr) || 0);
  const packagingCostIdr = Math.max(0, Number(inputs.packagingCostIdr) || 0);
  const shelfLifeDays = Math.max(0, Number(inputs.shelfLifeDays) || 0);

  const targetPricePerKg = Math.max(
    0,
    Number(inputs.referencePricePerKg) || marketPrice?.pricePerKg || 0,
  );

  const shrinkageKg = Number(((netWeightKg * shrinkagePct) / 100).toFixed(2));
  const sellableWeightKg = Math.max(0, Number((netWeightKg - shrinkageKg).toFixed(2)));

  const grossRevenueIdr = Math.round(sellableWeightKg * targetPricePerKg);
  const coopFeeIdr = Math.round((grossRevenueIdr * coopFeePct) / 100);
  const operationalCostsIdr =
    transportCostIdr + sortingCostIdr + packagingCostIdr + coopFeeIdr;
  const totalCostsIdr = productionCostIdr + operationalCostsIdr;
  const breakEvenPricePerKg =
    sellableWeightKg > 0 ? Math.ceil(totalCostsIdr / sellableWeightKg) : 0;
  const netIncomeIdr = grossRevenueIdr - operationalCostsIdr;
  const farmerProfitIdr = grossRevenueIdr - totalCostsIdr;

  const warnings = [];
  if (inputs.manualPriceUsed) {
    warnings.push(
      `Harga lokal dimasukkan secara manual (${inputs.manualPriceSource || 'survei lapangan'}).`,
    );
  } else if (marketPrice?.isStale) {
    warnings.push(
      `Data harga ${marketPrice.source} sudah kedaluwarsa (> 48 jam). Disarankan cek atau input harga manual.`,
    );
  }

  if (shelfLifeDays > 0 && shelfLifeDays <= 7) {
    warnings.push(
      `Sisa umur simpan hanya ${shelfLifeDays} hari — prioritaskan pembeli dengan pickup cepat.`,
    );
  }

  if (targetPricePerKg > 0 && breakEvenPricePerKg > targetPricePerKg) {
    warnings.push(
      `Harga target (${formatIdr(targetPricePerKg)}/kg) berada di bawah titik impas (${formatIdr(breakEvenPricePerKg)}/kg).`,
    );
  }

  let matchStatus = 'perlu_cek';
  let matchNote = 'Belum ada pembeli yang dipilih.';
  if (buyer) {
    const gradeOk = buyer.acceptedGrades.includes(inputs.grade);
    const volumeOk =
      netWeightKg >= buyer.minVolumeKg && netWeightKg <= buyer.maxVolumeKg;
    const priceOk = targetPricePerKg <= buyer.maxPricePerKg;

    if (gradeOk && volumeOk && priceOk) {
      matchStatus = 'cocok';
      matchNote = `Cocok: volume ${formatKg(netWeightKg)} masuk rentang ${formatKg(buyer.minVolumeKg)}–${formatKg(buyer.maxVolumeKg)}, tempo bayar ${buyer.paymentTermDays} hari.`;
    } else {
      const issues = [];
      if (!gradeOk) issues.push(`mutu ${inputs.grade} di luar standar (${buyer.acceptedGrades.join('/')})`);
      if (!volumeOk) issues.push(`volume di luar kuota ${formatKg(buyer.minVolumeKg)}–${formatKg(buyer.maxVolumeKg)}`);
      if (!priceOk) issues.push(`harga target melebihi batas pembeli (${formatIdr(buyer.maxPricePerKg)}/kg)`);
      matchStatus = 'peringatan';
      matchNote = `Perlu negosiasi: ${issues.join('; ')}.`;
      warnings.push(`Kecocokan pembeli terbatas — ${issues.join(', ')}.`);
    }
  } else {
    warnings.push('Pembeli belum cocok atau tidak tersedia; cari alternatif pembeli lain.');
  }

  const confidence = Math.max(
    55,
    Math.min(
      95,
      90 - (marketPrice?.isStale ? 12 : 0) - (matchStatus !== 'cocok' ? 14 : 0) - (shelfLifeDays <= 7 ? 5 : 0),
    ),
  );

  const summaryForFarmer = `${farmer?.name || 'Bapak/Ibu Petani'}, estimasi jual bersih ${inputs.commodity} ${formatKg(netWeightKg)} (setelah susut ${shrinkagePct}% = ${String(sellableWeightKg).replace('.', ',')} kg) pada harga ${formatIdr(targetPricePerKg)}/kg adalah ${formatIdr(netIncomeIdr)} (estimasi untung bersih ${formatIdr(farmerProfitIdr)}).`;

  const messageDraft = buyer
    ? `Yth. ${buyer.name},\nKoperasi Tani Nusantara Sejahtera menawarkan ${String(sellableWeightKg).replace('.', ',')} kg bersih ${inputs.commodity} ${inputs.grade} (panen ${formatShortDate(inputs.harvestDate)}) dengan harga target ${formatIdr(targetPricePerKg)}/kg, batas simpan ${shelfLifeDays} hari, tempo pembayaran ${buyer.paymentTermDays} hari. Mohon konfirmasi jadwal pickup (${buyer.pickupSchedule}).\nTerima kasih.`
    : `Draf penawaran ${inputs.commodity} ${inputs.grade} (${String(sellableWeightKg).replace('.', ',')} kg bersih) — harga target ${formatIdr(targetPricePerKg)}/kg. Belum ada pembeli tertaut.`;

  return {
    calculation: {
      sellableWeightKg,
      shrinkageKg,
      grossRevenueIdr,
      coopFeeIdr,
      totalCostsIdr,
      breakEvenPricePerKg,
      targetPricePerKg,
      netIncomeIdr,
      farmerProfitIdr,
    },
    warnings,
    confidence,
    matchedEntity: buyer
      ? {
          id: buyer.id,
          name: buyer.name,
          phone: buyer.phone,
          matchStatus,
          matchNote,
        }
      : {
          id: null,
          name: 'Belum Ada Pembeli Cocok',
          phone: '-',
          matchStatus: 'peringatan',
          matchNote,
        },
    summaryForFarmer,
    messageDraft,
  };
}

/**
 * Perhitungan deterministik untuk Jalur B (Sewa Alat).
 */
export function calculateTrackB({
  inputs,
  farmer,
  equipment,
  provider,
  weatherDays = [],
}) {
  const durationDays = Math.max(1, Number(inputs.durationDays) || 1);
  const areaHa = Math.max(0.1, Number(inputs.areaHa) || 1);
  const needOperator = Boolean(inputs.needOperator);
  const includeFuel = Boolean(inputs.includeFuel);
  const includeDelivery = Boolean(inputs.includeDelivery);

  const unitMultiplier = equipment?.billingUnit === 'ha' ? areaHa : durationDays;
  const rentalBaseIdr = Math.round((equipment?.baseRateIdr || 0) * unitMultiplier);
  const operatorFeeIdr = needOperator
    ? Math.round((equipment?.operatorFeePerDayIdr || 0) * durationDays)
    : 0;
  const fuelCostIdr = includeFuel
    ? Math.round((equipment?.fuelEstimatePerUnitIdr || 0) * unitMultiplier)
    : 0;
  const deliveryFeeIdr = includeDelivery ? equipment?.deliveryFeeIdr || 0 : 0;
  const totalCostIdr =
    rentalBaseIdr + operatorFeeIdr + fuelCostIdr + deliveryFeeIdr;
  const downPaymentPct = equipment?.downPaymentPct || 25;
  const downPaymentIdr = Math.round((totalCostIdr * downPaymentPct) / 100);
  const remainingPaymentIdr = totalCostIdr - downPaymentIdr;

  // Cek bentrok tanggal kalender alat
  const requestedDates = [];
  if (inputs.startDate) {
    const start = new Date(`${inputs.startDate}T00:00:00`);
    if (!Number.isNaN(start.getTime())) {
      for (let i = 0; i < durationDays; i += 1) {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        requestedDates.push(d.toISOString().slice(0, 10));
      }
    }
  }

  const conflictingDates = requestedDates.filter((d) =>
    equipment?.bookedDates?.includes(d),
  );
  const isAvailable = conflictingDates.length === 0;

  const warnings = [];
  if (!isAvailable) {
    warnings.push(
      `Alat tidak tersedia pada tanggal ${conflictingDates.map((d) => formatShortDate(d)).join(', ')}. Ubah jadwal atau pilih penyedia lain.`,
    );
  }

  const rainyDay = weatherDays.find(
    (day) => requestedDates.includes(day.date) && day.rainChancePct >= 60,
  );
  if (rainyDay) {
    warnings.push(
      `BMKG memprakirakan ${rainyDay.condition} (${rainyDay.rainChancePct}%) pada ${formatShortDate(rainyDay.date)} — ${rainyDay.advisory}.`,
    );
  }

  const confidence = isAvailable ? (rainyDay ? 86 : 93) : 62;

  const summaryForFarmer = `${farmer?.name || 'Bapak/Ibu Petani'}, draf sewa ${equipment?.name || 'Alat Pertanian'} mulai ${formatShortDate(inputs.startDate)} (${durationDays} hari, ${String(areaHa).replace('.', ',')} ha) dengan total biaya ${formatIdr(totalCostIdr)} (uang muka ${downPaymentPct}% = ${formatIdr(downPaymentIdr)}).`;

  const messageDraft = `Yth. ${provider?.name || equipment?.providerName || 'Penyedia Alat'},\nKami mengajukan sewa ${equipment?.name || 'Alat Pertanian'} untuk ${farmer?.name || 'Anggota Koperasi'} di ${inputs.location || farmer?.region || 'lokasi lahan'} mulai ${formatShortDate(inputs.startDate)} selama ${durationDays} hari (${String(areaHa).replace('.', ',')} ha).${needOperator ? ' Termasuk operator.' : ''}${includeFuel ? ' Termasuk BBM.' : ''}${includeDelivery ? ' Termasuk antar-jemput.' : ''} Estimasi total ${formatIdr(totalCostIdr)} (DP ${formatIdr(downPaymentIdr)}). Mohon konfirmasi ulang ketersediaan jadwal.\nTerima kasih.`;

  return {
    calculation: {
      availabilityStatus: isAvailable ? 'tersedia' : 'bentrok',
      conflictingDates,
      rentalBaseIdr,
      operatorFeeIdr,
      fuelCostIdr,
      deliveryFeeIdr,
      totalCostIdr,
      downPaymentPct,
      downPaymentIdr,
      remainingPaymentIdr,
    },
    warnings,
    confidence,
    matchedEntity: {
      id: provider?.id || equipment?.providerId || null,
      name: provider?.name || equipment?.providerName || 'Penyedia Alat',
      phone: provider?.phone || '-',
      matchStatus: isAvailable ? 'tersedia' : 'bentrok',
      matchNote: isAvailable
        ? `Jadwal tersedia mulai ${formatShortDate(inputs.startDate)} (${durationDays} hari).`
        : `Bentrok pada ${conflictingDates.map((d) => formatShortDate(d)).join(', ')}.`,
    },
    summaryForFarmer,
    messageDraft,
  };
}
