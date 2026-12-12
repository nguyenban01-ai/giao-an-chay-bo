/* ==========================================================================
   js/planner.js — Bộ máy sinh giáo án chạy bộ cá nhân hóa 4 Trụ Cột
   Hỗ trợ Người mới (Run-Walk <=10%/tuần) & Phân kỳ 3 giai đoạn (Base/Deload -> Build/Peak -> Taper)
   ========================================================================== */

window.AppPlanner = (function () {
  const DOW_SHORT = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
  const DOW_FULL = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];

  function parseISODate(iso) {
    const parts = iso.split('-').map(Number);
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }

  function formatISODate(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function formatVNDate(iso) {
    const parts = iso.split('-');
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }

  function formatVNShort(iso) {
    const parts = iso.split('-');
    return `${parts[2]}/${parts[1]}`;
  }

  function addDays(date, n) {
    const copy = new Date(date.getTime());
    copy.setDate(copy.getDate() + n);
    return copy;
  }

  function diffDays(startISO, endISO) {
    const a = parseISODate(startISO);
    const b = parseISODate(endISO);
    return Math.round((b.getTime() - a.getTime()) / 86400000);
  }

  // Luôn trả về khoảng nhịp tim cụ thể theo bpm (không chỉ ghi Zone trừu tượng)
  function computeBpm(easyHr) {
    const hr = Math.max(110, Math.min(165, Number(easyHr) || 135));
    return {
      easyBase: hr,
      recovery: `< ${hr - 10} bpm`,
      easy: `${hr - 10}–${hr} bpm`,
      steady: `${hr + 10}–${hr + 20} bpm`,
      hillSprint: `${hr + 25}–${hr + 35} bpm`
    };
  }

  function formatDuration(mins) {
    const m = Math.round(mins);
    if (m < 60) return `${m} phút`;
    const h = Math.floor(m / 60);
    const rem = m % 60;
    return rem === 0 ? `${h} giờ` : `${h} giờ ${rem} phút`;
  }

  // Tính số tuần chính xác từ ngày bắt đầu đến ngày thi đấu
  function calculateTotalWeeks(startISO, raceISO) {
    const days = diffDays(startISO, raceISO);
    if (days <= 7) return 1;
    // Nếu vừa tròn bội số 7 (vd 56 ngày -> 8 tuần, 91 ngày -> 13 tuần)
    return Math.max(1, Math.ceil(days / 7));
  }

  // Xác định giai đoạn của từng tuần (1-indexed)
  function getWeekPhase(weekNum, totalWeeks, level) {
    if (level === 'beginner') {
      if (weekNum === totalWeeks && totalWeeks >= 4) {
        return { id: 'taper', label: 'Giảm tải về đích (Taper)', isDeload: false, loadFactor: 0.72 };
      }
      if (totalWeeks >= 8 && weekNum % 4 === 0 && weekNum < totalWeeks) {
        return { id: 'deload', label: 'Giảm tải hồi phục (Deload)', isDeload: true, loadFactor: 0.82 };
      }
      if (weekNum <= Math.ceil(totalWeeks * 0.5)) {
        return { id: 'base', label: 'Làm quen & Xây nền', isDeload: false, loadFactor: 1.0 };
      }
      return { id: 'build', label: 'Tăng bền vững (<=10%/tuần)', isDeload: false, loadFactor: 1.0 };
    }

    // Trung cấp / Chuyên sâu / Ultra Trail: 3 giai đoạn rõ ràng
    const taperWeeks = totalWeeks >= 12 ? 3 : totalWeeks >= 6 ? 2 : 1;
    const taperStart = totalWeeks - taperWeeks + 1;
    const baseEnd = Math.max(2, Math.floor((totalWeeks - taperWeeks) * 0.58));

    if (weekNum >= taperStart) {
      const idxInTaper = weekNum - taperStart; // 0, 1, 2
      const factors = taperWeeks === 3 ? [0.75, 0.55, 0.35] : taperWeeks === 2 ? [0.68, 0.40] : [0.45];
      return {
        id: 'taper',
        label: weekNum === totalWeeks ? 'Tuần Thi Đấu (Race Week)' : 'Giảm tải (Taper)',
        isDeload: false,
        loadFactor: factors[idxInTaper] || 0.45
      };
    }

    // Tuần Deload sau mỗi 3-4 tuần trong giai đoạn Xây nền / Tăng cường
    if (weekNum % 4 === 0 && weekNum < taperStart - 1) {
      return { id: 'deload', label: 'Xây nền — Tuần Deload giảm tải', isDeload: true, loadFactor: 0.72 };
    }

    if (weekNum <= baseEnd) {
      return { id: 'base', label: 'Giai đoạn 1: Xây nền (Base)', isDeload: false, loadFactor: 1.0 };
    }

    const isPeak = weekNum === taperStart - 1;
    return {
      id: isPeak ? 'peak' : 'build',
      label: isPeak ? 'Giai đoạn 2: Đỉnh tải (Peak Week)' : 'Giai đoạn 2: Tăng cường (Build)',
      isDeload: false,
      loadFactor: isPeak ? 1.08 : 1.0
    };
  }

  // Số hiệp biến tốc leo dốc tự động tăng từ 6 lên 10 hiệp theo tuần
  function getHillSprintReps(weekNum, totalWeeks, phase) {
    if (phase.id === 'taper') return weekNum === totalWeeks ? 4 : 6;
    if (phase.isDeload) return 6;
    const progress = totalWeeks <= 1 ? 0 : (weekNum - 1) / Math.max(1, totalWeeks - 3);
    return Math.min(10, Math.max(6, Math.round(6 + progress * 4)));
  }

  // Tính thời lượng bài chạy dài (phút) theo cự ly, trình độ và tuần
  function getLongRunMinutes(distanceId, level, weekNum, totalWeeks, phase) {
    if (level === 'beginner') {
      // Tăng tối đa <= 10% mỗi tuần từ 24 phút
      const baseMins = distanceId === '10k' ? 28 : 24;
      const effectiveWeek = Math.min(weekNum - 1, Math.max(1, totalWeeks - 2));
      const raw = baseMins * Math.pow(1.09, effectiveWeek); // 9% < 10%/tuần
      const capped = Math.min(distanceId === '5k' || distanceId === 'health' ? 50 : 75, raw);
      return Math.round(capped * phase.loadFactor);
    }

    // Thời lượng khởi điểm & đỉnh tải cho Trung cấp / Chuyên sâu
    const ranges = {
      health: [35, 65],
      '5k': [35, 60],
      '10k': [45, 80],
      '21k': [65, 130],
      '42k': [90, 195],
      trail25: [80, 165],
      ultra55: [90, 270],  // 1h30 -> 4h30 đỉnh tải
      ultra70: [105, 315],
      ultra100: [120, 360]
    };
    const [startM, peakM] = ranges[distanceId] || [60, 150];
    const taperWeeks = totalWeeks >= 12 ? 3 : 2;
    const peakWeek = Math.max(2, totalWeeks - taperWeeks);
    const ratio = Math.min(1, Math.max(0, (weekNum - 1) / Math.max(1, peakWeek - 1)));
    let raw = startM + (peakM - startM) * ratio;
    if (level === 'intermediate' && distanceId.startsWith('ultra')) {
      raw *= 0.9;
    }
    return Math.round(raw * phase.loadFactor);
  }

  // Tạo mô tả bài Run-Walk cho người mới
  function getBeginnerRunWalkText(weekNum, totalMins) {
    if (weekNum <= 2) return `Chạy xen đi bộ: 2 phút chạy nhẹ / 2 phút đi bộ nhanh (tổng ${totalMins} phút)`;
    if (weekNum <= 4) return `Chạy xen đi bộ: 3 phút chạy nhẹ / 1,5 phút đi bộ (tổng ${totalMins} phút)`;
    if (weekNum <= 6) return `Chạy xen đi bộ: 5 phút chạy nhẹ / 1 phút đi bộ (tổng ${totalMins} phút)`;
    if (weekNum <= 8) return `Chạy xen đi bộ: 8 phút chạy nhẹ / 1 phút đi bộ (tổng ${totalMins} phút)`;
    return `Chạy liên tục thư thái (tổng ${totalMins} phút, đi bộ 1 phút nếu nhịp tim vượt ngưỡng)`;
  }

  // Xây dựng mẫu lịch 7 ngày trong 1 tuần theo số buổi (3, 4, 5, 6) và ngày chạy dài (6=T7 hoặc 0=CN)
  function buildWeekTemplates(profile, weekNum, totalWeeks, phase, bpm) {
    const dist = window.AppData.DISTANCES.find((d) => d.id === profile.distanceId) || window.AppData.DISTANCES[0];
    const isBeginner = profile.level === 'beginner';
    const isTrail = dist.isTrail || profile.terrain === 'trail';
    const reps = getHillSprintReps(weekNum, totalWeeks, phase);
    const longMins = getLongRunMinutes(profile.distanceId, profile.level, weekNum, totalWeeks, phase);
    const easyMins = isBeginner
      ? Math.round(Math.min(35, 20 * Math.pow(1.08, Math.min(weekNum - 1, 8)) * phase.loadFactor))
      : Math.round((profile.philosophy === 'high_volume' ? 50 : 40) * phase.loadFactor);

    const hasInjury = (profile.injuries || []).length > 0;
    const injuryTag = hasInjury ? ' [Ưu tiên bảo vệ khớp]' : '';

    const terrainHint =
      profile.terrain === 'treadmill'
        ? 'trên máy chạy (độ dốc 6-8%)'
        : profile.terrain === 'trail'
          ? 'trên đường mòn / dốc cao'
          : 'trên cầu vượt / dốc ngắn hoặc đường bằng';

    const nutritionBase =
      profile.nutritionMode === 'slowcarb'
        ? 'Slow-Carb: 30g đạm trong 30p sáng + đạm nạc, họ đậu, rau xanh (không tinh bột trắng)'
        : 'Cân bằng: 25-30g đạm sáng + gạo lứt/khoai lang, đạm nạc & nhiều rau xanh';

    const nutritionLong =
      profile.nutritionMode === 'slowcarb'
        ? 'Nạp năng lượng đường chạy (45-60g carb/giờ) + NGÀY ĂN XẢ (Cheat Day) sau khi hoàn thành bài dài!'
        : 'Nạp năng lượng đường chạy (45-60g carb/giờ) + bữa phục hồi giàu tinh bột & đạm trong 45 phút sau chạy.';

    // Định nghĩa các loại buổi tập
    const longRunSession = {
      type: 'long_run',
      tag: 'Chạy dài',
      title: isBeginner
        ? `Chạy dài xây nền — ${formatDuration(longMins)}`
        : isTrail
          ? `Chạy dài địa hình & Power Hike — ${formatDuration(longMins)}`
          : `Chạy dài nền tảng — ${formatDuration(longMins)}`,
      bpmText: bpm.easy,
      durationMins: longMins,
      detail: isBeginner
        ? `${getBeginnerRunWalkText(weekNum, longMins)}. Khởi động động 5p, giãn cơ tĩnh 10p.${injuryTag}`
        : isTrail
          ? `Chạy dễ ${bpm.easy} kết hợp Power Hike leo dốc (sải ngắn, đặt cả bàn chân) và thả dốc bước ngắn không chùn gối. Thử nghiệm chiến thuật ăn/uống mỗi 45 phút.${injuryTag}`
          : `Chạy giữ nhịp đều ${bpm.easy}, trò chuyện được thành câu. Luyện uống nước mỗi 15 phút và nạp carb nếu chạy trên 75 phút.${injuryTag}`,
      nutrition: nutritionLong,
      recovery: 'Ngâm chân nước ấm 40-42°C muối gừng 15p hoặc Tắm tương phản nóng-lạnh + Lăn cơ 15p buổi tối.',
      isCheatDay: profile.nutritionMode === 'slowcarb',
      quickTool: 'fueling'
    };

    const hillOrQualitySession = isBeginner
      ? {
          type: 'easy_run',
          tag: 'Chạy nhẹ',
          title: `Chạy xen đi bộ kỹ thuật — ${formatDuration(easyMins)}`,
          bpmText: bpm.easy,
          durationMins: easyMins,
          detail: `${getBeginnerRunWalkText(weekNum, easyMins)}. Tập trung đánh tay 90° và bước chân gọn nhẹ.${injuryTag}`,
          nutrition: nutritionBase,
          recovery: 'Giãn cơ tĩnh 10 phút (5 nhóm cơ) + Ngủ sớm 7-8 tiếng.',
          isCheatDay: false,
          quickTool: 'warmup'
        }
      : {
          type: 'hill_sprint',
          tag: 'Biến tốc dốc',
          title: `Biến tốc leo dốc ${reps} hiệp (20s chạy / 90s đi bộ)`,
          bpmText: bpm.hillSprint,
          durationMins: Math.round(15 + reps * 2),
          detail: `Khởi động động 5p + chạy nhẹ 10p (${bpm.easy}) -> ${reps} hiệp leo dốc 20 giây mức 85% (${bpm.hillSprint}) ${terrainHint}, đi bộ chậm xuống dốc 90 giây hồi nhịp -> thả lỏng 5p.${injuryTag}`,
          nutrition: nutritionBase,
          recovery: 'Giãn cơ tĩnh 10p tập trung bắp chân & đùi sau + Uống đủ 500ml nước điện giải.',
          isCheatDay: false,
          quickTool: 'hillsprint'
        };

    const strengthSession = {
      type: 'strength',
      tag: 'Sức mạnh tại nhà',
      title: isBeginner
        ? 'Sức mạnh không tạ 4 bài cốt lõi (30 phút)'
        : 'Sức mạnh tại nhà 4 bài cốt lõi MED (35-40 phút)',
      bpmText: bpm.recovery,
      durationMins: isBeginner ? 30 : 38,
      detail: isBeginner
        ? `Cầu mông 3x15 -> Bước bậc thấp hạ chậm 3s (3x10/chân) -> Kiễng gót 2 chân 3x15 -> Plank 3 vòng x 30s.${injuryTag}`
        : `Vung ba lô/tạ chuông 4x20 -> Bước bậc cầu thang hạ chậm 3s (3x12/chân) -> Kiễng gót 1 chân 3x15/chân -> Tổ hợp Plank 3 vòng x 45s.${injuryTag}`,
      nutrition: nutritionBase + ' (ưu tiên đủ đạm phục hồi cơ).',
      recovery: 'Giãn cơ hông & lưng 5 phút + Ngắt ánh sáng xanh trước ngủ 45 phút.',
      isCheatDay: false,
      quickTool: 'strength'
    };

    const easyRunSession = {
      type: 'easy_run',
      tag: 'Chạy dễ',
      title: isBeginner
        ? `Chạy nhẹ hồi phục — ${formatDuration(easyMins)}`
        : `Chạy dễ nền tảng — ${formatDuration(easyMins)}`,
      bpmText: bpm.easy,
      durationMins: easyMins,
      detail: isBeginner
        ? `${getBeginnerRunWalkText(weekNum, easyMins)}. Tuyệt đối không chạy gắng sức.${injuryTag}`
        : `Chạy thả lỏng giữ nhịp tim trong khoảng ${bpm.easy}. Tập trung tư thế ngả người từ cổ chân và hít thở sâu.${injuryTag}`,
      nutrition: nutritionBase,
      recovery: 'Giãn cơ tĩnh 10 phút (5 nhóm cơ) + Uống đủ 2 lít nước trong ngày.',
      isCheatDay: false,
      quickTool: 'cooldown'
    };

    const steadyRunSession = {
      type: 'steady_run',
      tag: 'Chạy bền',
      title: `Chạy bền nhịp độ ổn định — ${formatDuration(Math.round(easyMins * 1.15))}`,
      bpmText: bpm.steady,
      durationMins: Math.round(easyMins * 1.15),
      detail: `Khởi động 10p (${bpm.easy}) -> 20-25p chạy bền (${bpm.steady}) -> thả lỏng 10p (${bpm.recovery}).${injuryTag}`,
      nutrition: nutritionBase,
      recovery: 'Lăn giãn cơ (Foam Rolling) 15 phút buổi tối + Phòng ngủ mát 18-20°C.',
      isCheatDay: false,
      quickTool: 'foam'
    };

    const restRecoverySession = {
      type: 'rest',
      tag: 'Nghỉ chủ động',
      title: 'Nghỉ phục hồi sâu & Lăn giãn cơ 15 phút',
      bpmText: bpm.recovery,
      durationMins: 15,
      detail: 'Không chạy để cơ bắp tái tạo sợi cơ (siêu bù đắp). Đi bộ nhẹ nhàng 15-20p và thực hiện bài lăn cơ 15 phút.',
      nutrition: nutritionBase,
      recovery: 'Lăn giãn cơ 15 phút (Bắp chân, Đùi trước, ITB, Mông) + Mục tiêu ngủ sâu 8 tiếng.',
      isCheatDay: false,
      quickTool: 'foam'
    };

    const restLightSession = {
      type: 'rest',
      tag: 'Nghỉ hoàn toàn',
      title: 'Nghỉ dưỡng sức & Chuẩn bị dinh dưỡng',
      bpmText: bpm.recovery,
      durationMins: 0,
      detail: 'Cho hệ thần kinh và khớp gối nghỉ hoàn toàn. Kiểm tra giày, vớ, gel/muối điện giải cho buổi tập tới.',
      nutrition: nutritionBase,
      recovery: 'Ngắt ánh sáng xanh trước ngủ 45 phút, giữ phòng 18-20°C, ngủ đủ 7-8 tiếng.',
      isCheatDay: false,
      quickTool: 'recovery'
    };

    // Map thứ trong tuần: 1=T2, 2=T3, 3=T4, 4=T5, 5=T6, 6=T7, 0=CN
    const s = Number(profile.sessionsPerWeek) || 4;
    const isSatLong = Number(profile.longRunDay) === 6;

    // Gán lịch chuẩn cho 7 thứ (0..6)
    const map = {};
    if (!isSatLong) {
      // Chạy dài = Chủ nhật (0)
      map[0] = Object.assign({}, longRunSession);
      map[1] = Object.assign({}, restRecoverySession);
      if (s === 3) {
        map[2] = Object.assign({}, strengthSession);
        map[3] = Object.assign({}, restLightSession);
        map[4] = Object.assign({}, hillOrQualitySession);
        map[5] = Object.assign({}, restLightSession);
        map[6] = Object.assign({}, restLightSession);
      } else if (s === 4) {
        // MED 4 buổi tối ưu chuẩn
        map[2] = Object.assign({}, strengthSession);
        map[3] = Object.assign({}, hillOrQualitySession);
        map[4] = Object.assign({}, restLightSession);
        map[5] = Object.assign({}, easyRunSession);
        map[6] = Object.assign({}, restLightSession);
      } else if (s === 5) {
        map[2] = Object.assign({}, strengthSession);
        map[3] = Object.assign({}, hillOrQualitySession);
        map[4] = Object.assign({}, easyRunSession);
        map[5] = Object.assign({}, restLightSession);
        map[6] = Object.assign({}, easyRunSession);
      } else {
        // 6 buổi
        map[2] = Object.assign({}, strengthSession);
        map[3] = Object.assign({}, hillOrQualitySession);
        map[4] = Object.assign({}, easyRunSession);
        map[5] = Object.assign({}, isBeginner ? easyRunSession : steadyRunSession);
        map[6] = Object.assign({}, easyRunSession);
      }
    } else {
      // Chạy dài = Thứ 7 (6)
      map[6] = Object.assign({}, longRunSession);
      map[0] = Object.assign({}, restRecoverySession);
      if (s === 3) {
        map[1] = Object.assign({}, restLightSession);
        map[2] = Object.assign({}, strengthSession);
        map[3] = Object.assign({}, restLightSession);
        map[4] = Object.assign({}, hillOrQualitySession);
        map[5] = Object.assign({}, restLightSession);
      } else if (s === 4) {
        map[1] = Object.assign({}, strengthSession);
        map[2] = Object.assign({}, hillOrQualitySession);
        map[3] = Object.assign({}, restLightSession);
        map[4] = Object.assign({}, easyRunSession);
        map[5] = Object.assign({}, restLightSession);
      } else if (s === 5) {
        map[1] = Object.assign({}, strengthSession);
        map[2] = Object.assign({}, hillOrQualitySession);
        map[3] = Object.assign({}, easyRunSession);
        map[4] = Object.assign({}, easyRunSession);
        map[5] = Object.assign({}, restLightSession);
      } else {
        map[1] = Object.assign({}, strengthSession);
        map[2] = Object.assign({}, hillOrQualitySession);
        map[3] = Object.assign({}, easyRunSession);
        map[4] = Object.assign({}, isBeginner ? easyRunSession : steadyRunSession);
        map[5] = Object.assign({}, easyRunSession);
      }
    }

    return map;
  }

  function generatePlan(rawProfile) {
    const startISO = rawProfile.startDate || window.AppStorage.getTodayISO();
    const raceISO = rawProfile.raceDate;
    const totalWeeks = calculateTotalWeeks(startISO, raceISO);
    const bpm = computeBpm(rawProfile.easyHr);
    const dist = window.AppData.DISTANCES.find((d) => d.id === rawProfile.distanceId) || window.AppData.DISTANCES[0];

    const profile = Object.assign({}, rawProfile, {
      id: rawProfile.id || 'plan_' + Date.now(),
      startDate: startISO,
      raceDate: raceISO,
      totalWeeks: totalWeeks,
      bpm: bpm
    });

    const startDateObj = parseISODate(startISO);
    const raceDateObj = parseISODate(raceISO);
    const weeks = [];

    for (let w = 1; w <= totalWeeks; w++) {
      const phase = getWeekPhase(w, totalWeeks, profile.level);
      const templates = buildWeekTemplates(profile, w, totalWeeks, phase, bpm);
      const hillReps = getHillSprintReps(w, totalWeeks, phase);
      const days = [];

      for (let offset = 0; offset < 7; offset++) {
        const dayIndex = (w - 1) * 7 + offset;
        const dObj = addDays(startDateObj, dayIndex);
        const iso = formatISODate(dObj);
        const dow = dObj.getDay();

        // Nếu vượt quá ngày thi đấu trong tuần cuối thì đánh dấu phục hồi sau race
        let session;
        if (iso === raceISO) {
          session = {
            type: 'race',
            tag: 'NGÀY THI ĐẤU',
            title: `RACE DAY: ${dist.label} (${profile.goalTime || dist.defaultGoal})`,
            bpmText: `${bpm.easy} (nửa đầu) -> ${bpm.steady} (nửa sau)`,
            durationMins: 0,
            detail: `Xuất phát bình tĩnh theo đúng nhịp tim nền tảng, uống nước mỗi 15 phút, ăn đều mỗi 45 phút (đồ ăn thật nửa đầu, gel nửa sau). Tin tưởng vào ${totalWeeks} tuần bạn đã rèn luyện!`,
            nutrition: 'Bữa sáng quen thuộc trước race 2-3 giờ + Nạp đúng kế hoạch Máy tính nạp năng lượng.',
            recovery: 'Đi bộ thả lỏng 10 phút sau vạch đích, bổ sung điện giải + đạm, ngâm chân nước ấm và ăn mừng!',
            isCheatDay: true,
            quickTool: 'fueling'
          };
        } else if (dObj.getTime() > raceDateObj.getTime()) {
          session = {
            type: 'rest',
            tag: 'Phục hồi sau Race',
            title: 'Đi bộ thả lỏng & Phục hồi sau thi đấu',
            bpmText: bpm.recovery,
            durationMins: 20,
            detail: 'Chúc mừng bạn đã hoàn thành mục tiêu! Đi bộ nhẹ, ăn giàu đạm và ngủ bù để cơ thể phục hồi hoàn toàn.',
            nutrition: 'Ăn đầy đủ đạm, rau xanh và bù nước điện giải.',
            recovery: 'Ngâm chân nước ấm 40-42°C muối gừng 15 phút + Ngủ 8 tiếng.',
            isCheatDay: false,
            quickTool: 'recovery'
          };
        } else if (w === totalWeeks && diffDays(iso, raceISO) === 1) {
          session = {
            type: 'rest',
            tag: 'Trước ngày Race',
            title: 'Nghỉ hoàn toàn & Chuẩn bị đồ thi đấu (Carb-load nhẹ)',
            bpmText: bpm.recovery,
            durationMins: 10,
            detail: 'Kiểm tra bib, giày, vest nước, muối điện giải, gel và đồ ăn thật. Đi bộ nhẹ 10 phút giữ đôi chân linh hoạt.',
            nutrition: 'Bổ sung tinh bột dễ tiêu (cơm/khoai lang/chuối), tránh đồ lạ dễ đau bụng, uống thêm 1 viên muối điện giải.',
            recovery: 'Lên giường sớm trước 21:30, ngắt điện thoại sớm 60 phút.',
            isCheatDay: false,
            quickTool: 'fueling'
          };
        } else {
          session = Object.assign({}, templates[dow]);
        }

        days.push({
          dateISO: iso,
          dow: dow,
          dowShort: DOW_SHORT[dow],
          dowFull: DOW_FULL[dow],
          dateVN: formatVNDate(iso),
          dateShort: formatVNShort(iso),
          session: session
        });
      }

      // Tổng thời gian tập dự kiến trong tuần
      const totalMins = days.reduce((acc, d) => acc + (d.session.durationMins || 0), 0);

      weeks.push({
        weekNum: w,
        phaseId: phase.id,
        phaseLabel: phase.label,
        isDeload: phase.isDeload,
        hillReps: hillReps,
        totalMins: totalMins,
        days: days
      });
    }

    return {
      id: profile.id,
      createdAt: new Date().toISOString(),
      profile: profile,
      weeks: weeks
    };
  }

  // Hoán đổi 2 ngày tập trong cùng 1 tuần (ví dụ đổi bài dài từ CN sang T7)
  function swapDaysInWeek(plan, weekNum, idxA, idxB) {
    const week = plan.weeks.find((w) => w.weekNum === weekNum);
    if (!week || idxA === idxB || !week.days[idxA] || !week.days[idxB]) return false;
    const temp = week.days[idxA].session;
    week.days[idxA].session = week.days[idxB].session;
    week.days[idxB].session = temp;
    return true;
  }

  // Tìm ngày hiện tại (hoặc ngày gần nhất trong giáo án)
  function findCurrentPosition(plan, todayISO) {
    for (let wi = 0; wi < plan.weeks.length; wi++) {
      const w = plan.weeks[wi];
      for (let di = 0; di < w.days.length; di++) {
        if (w.days[di].dateISO === todayISO) {
          return { weekIndex: wi, dayIndex: di, week: w, day: w.days[di] };
        }
      }
    }
    // Nếu hôm nay trước ngày bắt đầu -> ngày 1 tuần 1; sau ngày kết thúc -> ngày cuối
    const first = plan.weeks[0].days[0].dateISO;
    if (todayISO < first) {
      return { weekIndex: 0, dayIndex: 0, week: plan.weeks[0], day: plan.weeks[0].days[0] };
    }
    const lastW = plan.weeks[plan.weeks.length - 1];
    const lastD = lastW.days[lastW.days.length - 1];
    return { weekIndex: plan.weeks.length - 1, dayIndex: lastW.days.length - 1, week: lastW, day: lastD };
  }

  // Máy tính nạp năng lượng đường chạy (Race Fueling Calculator)
  function calculateRaceFueling(hours, minutes, weather) {
    const totalHours = Math.max(0.5, (Number(hours) || 0) + (Number(minutes) || 0) / 60);
    const totalMins = Math.round(totalHours * 60);
    const isHot = weather === 'hot';

    // Nước: 500-700 ml/giờ (mát: 500-600, nóng ẩm: 600-700)
    const waterLowPerHr = isHot ? 600 : 500;
    const waterHighPerHr = isHot ? 700 : 600;
    const waterTotalLow = Math.round(waterLowPerHr * totalHours);
    const waterTotalHigh = Math.round(waterHighPerHr * totalHours);
    const sipLow = Math.round(waterLowPerHr / 4);
    const sipHigh = Math.round(waterHighPerHr / 4);

    // Muối điện giải: 1-2 viên/giờ (300-500 mg Natri)
    const saltLowPerHr = isHot ? 1.5 : 1;
    const saltHighPerHr = 2;
    const saltTotalLow = Math.max(1, Math.ceil(saltLowPerHr * totalHours));
    const saltTotalHigh = Math.max(saltTotalLow, Math.ceil(saltHighPerHr * totalHours));
    const sodiumTotalLow = Math.round((isHot ? 400 : 300) * totalHours);
    const sodiumTotalHigh = Math.round(500 * totalHours);

    // Carb: 45-60g/giờ, ăn mỗi 45 phút (~34-45g/lần hoặc 1-1.5 đơn vị thực phẩm)
    const carbLowPerHr = 45;
    const carbHighPerHr = 60;
    const carbTotalLow = Math.round(carbLowPerHr * totalHours);
    const carbTotalHigh = Math.round(carbHighPerHr * totalHours);

    // Số lần ăn (mỗi 45 phút)
    const feedSlots = [];
    for (let t = 45; t < totalMins - 15; t += 45) {
      feedSlots.push(t);
    }
    if (feedSlots.length === 0 && totalMins >= 45) {
      feedSlots.push(Math.round(totalMins / 2));
    }

    const halfPoint = totalMins / 2;
    const firstHalfSlots = feedSlots.filter((t) => t <= halfPoint);
    const secondHalfSlots = feedSlots.filter((t) => t > halfPoint);

    // Gợi ý số lượng thực phẩm nửa đầu (Đồ ăn thật) & nửa sau (Gel năng lượng)
    const realFoodCarb = Math.round(carbTotalHigh * 0.5);
    const gelCarb = Math.round(carbTotalHigh * 0.5);

    const bananas = Math.max(1, Math.round((realFoodCarb * 0.35) / 25)); // ~25g carb/quả
    const sweetPotato100g = Math.max(1, Math.round((realFoodCarb * 0.35) / 25)); // ~25g carb/100g
    const dryRationBars = Math.max(1, Math.round((realFoodCarb * 0.30) / 30)); // ~30g carb/thanh lương khô
    const gels = Math.max(1, Math.ceil(gelCarb / 24)); // ~24g carb/gói gel

    // Lịch chi tiết theo mốc thời gian
    const realFoodRotation = [
      '1 quả chuối tiêu + 1/2 thanh lương khô (~40g carb)',
      '150g khoai lang luộc chấm chút muối (~38g carb)',
      '1 thanh lương khô + vài lát chuối (~40g carb)'
    ];
    const timeline = feedSlots.map((t, idx) => {
      const hh = String(Math.floor(t / 60)).padStart(2, '0');
      const mm = String(t % 60).padStart(2, '0');
      const isSecondHalf = t > halfPoint;
      return {
        timeLabel: `${hh}:${mm}`,
        phase: isSecondHalf ? 'Nửa sau (Gel hấp thụ nhanh)' : 'Nửa đầu (Đồ ăn thật)',
        item: isSecondHalf
          ? '1 gói Gel năng lượng (24g carb) + 1/2 gói gel hoặc kẹo năng lượng + 150ml nước lọc'
          : realFoodRotation[idx % realFoodRotation.length],
        salt: t % 60 <= 45 ? 'Kèm 1 viên muối điện giải (300-500mg Natri)' : 'Uống 150ml nước lọc'
      };
    });

    return {
      totalHours: Number(totalHours.toFixed(2)),
      totalMins,
      waterPerHrText: `${waterLowPerHr}–${waterHighPerHr} ml/giờ`,
      waterTotalText: `${(waterTotalLow / 1000).toFixed(1)}–${(waterTotalHigh / 1000).toFixed(1)} lít`,
      sipPer15MinText: `${sipLow}–${sipHigh} ml mỗi 15 phút`,
      saltTotalText: `${saltTotalLow}–${saltTotalHigh} viên`,
      sodiumTotalText: `${sodiumTotalLow}–${sodiumTotalHigh} mg Natri`,
      carbTotalText: `${carbTotalLow}–${carbTotalHigh}g Carb`,
      feedCount: feedSlots.length,
      firstHalfCount: firstHalfSlots.length,
      secondHalfCount: secondHalfSlots.length,
      foodPack: {
        bananas,
        sweetPotatoGrams: sweetPotato100g * 100,
        dryRationBars,
        gels
      },
      timeline
    };
  }

  return {
    DOW_SHORT,
    DOW_FULL,
    parseISODate,
    formatISODate,
    formatVNDate,
    formatVNShort,
    addDays,
    diffDays,
    computeBpm,
    formatDuration,
    calculateTotalWeeks,
    generatePlan,
    swapDaysInWeek,
    findCurrentPosition,
    calculateRaceFueling
  };
})();
