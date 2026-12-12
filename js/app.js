/* ==========================================================================
   js/app.js — Bộ điều khiển giao diện Giáo Án Chạy Bộ 4 Trụ Cột
   ========================================================================== */

(function () {
  const Data = window.AppData;
  const Planner = window.AppPlanner;
  const Storage = window.AppStorage;
  const Timers = window.AppTimers;

  let state = Storage.loadState();
  let activeTab = 'today';
  let selectedDateISO = Storage.getTodayISO();
  let scheduleWeekFilter = 'all'; // 'all' | weekNum
  let fuelingState = { hours: 4, minutes: 0, weather: 'normal' };
  let hillRepsOverride = null;
  let plankHoldSec = 45;
  let contrastRounds = 3;
  let deferredInstallPrompt = null;

  // Trạng thái Wizard 5 bước
  let wizardState = {
    open: false,
    editingPlanId: null,
    step: 1,
    draft: null
  };

  // Helper thoát HTML an toàn
  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(el._timer);
    el._timer = setTimeout(() => el.classList.add('hidden'), 3000);
  }

  function getActivePlan() {
    return state.plans.find((p) => p.id === state.activePlanId) || state.plans[0];
  }

  function applyPreferences() {
    const pref = state.preferences;
    document.documentElement.setAttribute('data-theme', pref.theme || 'light');
    document.documentElement.setAttribute('data-font', pref.fontSize || 'medium');
    Timers.setSoundEnabled(pref.soundEnabled !== false);

    // Cập nhật nút cỡ chữ
    document.querySelectorAll('.font-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.fontChoice === pref.fontSize);
    });

    // Cập nhật nút Sáng/Tối
    const themeIcon = document.getElementById('theme-icon');
    const themeLabel = document.getElementById('theme-label');
    if (themeIcon && themeLabel) {
      if (pref.theme === 'dark') {
        themeIcon.textContent = '☀️';
        themeLabel.textContent = 'Sáng';
      } else {
        themeIcon.textContent = '🌙';
        themeLabel.textContent = 'Tối';
      }
    }

    // Cập nhật nút Âm báo
    const soundIcon = document.getElementById('sound-icon');
    if (soundIcon) {
      soundIcon.textContent = pref.soundEnabled !== false ? '🔊' : '🔇';
    }
  }

  function renderPlanSelector() {
    const select = document.getElementById('plan-select');
    if (!select) return;
    select.innerHTML = state.plans
      .map((p) => {
        const selected = p.id === state.activePlanId ? 'selected' : '';
        const hasWeeksText = /tuần/i.test(p.profile.name || '');
        const label = hasWeeksText ? p.profile.name : `${p.profile.name} (${p.weeks.length} tuần)`;
        return `<option value="${esc(p.id)}" ${selected}>${esc(label)}</option>`;
      })
      .join('');
  }

  function switchTab(tabName) {
    Timers.stopAll();
    activeTab = tabName;
    document.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });
    renderCurrentView();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderCurrentView() {
    const container = document.getElementById('view-container');
    if (!container) return;
    const plan = getActivePlan();
    if (!plan) return;

    if (activeTab === 'today') {
      container.innerHTML = renderTodayView(plan);
      bindTodayEvents(plan);
    } else if (activeTab === 'run') {
      container.innerHTML = renderRunPillarView(plan);
      bindRunPillarEvents(plan);
    } else if (activeTab === 'strength') {
      container.innerHTML = renderStrengthPillarView(plan);
      bindStrengthPillarEvents(plan);
    } else if (activeTab === 'nutrition') {
      container.innerHTML = renderNutritionPillarView(plan);
      bindNutritionPillarEvents(plan);
    } else if (activeTab === 'recovery') {
      container.innerHTML = renderRecoveryPillarView(plan);
      bindRecoveryPillarEvents(plan);
    } else if (activeTab === 'schedule') {
      container.innerHTML = renderScheduleView(plan);
      bindScheduleEvents(plan);
    }
  }

  // =========================================================================
  // TAB 1: MÀN HÌNH "HÔM NAY" (TODAY DASHBOARD)
  // =========================================================================
  function renderTodayView(plan) {
    const todayISO = Storage.getTodayISO();
    const pos = Planner.findCurrentPosition(plan, selectedDateISO);
    const currentWeek = pos.week;
    const activeDay = pos.day;
    selectedDateISO = activeDay.dateISO;

    const daysLeft = Planner.diffDays(todayISO, plan.profile.raceDate);
    const countdownTitle = daysLeft > 0 ? `${daysLeft} ngày` : daysLeft === 0 ? 'HÔM NAY!' : 'Đã hoàn thành';
    const bpm = plan.profile.bpm || Planner.computeBpm(plan.profile.easyHr);

    // Tính tiến độ hoàn thành tuần hiện tại (4 mục/ngày x 7 ngày = 28 mục)
    let doneCount = 0;
    const totalCount = currentWeek.days.length * 4;
    currentWeek.days.forEach((d) => {
      const c = Storage.getDayCheckin(state, plan.id, d.dateISO);
      if (c.run) doneCount++;
      if (c.nutrition) doneCount++;
      if (c.recovery) doneCount++;
      if (c.sleep) doneCount++;
    });
    const weekPct = Math.round((doneCount / totalCount) * 100);

    const checkin = Storage.getDayCheckin(state, plan.id, activeDay.dateISO);
    const s = activeDay.session;

    // Cảnh báo chấn thương nếu người dùng đã đánh dấu
    const injuryAlerts = (plan.profile.injuries || [])
      .map((id) => Data.INJURIES.find((i) => i.id === id))
      .filter(Boolean);

    const injuryHtml = injuryAlerts.length
      ? `<div class="callout callout-danger">
          <strong>🛡️ Cảnh báo an toàn &amp; Bảo vệ khớp theo hồ sơ của bạn:</strong>
          <ul style="margin:0.4rem 0 0 1.2rem; padding:0;">
            ${injuryAlerts.map((inj) => `<li><strong>${esc(inj.label)}:</strong> ${esc(inj.warning)}</li>`).join('')}
          </ul>
        </div>`
      : '';

    const dayStripHtml = currentWeek.days
      .map((d) => {
        const dc = Storage.getDayCheckin(state, plan.id, d.dateISO);
        const allDone = dc.run && dc.nutrition && dc.recovery && dc.sleep;
        const isToday = d.dateISO === todayISO;
        const isSel = d.dateISO === activeDay.dateISO;
        return `<button type="button" class="day-chip ${allDone ? 'is-done' : ''} ${isToday ? 'is-today' : ''} ${isSel ? 'is-selected' : ''}" data-pick-date="${esc(d.dateISO)}">
          <span class="d-dow">${esc(d.dowShort)}</span>
          <span class="d-date">${esc(d.dateShort.split('/')[0])}</span>
          <span class="d-dot" title="${allDone ? 'Đã xong 4 trụ cột' : 'Chưa xong đủ 4 trụ cột'}"></span>
        </button>`;
      })
      .join('');

    const quickToolLabel =
      s.quickTool === 'hillsprint'
        ? '⏱️ Mở Đồng hồ Biến tốc 20s/90s'
        : s.quickTool === 'strength'
          ? '💪 Mở Chế độ Tập Sức Mạnh'
          : s.quickTool === 'fueling'
            ? '🍌 Mở Máy tính Nạp năng lượng'
            : s.quickTool === 'foam'
              ? '🧘 Mở Đồng hồ Lăn cơ 15p'
              : '⏱️ Mở Trợ lý Khởi động & Giãn cơ';

    return `
      <section class="hero-banner">
        <div class="hero-top">
          <div style="flex:1; min-width:220px;">
            <span class="badge badge-accent" style="margin-bottom:0.45rem;">Tuần ${currentWeek.weekNum}/${plan.weeks.length} • ${esc(currentWeek.phaseLabel)}</span>
            <h2 style="font-size:1.38rem; margin-bottom:0.35rem;">${esc(plan.profile.name)}</h2>
            <p class="small" style="color:#d9efe4; margin:0;">
              Mục tiêu: <strong>${esc(plan.profile.goalTime || 'Hoàn thành bền bỉ')}</strong> • Ngày thi đấu: <strong>${Planner.formatVNDate(plan.profile.raceDate)}</strong><br>
              Nhịp tim chạy dễ: <strong>${esc(bpm.easy)}</strong> • Biến tốc dốc: <strong>${esc(bpm.hillSprint)}</strong>
            </p>
          </div>
          <div class="countdown-box" aria-label="Đếm ngược ngày thi đấu">
            <div class="countdown-label">Đếm ngược Race Day</div>
            <div class="countdown-num">${esc(countdownTitle)}</div>
            <div class="countdown-label">${daysLeft > 0 ? `Còn ${Math.ceil(daysLeft / 7)} tuần tập` : 'Chúc thi đấu rực rỡ!'}</div>
          </div>
        </div>

        <div class="progress-wrap">
          <div class="progress-meta">
            <span>Tiến độ 4 Trụ Cột Tuần ${currentWeek.weekNum}</span>
            <span>${doneCount}/${totalCount} mục (${weekPct}%)</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill" style="width:${weekPct}%"></div>
          </div>
        </div>
      </section>

      ${injuryHtml}

      <div class="card-header" style="margin-bottom:0.5rem;">
        <h3 style="margin:0;">📆 Tuần ${currentWeek.weekNum} — Đang xem: ${esc(activeDay.dowFull)} (${esc(activeDay.dateVN)})</h3>
        <div style="display:flex; gap:0.4rem;">
          ${pos.weekIndex > 0 ? `<button type="button" class="btn btn-outline btn-sm" id="btn-prev-week">◀ Tuần ${currentWeek.weekNum - 1}</button>` : ''}
          ${pos.weekIndex < plan.weeks.length - 1 ? `<button type="button" class="btn btn-outline btn-sm" id="btn-next-week">Tuần ${currentWeek.weekNum + 1} ▶</button>` : ''}
        </div>
      </div>

      <div class="day-strip" role="tablist" aria-label="Chọn ngày trong tuần">
        ${dayStripHtml}
      </div>

      <!-- 4 Mục Tích Chọn Check-in Hôm Nay -->
      <section class="grid-4" aria-label="Nhiệm vụ 4 trụ cột hôm nay">
        <!-- Trụ cột 1/2: Bài tập chính -->
        <article class="checkin-card ${checkin.run ? 'checked' : ''}">
          <div class="checkin-top">
            <label class="checkin-label">
              <input type="checkbox" class="checkin-checkbox" data-checkin="run" ${checkin.run ? 'checked' : ''}>
              <div>
                <span class="badge badge-brand">${esc(s.tag)}</span>
                <h3 style="margin-top:0.35rem; font-size:1.05rem;">1. Bài tập chính</h3>
              </div>
            </label>
          </div>
          <p style="font-weight:700; margin-bottom:0.35rem;">${esc(s.title)}</p>
          <div><span class="bpm-chip">❤️ Nhịp tim mục tiêu: ${esc(s.bpmText)}</span></div>
          <p class="small text-secondary" style="margin-top:0.35rem;">${esc(s.detail)}</p>
          <div style="margin-top:auto;">
            <button type="button" class="btn btn-soft btn-sm" id="btn-today-quick-tool" data-tool="${esc(s.quickTool || 'warmup')}" style="width:100%;">
              ${esc(quickToolLabel)}
            </button>
          </div>
        </article>

        <!-- Trụ cột 3: Dinh dưỡng hôm nay -->
        <article class="checkin-card ${checkin.nutrition ? 'checked' : ''}">
          <div class="checkin-top">
            <label class="checkin-label">
              <input type="checkbox" class="checkin-checkbox" data-checkin="nutrition" ${checkin.nutrition ? 'checked' : ''}>
              <div>
                <span class="badge ${s.isCheatDay ? 'badge-accent' : 'badge-success'}">${s.isCheatDay ? '🎉 Ngày ăn xả (Cheat Day)' : plan.profile.nutritionMode === 'slowcarb' ? '🥗 Slow-Carb thuần Việt' : '🍚 Thực đơn Cân bằng'}</span>
                <h3 style="margin-top:0.35rem; font-size:1.05rem;">2. Dinh dưỡng hôm nay</h3>
              </div>
            </label>
          </div>
          <p class="small text-secondary">${esc(s.nutrition)}</p>
          <p class="small"><strong>Nhắc sáng:</strong> Nạp đủ 30g đạm trong 30 phút sau khi thức dậy &amp; uống 2–2,5 lít nước lọc.</p>
          <div style="margin-top:auto;">
            <button type="button" class="btn btn-outline btn-sm" data-goto-tab="nutrition" style="width:100%;">🥗 Xem thực đơn &amp; Nạp năng lượng</button>
          </div>
        </article>

        <!-- Trụ cột 4a: Phục hồi / Lăn cơ -->
        <article class="checkin-card ${checkin.recovery ? 'checked' : ''}">
          <div class="checkin-top">
            <label class="checkin-label">
              <input type="checkbox" class="checkin-checkbox" data-checkin="recovery" ${checkin.recovery ? 'checked' : ''}>
              <div>
                <span class="badge badge-info">🧘 Phục hồi chủ động</span>
                <h3 style="margin-top:0.35rem; font-size:1.05rem;">3. Phục hồi &amp; Lăn cơ</h3>
              </div>
            </label>
          </div>
          <p class="small text-secondary">${esc(s.recovery)}</p>
          <p class="small">Giãn cơ tĩnh 10p sau buổi chạy hoặc lăn cơ 15p buổi tối giúp bảo vệ khớp và giảm đau nhức cơ ngày hôm sau.</p>
          <div style="margin-top:auto;">
            <button type="button" class="btn btn-outline btn-sm" data-goto-tab="recovery" style="width:100%;">🛁 Mở Đồng hồ Lăn cơ &amp; Ngâm chân</button>
          </div>
        </article>

        <!-- Trụ cột 4b: Giấc ngủ 7-8 tiếng -->
        <article class="checkin-card ${checkin.sleep ? 'checked' : ''}">
          <div class="checkin-top">
            <label class="checkin-label">
              <input type="checkbox" class="checkin-checkbox" data-checkin="sleep" ${checkin.sleep ? 'checked' : ''}>
              <div>
                <span class="badge badge-purple">😴 Giấc ngủ sâu</span>
                <h3 style="margin-top:0.35rem; font-size:1.05rem;">4. Giấc ngủ 7–8 tiếng</h3>
              </div>
            </label>
          </div>
          <ul class="small text-secondary" style="margin:0 0 0.5rem 1.15rem; padding:0;">
            <li>Ngắt ánh sáng xanh trước ngủ 45 phút.</li>
            <li>Phòng mát 18–20°C, tối và yên tĩnh.</li>
            <li>Mục tiêu ngủ liền mạch 7–8 tiếng.</li>
          </ul>
          <div style="margin-top:auto;">
            <button type="button" class="btn btn-outline btn-sm" data-goto-tab="recovery" style="width:100%;">🌙 Mở Checklist Ngủ Sâu</button>
          </div>
        </article>
      </section>
    `;
  }

  function bindTodayEvents(plan) {
    document.querySelectorAll('[data-pick-date]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedDateISO = btn.dataset.pickDate;
        renderCurrentView();
      });
    });

    const pos = Planner.findCurrentPosition(plan, selectedDateISO);
    const prevBtn = document.getElementById('btn-prev-week');
    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        selectedDateISO = plan.weeks[pos.weekIndex - 1].days[0].dateISO;
        renderCurrentView();
      });
    }
    const nextBtn = document.getElementById('btn-next-week');
    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        selectedDateISO = plan.weeks[pos.weekIndex + 1].days[0].dateISO;
        renderCurrentView();
      });
    }

    document.querySelectorAll('[data-checkin]').forEach((cb) => {
      cb.addEventListener('change', () => {
        const key = cb.dataset.checkin;
        const c = Storage.getDayCheckin(state, plan.id, selectedDateISO);
        c[key] = cb.checked;
        Storage.saveState(state);
        renderCurrentView();
        showToast(cb.checked ? 'Đã đánh dấu hoàn thành!' : 'Đã bỏ đánh dấu.');
      });
    });

    const quickBtn = document.getElementById('btn-today-quick-tool');
    if (quickBtn) {
      quickBtn.addEventListener('click', () => {
        const tool = quickBtn.dataset.tool;
        if (tool === 'strength') switchTab('strength');
        else if (tool === 'fueling') switchTab('nutrition');
        else if (tool === 'foam' || tool === 'recovery') switchTab('recovery');
        else switchTab('run');
      });
    }

    document.querySelectorAll('[data-goto-tab]').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.gotoTab));
    });
  }

  // =========================================================================
  // TAB 2: TRỤ CỘT 1 — TẬP CHẠY & TRỢ LÝ BẤM GIỜ (RUN COACH & TIMERS)
  // =========================================================================
  function getTechniqueSVG(id) {
    if (id === 'arms') {
      return `<svg class="technique-svg" viewBox="0 0 320 130" aria-hidden="true">
        <rect width="320" height="130" fill="none"/>
        <circle cx="155" cy="26" r="14" fill="#1B5E46"/>
        <line x1="155" y1="40" x2="150" y2="92" stroke="#1B5E46" stroke-width="8" stroke-linecap="round"/>
        <polyline points="153,52 126,74 162,74" fill="none" stroke="#C97312" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M132 66 A12 12 0 0 0 144 74" fill="none" stroke="#B42318" stroke-width="2.5"/>
        <text x="174" y="76" font-size="12" font-weight="700" fill="#C97312">Góc khuỷu 90°</text>
        <text x="20" y="114" font-size="11" font-weight="700" fill="#1B5E46">Đánh tay dọc thân — Không cắt ngang ngực</text>
      </svg>`;
    }
    if (id === 'lean') {
      return `<svg class="technique-svg" viewBox="0 0 320 130" aria-hidden="true">
        <line x1="120" y1="115" x2="120" y2="15" stroke="#9BD0B9" stroke-width="2" stroke-dasharray="5 5"/>
        <line x1="120" y1="115" x2="145" y2="25" stroke="#1B5E46" stroke-width="7" stroke-linecap="round"/>
        <circle cx="148" cy="18" r="11" fill="#1B5E46"/>
        <path d="M120 75 A40 40 0 0 1 131 76" fill="none" stroke="#C97312" stroke-width="3"/>
        <text x="165" y="45" font-size="12" font-weight="700" fill="#C97312">Ngả 5–8° từ cổ chân</text>
        <text x="165" y="65" font-size="11" fill="#3B5349">Giữ thẳng trục thân</text>
        <text x="165" y="82" font-size="11" fill="#B42318">✗ Không gập eo</text>
      </svg>`;
    }
    if (id === 'powerhike') {
      return `<svg class="technique-svg" viewBox="0 0 320 130" aria-hidden="true">
        <polygon points="15,118 305,118 305,40" fill="#D9EFE4" stroke="#1B5E46" stroke-width="2"/>
        <circle cx="178" cy="30" r="11" fill="#1B5E46"/>
        <line x1="175" y1="41" x2="156" y2="74" stroke="#1B5E46" stroke-width="7" stroke-linecap="round"/>
        <line x1="156" y1="74" x2="180" y2="85" stroke="#1B5E46" stroke-width="6" stroke-linecap="round"/>
        <line x1="180" y1="85" x2="182" y2="105" stroke="#1B5E46" stroke-width="6" stroke-linecap="round"/>
        <line x1="170" y1="50" x2="178" y2="80" stroke="#C97312" stroke-width="5" stroke-linecap="round"/>
        <text x="20" y="34" font-size="12" font-weight="700" fill="#1B5E46">Power Hike Leo Dốc</text>
        <text x="20" y="52" font-size="11" fill="#3B5349">• Bước ngắn, đặt cả bàn chân</text>
        <text x="20" y="69" font-size="11" fill="#C97312">• Chống tay đùi hoặc dùng gậy</text>
      </svg>`;
    }
    return `<svg class="technique-svg" viewBox="0 0 320 130" aria-hidden="true">
      <polygon points="15,38 305,118 15,118" fill="#FEF2DE" stroke="#C97312" stroke-width="2"/>
      <circle cx="152" cy="30" r="11" fill="#1B5E46"/>
      <line x1="150" y1="41" x2="148" y2="75" stroke="#1B5E46" stroke-width="7" stroke-linecap="round"/>
      <line x1="148" y1="75" x2="158" y2="92" stroke="#1B5E46" stroke-width="6" stroke-linecap="round"/>
      <line x1="148" y1="75" x2="136" y2="88" stroke="#1B5E46" stroke-width="6" stroke-linecap="round"/>
      <text x="176" y="36" font-size="12" font-weight="700" fill="#1B5E46">Thả Dốc An Toàn</text>
      <text x="176" y="54" font-size="11" fill="#3B5349">• Bước ngắn, guồng 180+</text>
      <text x="176" y="71" font-size="11" fill="#C97312">• Đáp giữa bàn chân</text>
      <text x="176" y="88" font-size="11" fill="#B42318">✗ Không phanh gót</text>
    </svg>`;
  }

  function renderRunPillarView(plan) {
    const pos = Planner.findCurrentPosition(plan, selectedDateISO);
    const bpm = plan.profile.bpm || Planner.computeBpm(plan.profile.easyHr);
    const defaultReps = hillRepsOverride || pos.week.hillReps || 6;

    return `
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">🏃 Trụ Cột 1: Tập Chạy &amp; Trợ Lý Bấm Giờ</h2>
          <span class="badge badge-brand">Tuần ${pos.week.weekNum} • Gợi ý ${pos.week.hillReps} hiệp biến tốc</span>
        </div>
        <div class="stat-grid">
          <div class="stat-tile"><div class="stat-lbl">Phục hồi nhẹ</div><div class="stat-val">${esc(bpm.recovery)}</div></div>
          <div class="stat-tile"><div class="stat-lbl">Chạy dễ nền tảng</div><div class="stat-val">${esc(bpm.easy)}</div></div>
          <div class="stat-tile"><div class="stat-lbl">Chạy bền / Tempo</div><div class="stat-val">${esc(bpm.steady)}</div></div>
          <div class="stat-tile"><div class="stat-lbl">Biến tốc dốc 85%</div><div class="stat-val" style="color:var(--danger);">${esc(bpm.hillSprint)}</div></div>
        </div>
      </div>

      <!-- Đồng hồ Biến tốc Leo dốc 20s / 90s -->
      <section class="card">
        <div class="card-header">
          <h3 class="card-title">⛰️ Đồng Hồ Biến Tốc Leo Dốc (Hill Sprint Timer)</h3>
          <div style="display:flex; align-items:center; gap:0.5rem;">
            <label for="hill-reps-select" class="small" style="font-weight:700;">Số hiệp (tự tăng 6→10 theo tuần):</label>
            <select id="hill-reps-select" class="form-select" style="width:auto; min-height:36px; padding:0.25rem 0.6rem;">
              ${[4, 5, 6, 7, 8, 9, 10, 12]
                .map((r) => `<option value="${r}" ${r === defaultReps ? 'selected' : ''}>${r} hiệp</option>`)
                .join('')}
            </select>
          </div>
        </div>
        <p class="small text-secondary">Chu kỳ chuẩn MED: <strong>20 giây chạy dốc mức 85% (${esc(bpm.hillSprint)})</strong> xen kẽ <strong>90 giây đi bộ chậm xuống dốc</strong>. Có tiếng bíp đếm ngược 3-2-1 báo chuyển hiệp.</p>
        <div class="timer-box">
          <div id="hill-phase" class="timer-phase phase-work">Sẵn sàng — ${defaultReps} hiệp (20s chạy / 90s đi bộ)</div>
          <div id="hill-display" class="timer-display">00:20</div>
          <div id="hill-cue" class="timer-sub">Đánh tay gọn mạnh, ngả nhẹ từ cổ chân, đẩy hông mạnh trong 20 giây!</div>
          <div class="timer-controls">
            <button type="button" id="hill-start" class="btn btn-primary">▶ Bắt đầu</button>
            <button type="button" id="hill-pause" class="btn btn-outline">⏸ Tạm dừng</button>
            <button type="button" id="hill-skip" class="btn btn-soft">⏭ Chuyển pha</button>
            <button type="button" id="hill-reset" class="btn btn-outline">↺ Đặt lại</button>
          </div>
        </div>
      </section>

      <!-- Khởi động động 5 phút & Giãn cơ tĩnh 10 phút -->
      <div class="grid-2">
        <section class="card">
          <h3 class="card-title">🔥 Khởi Động Động 5 Phút (4 động tác)</h3>
          <div class="timer-box mt-1">
            <div id="warmup-phase" class="timer-phase">${esc(Data.WARMUP_STEPS[0].name)}</div>
            <div id="warmup-display" class="timer-display">01:15</div>
            <div id="warmup-cue" class="timer-sub">${esc(Data.WARMUP_STEPS[0].cue)}</div>
            <div class="timer-controls">
              <button type="button" id="warmup-start" class="btn btn-primary btn-sm">▶ Bắt đầu</button>
              <button type="button" id="warmup-pause" class="btn btn-outline btn-sm">⏸ Dừng</button>
              <button type="button" id="warmup-skip" class="btn btn-soft btn-sm">⏭ Bài tiếp</button>
              <button type="button" id="warmup-reset" class="btn btn-outline btn-sm">↺ Đặt lại</button>
            </div>
          </div>
          <ol class="small text-secondary mt-2" style="padding-left:1.25rem; margin-bottom:0;">
            ${Data.WARMUP_STEPS.map((st) => `<li><strong>${esc(st.name)}</strong> (${st.seconds}s)</li>`).join('')}
          </ol>
        </section>

        <section class="card">
          <h3 class="card-title">🧊 Giãn Cơ Tĩnh 10 Phút (5 nhóm cơ)</h3>
          <div class="timer-box mt-1">
            <div id="cooldown-phase" class="timer-phase">${esc(Data.COOLDOWN_STEPS[0].name)}</div>
            <div id="cooldown-display" class="timer-display">02:00</div>
            <div id="cooldown-cue" class="timer-sub">${esc(Data.COOLDOWN_STEPS[0].cue)}</div>
            <div class="timer-controls">
              <button type="button" id="cooldown-start" class="btn btn-primary btn-sm">▶ Bắt đầu</button>
              <button type="button" id="cooldown-pause" class="btn btn-outline btn-sm">⏸ Dừng</button>
              <button type="button" id="cooldown-skip" class="btn btn-soft btn-sm">⏭ Nhóm tiếp</button>
              <button type="button" id="cooldown-reset" class="btn btn-outline btn-sm">↺ Đặt lại</button>
            </div>
          </div>
          <ol class="small text-secondary mt-2" style="padding-left:1.25rem; margin-bottom:0;">
            ${Data.COOLDOWN_STEPS.map((st) => `<li><strong>${esc(st.name)}</strong> (60s/bên)</li>`).join('')}
          </ol>
        </section>
      </div>

      <!-- Cẩm nang kỹ thuật trực quan -->
      <section class="card">
        <h3 class="card-title">📘 Cẩm Nang Kỹ Thuật Chạy Đường Bằng &amp; Đường Mòn</h3>
        <div class="grid-2 mt-2">
          ${Data.TECHNIQUES.map(
            (t) => `
            <article style="border:1px solid var(--border); border-radius:var(--radius-sm); padding:0.9rem; background:var(--bg-subtle);">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem; margin-bottom:0.5rem;">
                <h4 style="margin:0;">${esc(t.title)}</h4>
                <span class="badge badge-brand">${esc(t.badge)}</span>
              </div>
              ${getTechniqueSVG(t.id)}
              <ul class="small text-secondary" style="margin:0; padding-left:1.15rem;">
                ${t.points.map((pt) => `<li style="margin-bottom:0.3rem;">${esc(pt)}</li>`).join('')}
              </ul>
            </article>`
          ).join('')}
        </div>
      </section>
    `;
  }

  function bindRunPillarEvents(plan) {
    const pos = Planner.findCurrentPosition(plan, selectedDateISO);
    const bpm = plan.profile.bpm || Planner.computeBpm(plan.profile.easyHr);
    const repsSelect = document.getElementById('hill-reps-select');
    const reps = Number(repsSelect ? repsSelect.value : pos.week.hillReps || 6);

    function initHillTimer(repCount) {
      const hillTimer = Timers.createSequenceTimer('hill_sprint', {
        phases: Timers.buildHillSprintPhases(repCount, bpm.hillSprint),
        onUpdate(s) {
          const ph = document.getElementById('hill-phase');
          const dp = document.getElementById('hill-display');
          const cu = document.getElementById('hill-cue');
          if (!ph || !dp || !cu) return;
          if (s.completed) {
            ph.textContent = '🎉 Hoàn thành toàn bộ bài Biến tốc leo dốc!';
            ph.className = 'timer-phase';
            dp.textContent = '00:00';
            cu.textContent = 'Đi bộ thả lỏng 5 phút và chuyển sang Giãn cơ tĩnh 10 phút.';
            return;
          }
          ph.textContent = s.currentPhase.label;
          ph.className = 'timer-phase ' + (s.currentPhase.phaseClass || '');
          dp.textContent = s.formatted;
          cu.textContent = s.currentPhase.cue;
        }
      });

      document.getElementById('hill-start').onclick = () => hillTimer.start();
      document.getElementById('hill-pause').onclick = () => hillTimer.pause();
      document.getElementById('hill-skip').onclick = () => hillTimer.skip();
      document.getElementById('hill-reset').onclick = () => hillTimer.reset();
    }

    initHillTimer(reps);
    if (repsSelect) {
      repsSelect.addEventListener('change', () => {
        hillRepsOverride = Number(repsSelect.value);
        initHillTimer(hillRepsOverride);
      });
    }

    // Warmup timer
    const warmupTimer = Timers.createSequenceTimer('warmup', {
      phases: Data.WARMUP_STEPS.map((st) => ({ label: st.name, phaseClass: 'phase-work', seconds: st.seconds, cue: st.cue })),
      onUpdate(s) {
        const ph = document.getElementById('warmup-phase');
        const dp = document.getElementById('warmup-display');
        const cu = document.getElementById('warmup-cue');
        if (!ph || !dp || !cu) return;
        ph.textContent = s.completed ? '✅ Đã xong Khởi động động 5 phút!' : s.currentPhase.label;
        dp.textContent = s.completed ? '00:00' : s.formatted;
        cu.textContent = s.completed ? 'Các khớp đã ấm và sẵn sàng bước vào bài chạy!' : s.currentPhase.cue;
      }
    });
    document.getElementById('warmup-start').onclick = () => warmupTimer.start();
    document.getElementById('warmup-pause').onclick = () => warmupTimer.pause();
    document.getElementById('warmup-skip').onclick = () => warmupTimer.skip();
    document.getElementById('warmup-reset').onclick = () => warmupTimer.reset();

    // Cooldown timer
    const cooldownTimer = Timers.createSequenceTimer('cooldown', {
      phases: Data.COOLDOWN_STEPS.map((st) => ({ label: st.name, phaseClass: 'phase-rest', seconds: st.seconds, cue: st.cue })),
      onUpdate(s) {
        const ph = document.getElementById('cooldown-phase');
        const dp = document.getElementById('cooldown-display');
        const cu = document.getElementById('cooldown-cue');
        if (!ph || !dp || !cu) return;
        ph.textContent = s.completed ? '✅ Đã xong Giãn cơ tĩnh 10 phút!' : s.currentPhase.label;
        dp.textContent = s.completed ? '00:00' : s.formatted;
        cu.textContent = s.completed ? 'Nhịp tim đã hạ êm — nhớ uống nước bù điện giải.' : s.currentPhase.cue;
      }
    });
    document.getElementById('cooldown-start').onclick = () => cooldownTimer.start();
    document.getElementById('cooldown-pause').onclick = () => cooldownTimer.pause();
    document.getElementById('cooldown-skip').onclick = () => cooldownTimer.skip();
    document.getElementById('cooldown-reset').onclick = () => cooldownTimer.reset();
  }

  // =========================================================================
  // TAB 3: TRỤ CỘT 2 — BỔ TRỢ SỨC MẠNH TẠI NHÀ (STRENGTH WORKOUT MODE)
  // =========================================================================
  function renderStrengthPillarView(plan) {
    const isBeginner = plan.profile.level === 'beginner';
    const hasBackInjury = (plan.profile.injuries || []).includes('back');
    const holdDefault = isBeginner ? 30 : plankHoldSec;
    const stepReps = isBeginner ? 10 : 12;

    return `
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">💪 Trụ Cột 2: Bổ Trợ Sức Mạnh Tại Nhà (4 Bài Cốt Lõi)</h2>
          <span class="badge badge-brand">Cấp độ hiện tại: ${isBeginner ? 'Người mới (Không tạ)' : 'Trung cấp / Chuyên sâu (Có tải trọng)'}</span>
        </div>
        <p class="small text-secondary" style="margin:0;">Chỉ cần 35–40 phút tại nhà với bậc cầu thang và 1 chiếc ba lô đeo sách/nước để xây dựng bộ khung vững chắc cho leo dốc, thả dốc và phòng chống chấn thương khớp gối.</p>
      </div>

      <!-- 2 Bộ đếm giờ chuyên biệt cho Sức Mạnh: Step-Ups Tempo & Tổ hợp Plank -->
      <div class="grid-2">
        <section class="card">
          <h3 class="card-title">🪜 Bộ Đếm Nhịp Bước Bậc Cầu Thang (Step-Ups)</h3>
          <p class="small text-secondary">Chuẩn nhịp <strong>Lên 1 giây – Giữ 1 giây – Hạ chậm 3 giây</strong> (${stepReps} lần/chân) giúp xây cơ đùi trước phanh gối cực tốt khi thả dốc.</p>
          <div class="timer-box">
            <div id="step-status" class="timer-phase">Chân Trái — Lần 1/${stepReps}</div>
            <div id="step-label" style="font-size:1.45rem; font-weight:900; margin:0.4rem 0;">Sẵn sàng — Lên 1s / Giữ 1s / Hạ 3s</div>
            <div class="tempo-bar">
              <div id="seg-up" class="tempo-seg">LÊN 1s</div>
              <div id="seg-hold" class="tempo-seg">GIỮ 1s</div>
              <div id="seg-down" class="tempo-seg">HẠ CHẬM 3s</div>
            </div>
            <div class="timer-controls">
              <button type="button" id="step-start" class="btn btn-primary btn-sm">▶ Bắt đầu nhịp</button>
              <button type="button" id="step-pause" class="btn btn-outline btn-sm">⏸ Dừng</button>
              <button type="button" id="step-reset" class="btn btn-outline btn-sm">↺ Đặt lại</button>
            </div>
          </div>
        </section>

        <section class="card">
          <div class="card-header">
            <h3 class="card-title">🧱 Đồng Hồ Tổ Hợp Plank (3 Vòng)</h3>
            <select id="plank-sec-select" class="form-select" style="width:auto; min-height:36px; padding:0.2rem 0.6rem;">
              <option value="30" ${holdDefault === 30 ? 'selected' : ''}>30s / bên (Người mới)</option>
              <option value="45" ${holdDefault === 45 ? 'selected' : ''}>45s / bên (Chuẩn MED)</option>
              <option value="60" ${holdDefault === 60 ? 'selected' : ''}>60s / bên (Nâng cao)</option>
            </select>
          </div>
          <p class="small text-secondary">Tự động chuyển bên liên tục: <strong>Chính diện → Nghiêng trái → Nghiêng phải → Nghỉ 60 giây</strong> (lặp 3 vòng).</p>
          <div class="timer-box">
            <div id="plank-phase" class="timer-phase phase-work">Vòng 1/3 — PLANK CHÍNH DIỆN</div>
            <div id="plank-display" class="timer-display">00:${String(holdDefault).padStart(2, '0')}</div>
            <div id="plank-cue" class="timer-sub">Khuỷu tay thẳng dưới vai, siết bụng &amp; mông, giữ lưng thẳng tuyệt đối.</div>
            <div class="timer-controls">
              <button type="button" id="plank-start" class="btn btn-primary btn-sm">▶ Bắt đầu</button>
              <button type="button" id="plank-pause" class="btn btn-outline btn-sm">⏸ Dừng</button>
              <button type="button" id="plank-skip" class="btn btn-soft btn-sm">⏭ Chuyển bên</button>
              <button type="button" id="plank-reset" class="btn btn-outline btn-sm">↺ Đặt lại</button>
            </div>
          </div>
        </section>
      </div>

      <!-- Hướng dẫn chi tiết 4 bài sức mạnh cốt lõi -->
      <section class="grid-2">
        ${Data.STRENGTH_EXERCISES.map((ex) => {
          const useBeginnerVariant = isBeginner || (ex.id === 'swing_bridge' && hasBackInjury);
          const title = useBeginnerVariant ? ex.titleBeginner : ex.titleAdvanced;
          const sets = useBeginnerVariant ? ex.setsBeginner : ex.setsAdvanced;
          const posture = useBeginnerVariant ? ex.postureBeginner : ex.postureAdvanced;
          return `
            <article class="card">
              <div class="card-header">
                <span class="badge badge-brand">${esc(ex.code)}</span>
                <span class="badge badge-accent">${esc(sets)}</span>
              </div>
              <h3 style="font-size:1.08rem; margin-bottom:0.4rem;">${esc(title)}</h3>
              <p class="small"><strong>Nhóm cơ chính:</strong> ${esc(ex.muscle)}</p>
              <p class="small text-secondary"><strong>✅ Tư thế chuẩn:</strong> ${esc(posture)}</p>
              <p class="small text-secondary"><strong>🌬️ Hít thở:</strong> ${esc(ex.breathing)}</p>
              <div class="callout callout-warn" style="margin-bottom:0; margin-top:0.5rem;">
                <span class="small"><strong>⚠️ Lỗi sai cần tránh:</strong> ${esc(ex.mistakes)}</span>
              </div>
            </article>
          `;
        }).join('')}
      </section>
    `;
  }

  function bindStrengthPillarEvents(plan) {
    const isBeginner = plan.profile.level === 'beginner';
    const stepReps = isBeginner ? 10 : 12;

    const stepTimer = Timers.createStepUpTempoTimer('step_ups', stepReps, (s) => {
      const st = document.getElementById('step-status');
      const lb = document.getElementById('step-label');
      const up = document.getElementById('seg-up');
      const hd = document.getElementById('seg-hold');
      const dn = document.getElementById('seg-down');
      if (!st || !lb) return;
      st.textContent = s.completed ? '🎉 Hoàn thành cả 2 chân!' : `${s.leg} — Lần ${s.rep}/${s.totalReps}`;
      lb.textContent = s.label;
      up.className = 'tempo-seg' + (s.stage === 'up' ? ' active-up' : '');
      hd.className = 'tempo-seg' + (s.stage === 'hold' ? ' active-hold' : '');
      dn.className = 'tempo-seg' + (s.stage === 'down' ? ' active-down' : '');
    });
    document.getElementById('step-start').onclick = () => stepTimer.start();
    document.getElementById('step-pause').onclick = () => stepTimer.pause();
    document.getElementById('step-reset').onclick = () => stepTimer.reset();

    const plankSelect = document.getElementById('plank-sec-select');
    function initPlank(sec) {
      const plankTimer = Timers.createSequenceTimer('plank_combo', {
        phases: Timers.buildPlankPhases(sec, 3),
        onUpdate(s) {
          const ph = document.getElementById('plank-phase');
          const dp = document.getElementById('plank-display');
          const cu = document.getElementById('plank-cue');
          if (!ph || !dp || !cu) return;
          if (s.completed) {
            ph.textContent = '🎉 Hoàn thành xuất sắc 3 vòng Tổ hợp Plank!';
            ph.className = 'timer-phase';
            dp.textContent = '00:00';
            cu.textContent = 'Thả lỏng cơ bụng và giãn lưng tư thế em bé 30 giây.';
            return;
          }
          ph.textContent = s.currentPhase.label;
          ph.className = 'timer-phase ' + (s.currentPhase.phaseClass || '');
          dp.textContent = s.formatted;
          cu.textContent = s.currentPhase.cue;
        }
      });
      document.getElementById('plank-start').onclick = () => plankTimer.start();
      document.getElementById('plank-pause').onclick = () => plankTimer.pause();
      document.getElementById('plank-skip').onclick = () => plankTimer.skip();
      document.getElementById('plank-reset').onclick = () => plankTimer.reset();
    }

    initPlank(Number(plankSelect ? plankSelect.value : 45));
    if (plankSelect) {
      plankSelect.addEventListener('change', () => {
        plankHoldSec = Number(plankSelect.value);
        initPlank(plankHoldSec);
      });
    }
  }

  // =========================================================================
  // TAB 4: TRỤ CỘT 3 — DINH DƯỠNG & MÁY TÍNH NẠP NĂNG LƯỢNG
  // =========================================================================
  function renderNutritionPillarView(plan) {
    const mode = plan.profile.nutritionMode || 'slowcarb';
    const nut = Data.NUTRITION_PLANS[mode];
    const todayCheckin = Storage.getDayCheckin(state, plan.id, selectedDateISO);
    const fuel = Planner.calculateRaceFueling(fuelingState.hours, fuelingState.minutes, fuelingState.weather);

    return `
      <!-- Chế độ ăn hàng ngày & Ngày ăn xả -->
      <section class="card">
        <div class="card-header">
          <h2 class="card-title">🥗 Trụ Cột 3: Dinh Dưỡng Hàng Ngày</h2>
          <div style="display:flex; gap:0.4rem; flex-wrap:wrap;">
            <button type="button" class="btn btn-sm ${mode === 'slowcarb' ? 'btn-primary' : 'btn-outline'}" data-nut-mode="slowcarb">Slow-Carb (6+1 MED)</button>
            <button type="button" class="btn btn-sm ${mode === 'balanced' ? 'btn-primary' : 'btn-outline'}" data-nut-mode="balanced">Cân bằng (Người mới / Tốc độ)</button>
          </div>
        </div>
        <h3 style="color:var(--brand);">${esc(nut.name)}</h3>
        <p class="small text-secondary">${esc(nut.summary)}</p>

        <div class="callout" style="margin-top:0.75rem;">
          <strong>Nguyên tắc cốt lõi:</strong>
          <ul class="small" style="margin:0.4rem 0 0 1.2rem; padding:0;">
            ${nut.rules.map((r) => `<li style="margin-bottom:0.25rem;">${esc(r)}</li>`).join('')}
          </ul>
        </div>

        <div class="grid-2 mt-2">
          ${nut.meals
            .map(
              (m) => `
            <div style="border:1px solid var(--border); border-radius:var(--radius-sm); padding:0.85rem; background:var(--bg-subtle);">
              <strong style="color:var(--brand);">${esc(m.time)}</strong>
              <p class="small text-secondary" style="margin:0.35rem 0 0;">${esc(m.menu)}</p>
            </div>`
            )
            .join('')}
        </div>

        ${
          mode === 'slowcarb'
            ? `<div class="callout callout-warn mt-2" style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:0.75rem; margin-bottom:0;">
                <div>
                  <strong>🎉 Bộ đánh dấu Ngày Ăn Xả (Cheat Day) — Sau buổi chạy dài cuối tuần</strong>
                  <p class="small text-secondary" style="margin:0.2rem 0 0;">Đang xem ngày ${Planner.formatVNDate(selectedDateISO)}. Đánh dấu để ghi nhận ngày nạp xả trong tuần.</p>
                </div>
                <label style="display:flex; align-items:center; gap:0.5rem; font-weight:700; cursor:pointer;">
                  <input type="checkbox" id="cheat-day-toggle" class="checkin-checkbox" ${todayCheckin.cheatDay ? 'checked' : ''}>
                  <span>Hôm nay là Ngày ăn xả</span>
                </label>
              </div>`
            : ''
        }
      </section>

      <!-- Máy tính nạp năng lượng đường chạy (Race Fueling Calculator) -->
      <section class="card" id="race-fueling-card">
        <div class="card-header">
          <h2 class="card-title">🍌 Máy Tính Nạp Năng Lượng Đường Chạy (Race Fueling)</h2>
          <span class="badge badge-accent">Uống mỗi 15p • Ăn mỗi 45p</span>
        </div>
        <p class="small text-secondary">Nhập thời gian dự kiến của buổi chạy dài hoặc ngày thi đấu để tính chính xác lượng nước, viên muối điện giải và khẩu phần đồ ăn thật (nửa đầu) + Gel năng lượng (nửa sau).</p>

        <div class="grid-3 mt-1">
          <div class="form-group" style="margin-bottom:0;">
            <label for="fuel-hours" class="form-label">Số giờ dự kiến</label>
            <input type="number" id="fuel-hours" class="form-input" min="0" max="36" value="${fuelingState.hours}">
          </div>
          <div class="form-group" style="margin-bottom:0;">
            <label for="fuel-mins" class="form-label">Số phút thêm</label>
            <input type="number" id="fuel-mins" class="form-input" min="0" max="59" step="5" value="${fuelingState.minutes}">
          </div>
          <div class="form-group" style="margin-bottom:0;">
            <label for="fuel-weather" class="form-label">Thời tiết đường chạy</label>
            <select id="fuel-weather" class="form-select">
              <option value="normal" ${fuelingState.weather === 'normal' ? 'selected' : ''}>Mát mẻ / Bình thường</option>
              <option value="hot" ${fuelingState.weather === 'hot' ? 'selected' : ''}>Nắng nóng / Ẩm cao</option>
            </select>
          </div>
        </div>

        <div style="display:flex; flex-wrap:wrap; gap:0.45rem; margin-top:0.75rem;">
          <button type="button" class="btn btn-soft btn-sm" data-fuel-preset="2,0">Chạy dài 2 giờ</button>
          <button type="button" class="btn btn-soft btn-sm" data-fuel-preset="4,0">Chạy dài 4 giờ</button>
          <button type="button" class="btn btn-soft btn-sm" data-fuel-preset="10,30">Ultra 55km (10h30)</button>
        </div>

        <div id="fuel-result-area" class="mt-2">
          ${renderFuelingResultHTML(fuel)}
        </div>
      </section>
    `;
  }

  function renderFuelingResultHTML(fuel) {
    return `
      <div class="stat-grid">
        <div class="stat-tile">
          <div class="stat-lbl">💧 Tổng nước (${esc(fuel.waterPerHrText)})</div>
          <div class="stat-val">${esc(fuel.waterTotalText)}</div>
          <div class="small text-muted">Nhắc: ${esc(fuel.sipPer15MinText)}</div>
        </div>
        <div class="stat-tile">
          <div class="stat-lbl">🧂 Muối điện giải (1-2v/giờ)</div>
          <div class="stat-val">${esc(fuel.saltTotalText)}</div>
          <div class="small text-muted">${esc(fuel.sodiumTotalText)}</div>
        </div>
        <div class="stat-tile">
          <div class="stat-lbl">⚡ Tổng Carb (45-60g/giờ)</div>
          <div class="stat-val">${esc(fuel.carbTotalText)}</div>
          <div class="small text-muted">Chia thành ${fuel.feedCount} lần ăn (mỗi 45p)</div>
        </div>
        <div class="stat-tile">
          <div class="stat-lbl">⏱️ Tổng thời lượng</div>
          <div class="stat-val">${Planner.formatDuration(fuel.totalMins)}</div>
          <div class="small text-muted">Nửa đầu: ${fuel.firstHalfCount} lần • Nửa sau: ${fuel.secondHalfCount} lần</div>
        </div>
      </div>

      <div class="grid-2 mt-2">
        <div class="callout" style="margin-bottom:0;">
          <strong>🍠 Chiến thuật Nửa Đầu — Đồ Ăn Thật (Dễ chịu dạ dày):</strong>
          <ul class="small" style="margin:0.4rem 0 0 1.2rem; padding:0;">
            <li>Chuối tiêu chín: <strong>${fuel.foodPack.bananas} quả</strong> (~25g carb/quả)</li>
            <li>Khoai lang luộc: <strong>${fuel.foodPack.sweetPotatoGrams}g</strong> (~25g carb/100g)</li>
            <li>Lương khô quân đội / hạt: <strong>${fuel.foodPack.dryRationBars} thanh</strong> (~30g carb/thanh)</li>
          </ul>
        </div>
        <div class="callout callout-info" style="margin-bottom:0;">
          <strong>⚡ Chiến thuật Nửa Sau — Gel Năng Lượng (Hấp thụ nhanh):</strong>
          <ul class="small" style="margin:0.4rem 0 0 1.2rem; padding:0;">
            <li>Gel năng lượng: <strong>${fuel.foodPack.gels} gói</strong> (~24g carb/gói, uống kèm 150ml nước lọc)</li>
            <li>Khi mệt ở nửa cuối, dạ dày tiêu hóa đồ rắn chậm lại — chuyển hoàn toàn sang Gel/nước đường giúp tránh đau bụng và sập nguồn (bonk).</li>
          </ul>
        </div>
      </div>

      ${
        fuel.timeline.length
          ? `<details class="mt-2" open>
              <summary style="cursor:pointer; font-weight:700; color:var(--brand);">📋 Lịch nạp chi tiết từng mốc 45 phút (${fuel.timeline.length} mốc)</summary>
              <div style="overflow-x:auto; margin-top:0.5rem;">
                <table class="schedule-table">
                  <thead>
                    <tr>
                      <th>Mốc giờ</th>
                      <th>Giai đoạn</th>
                      <th>Khẩu phần ăn</th>
                      <th>Nước &amp; Điện giải</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${fuel.timeline
                      .map(
                        (row) => `
                      <tr>
                        <td><strong>${esc(row.timeLabel)}</strong></td>
                        <td><span class="badge ${row.phase.includes('Gel') ? 'badge-info' : 'badge-brand'}">${esc(row.phase)}</span></td>
                        <td>${esc(row.item)}</td>
                        <td class="small">${esc(row.salt)}</td>
                      </tr>`
                      )
                      .join('')}
                  </tbody>
                </table>
              </div>
            </details>`
          : ''
      }
    `;
  }

  function bindNutritionPillarEvents(plan) {
    document.querySelectorAll('[data-nut-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const newMode = btn.dataset.nutMode;
        plan.profile.nutritionMode = newMode;
        // Cập nhật nhẹ nhãn dinh dưỡng trong lịch hiện tại mà giữ nguyên các buổi tập
        const txtBase =
          newMode === 'slowcarb'
            ? 'Slow-Carb: 30g đạm trong 30p sáng + đạm nạc, họ đậu, rau xanh (không tinh bột trắng)'
            : 'Cân bằng: 25-30g đạm sáng + gạo lứt/khoai lang, đạm nạc & nhiều rau xanh';
        plan.weeks.forEach((w) => {
          w.days.forEach((d) => {
            if (d.session.type !== 'long_run' && d.session.type !== 'race') {
              d.session.nutrition = txtBase;
              d.session.isCheatDay = false;
            } else if (d.session.type === 'long_run') {
              d.session.isCheatDay = newMode === 'slowcarb';
              d.session.nutrition =
                newMode === 'slowcarb'
                  ? 'Nạp năng lượng đường chạy (45-60g carb/giờ) + NGÀY ĂN XẢ (Cheat Day) sau khi hoàn thành bài dài!'
                  : 'Nạp năng lượng đường chạy (45-60g carb/giờ) + bữa phục hồi giàu tinh bột & đạm trong 45 phút sau chạy.';
            }
          });
        });
        Storage.saveState(state);
        renderCurrentView();
        showToast(newMode === 'slowcarb' ? 'Đã chuyển sang thực đơn Slow-Carb (6+1).' : 'Đã chuyển sang thực đơn Cân bằng.');
      });
    });

    const cheatToggle = document.getElementById('cheat-day-toggle');
    if (cheatToggle) {
      cheatToggle.addEventListener('change', () => {
        const c = Storage.getDayCheckin(state, plan.id, selectedDateISO);
        c.cheatDay = cheatToggle.checked;
        Storage.saveState(state);
        showToast(cheatToggle.checked ? 'Đã đánh dấu Ngày ăn xả!' : 'Đã bỏ đánh dấu Ngày ăn xả.');
      });
    }

    function recalcFueling() {
      const h = document.getElementById('fuel-hours');
      const m = document.getElementById('fuel-mins');
      const w = document.getElementById('fuel-weather');
      fuelingState = {
        hours: Math.max(0, Number(h.value) || 0),
        minutes: Math.max(0, Math.min(59, Number(m.value) || 0)),
        weather: w.value
      };
      const fuel = Planner.calculateRaceFueling(fuelingState.hours, fuelingState.minutes, fuelingState.weather);
      const area = document.getElementById('fuel-result-area');
      if (area) area.innerHTML = renderFuelingResultHTML(fuel);
    }

    ['fuel-hours', 'fuel-mins', 'fuel-weather'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('input', recalcFueling);
      if (el) el.addEventListener('change', recalcFueling);
    });

    document.querySelectorAll('[data-fuel-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [h, m] = btn.dataset.fuelPreset.split(',').map(Number);
        document.getElementById('fuel-hours').value = h;
        document.getElementById('fuel-mins').value = m;
        recalcFueling();
      });
    });
  }

  // =========================================================================
  // TAB 5: TRỤ CỘT 4 — NGỦ, NGHỈ & PHỤC HỒI SÂU (RECOVERY HUB)
  // =========================================================================
  function renderRecoveryPillarView(plan) {
    const checkin = Storage.getDayCheckin(state, plan.id, selectedDateISO);
    checkin.evening = checkin.evening || {};

    return `
      <section class="card">
        <div class="card-header">
          <h2 class="card-title">😴 Trụ Cột 4: Ngủ Sâu &amp; Checklist Buổi Tối</h2>
          <span class="badge badge-purple">Ngày ${Planner.formatVNDate(selectedDateISO)}</span>
        </div>
        <p class="small text-secondary">Chạy bộ chỉ tạo kích thích — cơ bắp thực sự khỏe lên và sửa chữa vi tổn thương khi bạn ngủ sâu 7–8 tiếng.</p>

        <div class="grid-2 mt-1">
          ${Data.EVENING_CHECKLIST.map(
            (item) => `
            <label class="choice-card">
              <input type="checkbox" data-evening-id="${esc(item.id)}" ${checkin.evening[item.id] ? 'checked' : ''}>
              <div>
                <strong>${esc(item.label)}</strong>
                <div class="small text-muted">${esc(item.note)}</div>
              </div>
            </label>`
          ).join('')}
        </div>

        <div style="display:flex; flex-wrap:wrap; align-items:center; gap:0.75rem; margin-top:1rem;">
          <label for="sleep-hours-input" style="font-weight:700;">Ghi nhận số giờ ngủ đêm qua:</label>
          <input type="number" id="sleep-hours-input" class="form-input" style="width:120px;" min="3" max="12" step="0.5" placeholder="7.5" value="${esc(checkin.sleepHours || '')}">
          <span class="small text-muted">giờ (khuyên dùng 7–8 giờ)</span>
        </div>
      </section>

      <!-- Phục hồi sau bài chạy dài: Ngâm chân & Tắm tương phản -->
      <div class="grid-2">
        <section class="card">
          <h3 class="card-title">🦶 Ngâm Chân Nước Ấm 40–42°C Muối Gừng (15p)</h3>
          <p class="small text-secondary">Pha nước ấm 40–42°C (ấm dễ chịu, không bỏng) với 1 nắm muối hạt và vài lát gừng đập dập. Giúp giãn mạch máu bàn chân, giảm căng gân Achilles và dễ ngủ.</p>
          <div class="timer-box">
            <div id="soak-phase" class="timer-phase">Ngâm chân thư giãn — 15 phút</div>
            <div id="soak-display" class="timer-display">15:00</div>
            <div id="soak-cue" class="timer-sub">Thả lỏng vai, hít thở sâu chậm 4 giây vào — 6 giây ra.</div>
            <div class="timer-controls">
              <button type="button" id="soak-start" class="btn btn-primary btn-sm">▶ Bắt đầu 15p</button>
              <button type="button" id="soak-pause" class="btn btn-outline btn-sm">⏸ Dừng</button>
              <button type="button" id="soak-reset" class="btn btn-outline btn-sm">↺ Đặt lại</button>
            </div>
          </div>
        </section>

        <section class="card">
          <div class="card-header">
            <h3 class="card-title">🚿 Tắm Tương Phản Nóng–Lạnh</h3>
            <select id="contrast-rounds-select" class="form-select" style="width:auto; min-height:36px; padding:0.2rem 0.6rem;">
              <option value="3" ${contrastRounds === 3 ? 'selected' : ''}>3 vòng (9 phút)</option>
              <option value="4" ${contrastRounds === 4 ? 'selected' : ''}>4 vòng (12 phút)</option>
            </select>
          </div>
          <p class="small text-secondary">Luân phiên <strong>2 phút nước ấm / 1 phút nước lạnh</strong> lên bắp chân và đùi sau buổi chạy dài giúp bơm đẩy axit lactic và giảm sưng mỏi.</p>
          <div class="timer-box">
            <div id="contrast-phase" class="timer-phase phase-work">Vòng 1/${contrastRounds} — NƯỚC ẤM (2 phút)</div>
            <div id="contrast-display" class="timer-display">02:00</div>
            <div id="contrast-cue" class="timer-sub">Xả nước ấm dễ chịu (38-40°C) lên bắp chân, đùi và thắt lưng.</div>
            <div class="timer-controls">
              <button type="button" id="contrast-start" class="btn btn-primary btn-sm">▶ Bắt đầu</button>
              <button type="button" id="contrast-pause" class="btn btn-outline btn-sm">⏸ Dừng</button>
              <button type="button" id="contrast-skip" class="btn btn-soft btn-sm">⏭ Chuyển pha</button>
              <button type="button" id="contrast-reset" class="btn btn-outline btn-sm">↺ Đặt lại</button>
            </div>
          </div>
        </section>
      </div>

      <!-- Đồng hồ tự lăn giãn cơ 15 phút (Foam Rolling) -->
      <section class="card">
        <div class="card-header">
          <h3 class="card-title">🧘 Đồng Hồ Tự Lăn Giãn Cơ 15 Phút (Foam Rolling)</h3>
          <span class="badge badge-info">Bắp chân 3p • Đùi trước 4p • ITB 4p • Mông 4p</span>
        </div>
        <div class="timer-box">
          <div id="foam-phase" class="timer-phase">${esc(Data.FOAM_ROLLING_STEPS[0].name)}</div>
          <div id="foam-display" class="timer-display">03:00</div>
          <div id="foam-cue" class="timer-sub">${esc(Data.FOAM_ROLLING_STEPS[0].cue)}</div>
          <div class="timer-controls">
            <button type="button" id="foam-start" class="btn btn-primary">▶ Bắt đầu 15 phút</button>
            <button type="button" id="foam-pause" class="btn btn-outline">⏸ Tạm dừng</button>
            <button type="button" id="foam-skip" class="btn btn-soft">⏭ Nhóm cơ tiếp</button>
            <button type="button" id="foam-reset" class="btn btn-outline">↺ Đặt lại</button>
          </div>
        </div>
        <div class="grid-4 mt-2">
          ${Data.FOAM_ROLLING_STEPS.map(
            (st) => `
            <div style="border:1px solid var(--border); border-radius:var(--radius-sm); padding:0.75rem; background:var(--bg-subtle);">
              <strong class="small" style="color:var(--brand);">${esc(st.name)}</strong>
              <p class="small text-muted" style="margin:0.3rem 0 0;">${esc(st.cue)}</p>
            </div>`
          ).join('')}
        </div>
      </section>
    `;
  }

  function bindRecoveryPillarEvents(plan) {
    document.querySelectorAll('[data-evening-id]').forEach((cb) => {
      cb.addEventListener('change', () => {
        const c = Storage.getDayCheckin(state, plan.id, selectedDateISO);
        c.evening = c.evening || {};
        c.evening[cb.dataset.eveningId] = cb.checked;
        // Nếu đủ 4 mục buổi tối -> tự động tích luôn mục Giấc ngủ của ngày hôm nay
        const allEvening = Data.EVENING_CHECKLIST.every((it) => c.evening[it.id]);
        if (allEvening) c.sleep = true;
        Storage.saveState(state);
      });
    });

    const sleepInput = document.getElementById('sleep-hours-input');
    if (sleepInput) {
      sleepInput.addEventListener('change', () => {
        const c = Storage.getDayCheckin(state, plan.id, selectedDateISO);
        c.sleepHours = sleepInput.value;
        if (Number(sleepInput.value) >= 7) c.sleep = true;
        Storage.saveState(state);
        showToast('Đã lưu số giờ ngủ.');
      });
    }

    // Foot soak 15m
    const soakTimer = Timers.createSequenceTimer('foot_soak', {
      phases: [{ label: 'Ngâm chân nước ấm 40–42°C muối gừng', phaseClass: 'phase-rest', seconds: 900, cue: 'Giữ bàn chân ấm êm, thả lỏng toàn bộ cẳng chân.' }],
      onUpdate(s) {
        const ph = document.getElementById('soak-phase');
        const dp = document.getElementById('soak-display');
        if (!ph || !dp) return;
        ph.textContent = s.completed ? '✅ Đã xong 15 phút ngâm chân! Lau khô và giữ ấm chân.' : s.currentPhase.label;
        dp.textContent = s.completed ? '00:00' : s.formatted;
      }
    });
    document.getElementById('soak-start').onclick = () => soakTimer.start();
    document.getElementById('soak-pause').onclick = () => soakTimer.pause();
    document.getElementById('soak-reset').onclick = () => soakTimer.reset();

    // Contrast shower
    const contrastSelect = document.getElementById('contrast-rounds-select');
    function initContrast(rounds) {
      const cTimer = Timers.createSequenceTimer('contrast_shower', {
        phases: Timers.buildContrastShowerPhases(rounds),
        onUpdate(s) {
          const ph = document.getElementById('contrast-phase');
          const dp = document.getElementById('contrast-display');
          const cu = document.getElementById('contrast-cue');
          if (!ph || !dp || !cu) return;
          if (s.completed) {
            ph.textContent = '✅ Hoàn thành Tắm tương phản nóng–lạnh!';
            ph.className = 'timer-phase';
            dp.textContent = '00:00';
            cu.textContent = 'Lau khô người, mặc áo ấm và uống nước bổ sung.';
            return;
          }
          ph.textContent = s.currentPhase.label;
          ph.className = 'timer-phase ' + (s.currentPhase.phaseClass || '');
          dp.textContent = s.formatted;
          cu.textContent = s.currentPhase.cue;
        }
      });
      document.getElementById('contrast-start').onclick = () => cTimer.start();
      document.getElementById('contrast-pause').onclick = () => cTimer.pause();
      document.getElementById('contrast-skip').onclick = () => cTimer.skip();
      document.getElementById('contrast-reset').onclick = () => cTimer.reset();
    }
    initContrast(Number(contrastSelect ? contrastSelect.value : 3));
    if (contrastSelect) {
      contrastSelect.addEventListener('change', () => {
        contrastRounds = Number(contrastSelect.value);
        initContrast(contrastRounds);
      });
    }

    // Foam rolling 15m
    const foamTimer = Timers.createSequenceTimer('foam_rolling', {
      phases: Data.FOAM_ROLLING_STEPS.map((st) => ({ label: st.name, phaseClass: 'phase-work', seconds: st.seconds, cue: st.cue })),
      onUpdate(s) {
        const ph = document.getElementById('foam-phase');
        const dp = document.getElementById('foam-display');
        const cu = document.getElementById('foam-cue');
        if (!ph || !dp || !cu) return;
        ph.textContent = s.completed ? '🎉 Hoàn thành 15 phút tự lăn giãn cơ!' : s.currentPhase.label;
        dp.textContent = s.completed ? '00:00' : s.formatted;
        cu.textContent = s.completed ? 'Đôi chân đã nhẹ nhàng hơn rất nhiều — chúc bạn ngủ sâu!' : s.currentPhase.cue;
      }
    });
    document.getElementById('foam-start').onclick = () => foamTimer.start();
    document.getElementById('foam-pause').onclick = () => foamTimer.pause();
    document.getElementById('foam-skip').onclick = () => foamTimer.skip();
    document.getElementById('foam-reset').onclick = () => foamTimer.reset();
  }

  // =========================================================================
  // TAB 6: LỊCH BIỂU TOÀN KHÓA & TIỆN ÍCH XUẤT BẢN
  // =========================================================================
  function renderScheduleView(plan) {
    const todayISO = Storage.getTodayISO();
    const weeksToShow =
      scheduleWeekFilter === 'all'
        ? plan.weeks
        : plan.weeks.filter((w) => String(w.weekNum) === String(scheduleWeekFilter));

    const bpm = plan.profile.bpm || Planner.computeBpm(plan.profile.easyHr);

    const weeksHtml = weeksToShow
      .map((week) => {
        const rowsDesktop = week.days
          .map((d) => {
            const c = Storage.getDayCheckin(state, plan.id, d.dateISO);
            const isToday = d.dateISO === todayISO;
            const s = d.session;
            return `
              <tr class="${isToday ? 'is-today-row' : ''}">
                <td style="white-space:nowrap;">
                  <strong>${esc(d.dowFull)}</strong><br>
                  <span class="small text-muted">${esc(d.dateVN)}</span>
                  ${isToday ? '<br><span class="badge badge-accent">Hôm nay</span>' : ''}
                </td>
                <td>
                  <span class="badge ${s.type === 'race' ? 'badge-danger' : s.type === 'long_run' ? 'badge-accent' : s.type === 'strength' ? 'badge-info' : 'badge-brand'}">${esc(s.tag)}</span>
                  <div style="font-weight:700; margin-top:0.25rem;">${esc(s.title)}</div>
                  <div class="small" style="color:var(--danger); font-weight:700;">❤️ ${esc(s.bpmText)}</div>
                  <div class="small text-secondary">${esc(s.detail)}</div>
                </td>
                <td class="small">${esc(s.nutrition)}</td>
                <td class="small">${esc(s.recovery)}</td>
                <td style="text-align:center; white-space:nowrap;">
                  <label style="display:inline-flex; align-items:center; gap:0.35rem; cursor:pointer;">
                    <input type="checkbox" class="checkin-checkbox" data-sched-check="${esc(d.dateISO)}" ${c.run ? 'checked' : ''}>
                    <span class="small">${c.run ? 'Xong' : 'Chưa'}</span>
                  </label>
                </td>
              </tr>`;
          })
          .join('');

        const cardsMobile = week.days
          .map((d) => {
            const c = Storage.getDayCheckin(state, plan.id, d.dateISO);
            const isToday = d.dateISO === todayISO;
            const s = d.session;
            return `
              <article class="schedule-day-card ${isToday ? 'is-today-row' : ''}">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem; margin-bottom:0.4rem;">
                  <div>
                    <strong>${esc(d.dowFull)} (${esc(d.dateShort)})</strong>
                    ${isToday ? ' <span class="badge badge-accent">Hôm nay</span>' : ''}
                  </div>
                  <label style="display:flex; align-items:center; gap:0.35rem; font-weight:700; font-size:0.85rem;">
                    <input type="checkbox" class="checkin-checkbox" data-sched-check="${esc(d.dateISO)}" ${c.run ? 'checked' : ''}>
                    <span>${c.run ? 'Đã tập' : 'Đánh dấu'}</span>
                  </label>
                </div>
                <div style="margin-bottom:0.35rem;">
                  <span class="badge badge-brand">${esc(s.tag)}</span>
                  <span class="bpm-chip" style="margin-left:0.25rem;">❤️ ${esc(s.bpmText)}</span>
                </div>
                <p style="font-weight:700; margin-bottom:0.25rem;">${esc(s.title)}</p>
                <p class="small text-secondary" style="margin-bottom:0.35rem;">${esc(s.detail)}</p>
                <p class="small" style="margin-bottom:0.2rem;"><strong>🥗 Dinh dưỡng:</strong> ${esc(s.nutrition)}</p>
                <p class="small" style="margin-bottom:0;"><strong>😴 Phục hồi:</strong> ${esc(s.recovery)}</p>
              </article>`;
          })
          .join('');

        return `
          <div class="week-banner">
            <div>
              <strong>Tuần ${week.weekNum}/${plan.weeks.length}: ${esc(week.phaseLabel)}</strong>
              <span class="small text-secondary"> • Tổng dự kiến: ~${Planner.formatDuration(week.totalMins)} • Biến tốc dốc: ${week.hillReps} hiệp</span>
            </div>
            <div class="no-print" style="display:flex; align-items:center; gap:0.35rem; flex-wrap:wrap;">
              <select class="form-select" style="width:auto; min-height:34px; padding:0.2rem 0.5rem; font-size:0.82rem;" id="swap-a-${week.weekNum}" aria-label="Ngày đổi thứ nhất">
                ${week.days.map((d, idx) => `<option value="${idx}" ${d.session.type === 'long_run' ? 'selected' : ''}>${esc(d.dowShort)} (${esc(d.session.tag)})</option>`).join('')}
              </select>
              <span class="small">⇄</span>
              <select class="form-select" style="width:auto; min-height:34px; padding:0.2rem 0.5rem; font-size:0.82rem;" id="swap-b-${week.weekNum}" aria-label="Ngày đổi thứ hai">
                ${week.days.map((d, idx) => `<option value="${idx}" ${d.dow === 6 ? 'selected' : ''}>${esc(d.dowShort)} (${esc(d.session.tag)})</option>`).join('')}
              </select>
              <button type="button" class="btn btn-soft btn-sm" data-swap-week="${week.weekNum}">🔄 Đổi ngày tập</button>
            </div>
          </div>

          <div class="schedule-table-wrap">
            <table class="schedule-table">
              <thead>
                <tr>
                  <th>Tuần / Ngày</th>
                  <th>Tập luyện (Kèm nhịp tim bpm)</th>
                  <th>Dinh dưỡng</th>
                  <th>Phục hồi</th>
                  <th>Đánh dấu</th>
                </tr>
              </thead>
              <tbody>${rowsDesktop}</tbody>
            </table>
          </div>

          <div class="schedule-mobile-list">${cardsMobile}</div>
        `;
      })
      .join('');

    return `
      <!-- Header chỉ hiện khi in / xuất PDF -->
      <div class="print-only-header">
        <h2>GIÁO ÁN CHẠY BỘ 4 TRỤ CỘT: ${esc(plan.profile.name)}</h2>
        <p>Mục tiêu: ${esc(plan.profile.goalTime)} | Từ ${Planner.formatVNDate(plan.profile.startDate)} đến Race Day ${Planner.formatVNDate(plan.profile.raceDate)} (${plan.weeks.length} tuần) | Nhịp tim chạy dễ: ${esc(bpm.easy)} | Biến tốc dốc: ${esc(bpm.hillSprint)}</p>
      </div>

      <section class="card no-print">
        <div class="card-header">
          <h2 class="card-title">📅 Lịch Biểu Toàn Khóa &amp; Tiện Ích Xuất Bản</h2>
          <span class="badge badge-brand">${plan.weeks.length} tuần • ${plan.profile.sessionsPerWeek} buổi/tuần</span>
        </div>

        <div style="display:flex; flex-wrap:wrap; gap:0.5rem; align-items:center; justify-content:space-between;">
          <div style="display:flex; align-items:center; gap:0.5rem; flex-wrap:wrap;">
            <label for="week-filter-select" class="small" style="font-weight:700;">Lọc theo tuần:</label>
            <select id="week-filter-select" class="form-select" style="width:auto; min-height:38px; padding:0.25rem 0.65rem;">
              <option value="all" ${scheduleWeekFilter === 'all' ? 'selected' : ''}>Hiển thị tất cả ${plan.weeks.length} tuần</option>
              ${plan.weeks
                .map(
                  (w) =>
                    `<option value="${w.weekNum}" ${String(scheduleWeekFilter) === String(w.weekNum) ? 'selected' : ''}>Tuần ${w.weekNum} — ${esc(w.phaseLabel)}</option>`
                )
                .join('')}
            </select>
          </div>

          <div style="display:flex; flex-wrap:wrap; gap:0.45rem;">
            <button type="button" id="btn-copy-checklist" class="btn btn-soft btn-sm">📋 Sao chép Checklist</button>
            <button type="button" id="btn-print-pdf" class="btn btn-primary btn-sm">🖨️ In / Xuất PDF giáo án</button>
            <button type="button" id="btn-export-json" class="btn btn-outline btn-sm">💾 Sao lưu JSON</button>
            <button type="button" id="btn-import-json" class="btn btn-outline btn-sm">📂 Khôi phục JSON</button>
            ${
              state.plans.length > 1
                ? `<button type="button" id="btn-delete-plan" class="btn btn-danger-outline btn-sm">🗑️ Xóa giáo án này</button>`
                : ''
            }
          </div>
        </div>
      </section>

      ${weeksHtml}
    `;
  }

  function buildChecklistMarkdown(plan) {
    const weeks =
      scheduleWeekFilter === 'all'
        ? plan.weeks
        : plan.weeks.filter((w) => String(w.weekNum) === String(scheduleWeekFilter));
    const lines = [
      `GIÁO ÁN CHẠY BỘ 4 TRỤ CỘT: ${plan.profile.name}`,
      `Mục tiêu: ${plan.profile.goalTime} | Race Day: ${Planner.formatVNDate(plan.profile.raceDate)} (${plan.weeks.length} tuần)`,
      ''
    ];
    weeks.forEach((w) => {
      lines.push(`=== TUẦN ${w.weekNum}: ${w.phaseLabel} ===`);
      w.days.forEach((d) => {
        const c = Storage.getDayCheckin(state, plan.id, d.dateISO);
        const mark = c.run ? '[x]' : '[ ]';
        lines.push(`${mark} ${d.dowFull} (${d.dateShort}): ${d.session.title} [${d.session.bpmText}]`);
        lines.push(`    - Dinh dưỡng: ${d.session.nutrition}`);
        lines.push(`    - Phục hồi: ${d.session.recovery}`);
      });
      lines.push('');
    });
    return lines.join('\n');
  }

  function bindScheduleEvents(plan) {
    const filterEl = document.getElementById('week-filter-select');
    if (filterEl) {
      filterEl.addEventListener('change', () => {
        scheduleWeekFilter = filterEl.value;
        renderCurrentView();
      });
    }

    document.querySelectorAll('[data-sched-check]').forEach((cb) => {
      cb.addEventListener('change', () => {
        const iso = cb.dataset.schedCheck;
        const c = Storage.getDayCheckin(state, plan.id, iso);
        c.run = cb.checked;
        Storage.saveState(state);
        renderCurrentView();
      });
    });

    document.querySelectorAll('[data-swap-week]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const wNum = Number(btn.dataset.swapWeek);
        const idxA = Number(document.getElementById(`swap-a-${wNum}`).value);
        const idxB = Number(document.getElementById(`swap-b-${wNum}`).value);
        if (idxA === idxB) {
          showToast('Vui lòng chọn 2 ngày khác nhau để hoán đổi.');
          return;
        }
        if (Planner.swapDaysInWeek(plan, wNum, idxA, idxB)) {
          Storage.saveState(state);
          renderCurrentView();
          showToast(`Đã hoán đổi lịch tập trong Tuần ${wNum}!`);
        }
      });
    });

    const copyBtn = document.getElementById('btn-copy-checklist');
    if (copyBtn) {
      copyBtn.addEventListener('click', () => {
        const text = buildChecklistMarkdown(plan);
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard
            .writeText(text)
            .then(() => showToast('Đã sao chép Checklist! Bạn có thể dán vào Zalo / Keep / Notion.'))
            .catch(() => fallbackCopy(text));
        } else {
          fallbackCopy(text);
        }
      });
    }

    const printBtn = document.getElementById('btn-print-pdf');
    if (printBtn) {
      printBtn.addEventListener('click', () => window.print());
    }

    const exportBtn = document.getElementById('btn-export-json');
    if (exportBtn) {
      exportBtn.addEventListener('click', () => {
        Storage.exportBackupJSON(state);
        showToast('Đã tải xuống tệp sao lưu JSON!');
      });
    }

    const importBtn = document.getElementById('btn-import-json');
    if (importBtn) {
      importBtn.addEventListener('click', () => {
        document.getElementById('json-import-input').click();
      });
    }

    const delBtn = document.getElementById('btn-delete-plan');
    if (delBtn) {
      delBtn.addEventListener('click', () => {
        if (state.plans.length <= 1) return;
        if (!confirm(`Bạn có chắc muốn xóa giáo án "${plan.profile.name}"?`)) return;
        state.plans = state.plans.filter((p) => p.id !== plan.id);
        state.activePlanId = state.plans[0].id;
        Storage.saveState(state);
        renderPlanSelector();
        renderCurrentView();
        showToast('Đã xóa giáo án.');
      });
    }
  }

  function fallbackCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      showToast('Đã sao chép Checklist vào bộ nhớ tạm!');
    } catch (e) {
      showToast('Không thể sao chép tự động — hãy thử lại.');
    }
    document.body.removeChild(ta);
  }

  // =========================================================================
  // ONBOARDING WIZARD 5 BƯỚC (TẠO / SỬA GIÁO ÁN CÁ NHÂN HÓA)
  // =========================================================================
  function openWizard(editPlan) {
    const today = Storage.getTodayISO();
    const defaultRace = Planner.formatISODate(Planner.addDays(Planner.parseISODate(today), 56)); // 8 tuần mặc định

    wizardState.open = true;
    wizardState.step = 1;
    wizardState.editingPlanId = editPlan ? editPlan.id : null;
    wizardState.draft = editPlan
      ? JSON.parse(JSON.stringify(editPlan.profile))
      : {
          name: '',
          distanceId: '5k',
          goalTime: 'Hoàn thành vui khỏe (30-40 phút)',
          startDate: today,
          raceDate: defaultRace,
          level: 'beginner',
          sessionsPerWeek: 4,
          longRunDay: 0,
          terrain: 'road',
          easyHr: 135,
          philosophy: 'med',
          nutritionMode: 'slowcarb',
          injuries: []
        };

    document.getElementById('wizard-modal').classList.remove('hidden');
    renderWizard();
  }

  function closeWizard() {
    wizardState.open = false;
    document.getElementById('wizard-modal').classList.add('hidden');
  }

  function renderWizard() {
    const root = document.getElementById('wizard-content');
    const d = wizardState.draft;
    const step = wizardState.step;
    const weeksCalc = Planner.calculateTotalWeeks(d.startDate, d.raceDate);
    const bpmPreview = Planner.computeBpm(d.easyHr);

    const progressPills = [1, 2, 3, 4, 5]
      .map((i) => `<div class="wizard-step-pill ${i < step ? 'done' : i === step ? 'active' : ''}"></div>`)
      .join('');

    let bodyHtml = '';
    if (step === 1) {
      bodyHtml = `
        <h3>Bước 1/5: Mục tiêu &amp; Thời hạn thi đấu</h3>
        <div class="form-group">
          <label for="wiz-distance" class="form-label">Chọn cự ly mục tiêu</label>
          <select id="wiz-distance" class="form-select">
            ${Data.DISTANCES.map((dist) => `<option value="${dist.id}" ${d.distanceId === dist.id ? 'selected' : ''}>${esc(dist.label)}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label for="wiz-goal" class="form-label">Mục tiêu thời gian / thành tích</label>
          <input type="text" id="wiz-goal" class="form-input" value="${esc(d.goalTime)}" placeholder="Ví dụ: Dưới 11 giờ, hoặc Chạy hết không đi bộ">
        </div>
        <div class="grid-2">
          <div class="form-group">
            <label for="wiz-start" class="form-label">Ngày bắt đầu tập</label>
            <input type="date" id="wiz-start" class="form-input" value="${esc(d.startDate)}">
          </div>
          <div class="form-group">
            <label for="wiz-race" class="form-label">Ngày thi đấu (Race Day)</label>
            <input type="date" id="wiz-race" class="form-input" value="${esc(d.raceDate)}">
          </div>
        </div>
        <div style="display:flex; flex-wrap:wrap; gap:0.4rem; margin-bottom:0.85rem;">
          <span class="small text-muted" style="align-self:center;">Chọn nhanh thời hạn:</span>
          <button type="button" class="btn btn-soft btn-sm" data-quick-weeks="8">8 tuần</button>
          <button type="button" class="btn btn-soft btn-sm" data-quick-weeks="12">12 tuần</button>
          <button type="button" class="btn btn-soft btn-sm" data-quick-weeks="13">13 tuần</button>
          <button type="button" class="btn btn-soft btn-sm" data-quick-weeks="16">16 tuần</button>
        </div>
        <div class="callout">
          📅 Hệ thống tự động tính từ <strong>${Planner.formatVNDate(d.startDate)}</strong> đến <strong>${Planner.formatVNDate(d.raceDate)}</strong>:
          <strong>${weeksCalc} tuần</strong> (${Math.max(0, Planner.diffDays(d.startDate, d.raceDate))} ngày).
        </div>
        <div class="form-group">
          <label for="wiz-name" class="form-label">Tên gọi giáo án (tùy chọn)</label>
          <input type="text" id="wiz-name" class="form-input" value="${esc(d.name)}" placeholder="Để trống App sẽ tự đặt tên gọn đẹp">
        </div>
      `;
    } else if (step === 2) {
      bodyHtml = `
        <h3>Bước 2/5: Trình độ chạy hiện tại</h3>
        <div class="choice-grid" style="grid-template-columns:1fr;">
          ${Data.LEVELS.map(
            (lv) => `
            <label class="choice-card">
              <input type="radio" name="wiz-level" value="${lv.id}" ${d.level === lv.id ? 'checked' : ''}>
              <div>
                <strong>${esc(lv.label)}</strong>
                <div class="small text-secondary">${esc(lv.desc)}</div>
              </div>
            </label>`
          ).join('')}
        </div>
      `;
    } else if (step === 3) {
      bodyHtml = `
        <h3>Bước 3/5: Quỹ thời gian &amp; Lịch tập trong tuần</h3>
        <div class="form-group">
          <label class="form-label">Số buổi tập chính mỗi tuần (bao gồm chạy &amp; sức mạnh)</label>
          <div class="choice-grid">
            ${[3, 4, 5, 6]
              .map(
                (n) => `
              <label class="choice-card">
                <input type="radio" name="wiz-sessions" value="${n}" ${Number(d.sessionsPerWeek) === n ? 'checked' : ''}>
                <div>
                  <strong>${n} buổi / tuần ${n === 4 ? '(Khuyên dùng MED)' : ''}</strong>
                  <div class="small text-muted">${n === 3 ? 'Tối giản cho tuần siêu bận' : n === 4 ? '1 Sức mạnh + 1 Biến tốc + 1 Chạy dễ + 1 Chạy dài' : n === 5 ? 'Thêm 1 buổi chạy nền nhẹ' : 'Khối lượng cao cho runner dày dặn'}</div>
                </div>
              </label>`
              )
              .join('')}
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Ngày chạy dài cố định cuối tuần</label>
          <div class="choice-grid">
            <label class="choice-card">
              <input type="radio" name="wiz-longday" value="0" ${Number(d.longRunDay) === 0 ? 'checked' : ''}>
              <div><strong>Chủ nhật</strong><div class="small text-muted">Thứ 2 nghỉ phục hồi sâu &amp; lăn cơ</div></div>
            </label>
            <label class="choice-card">
              <input type="radio" name="wiz-longday" value="6" ${Number(d.longRunDay) === 6 ? 'checked' : ''}>
              <div><strong>Thứ 7</strong><div class="small text-muted">Chủ nhật nghỉ phục hồi trọn vẹn bên gia đình</div></div>
            </label>
          </div>
        </div>
      `;
    } else if (step === 4) {
      bodyHtml = `
        <h3>Bước 4/5: Địa hình tập &amp; Nhịp tim cá nhân hóa (bpm)</h3>
        <div class="form-group">
          <label class="form-label">Địa hình tập luyện chủ yếu</label>
          <div class="choice-grid" style="grid-template-columns:1fr;">
            ${Data.TERRAINS.map(
              (tr) => `
              <label class="choice-card">
                <input type="radio" name="wiz-terrain" value="${tr.id}" ${d.terrain === tr.id ? 'checked' : ''}>
                <div>
                  <strong>${esc(tr.label)}</strong>
                  <div class="small text-secondary">${esc(tr.desc)}</div>
                </div>
              </label>`
            ).join('')}
          </div>
        </div>
        <div class="form-group">
          <label for="wiz-easy-hr" class="form-label">Nhịp tim chạy dễ thường ngày của bạn (mặc định gợi ý 135 bpm)</label>
          <input type="number" id="wiz-easy-hr" class="form-input" min="110" max="165" value="${d.easyHr || 135}">
          <div class="callout mt-1" id="wiz-bpm-preview">
            <strong>App sẽ luôn hiển thị nhịp tim cụ thể theo bpm:</strong><br>
            • Phục hồi: <strong>${esc(bpmPreview.recovery)}</strong> • Chạy dễ: <strong>${esc(bpmPreview.easy)}</strong><br>
            • Chạy bền: <strong>${esc(bpmPreview.steady)}</strong> • Biến tốc dốc 85%: <strong>${esc(bpmPreview.hillSprint)}</strong>
          </div>
        </div>
      `;
    } else {
      bodyHtml = `
        <h3>Bước 5/5: Triết lý tập luyện &amp; Tiền sử chấn thương</h3>
        <div class="form-group">
          <label class="form-label">Chọn phong cách huấn luyện</label>
          <div class="choice-grid" style="grid-template-columns:1fr;">
            ${Data.PHILOSOPHIES.map(
              (ph) => `
              <label class="choice-card">
                <input type="radio" name="wiz-phil" value="${ph.id}" ${d.philosophy === ph.id ? 'checked' : ''}>
                <div>
                  <strong>${esc(ph.label)}</strong>
                  <div class="small text-secondary">${esc(ph.desc)}</div>
                </div>
              </label>`
            ).join('')}
          </div>
        </div>

        <div class="form-group">
          <label class="form-label">Đánh dấu tiền sử đau / chấn thương (nếu có) để App tự chèn cảnh báo an toàn:</label>
          <div class="choice-grid">
            ${Data.INJURIES.map(
              (inj) => `
              <label class="choice-card">
                <input type="checkbox" name="wiz-injury" value="${inj.id}" ${(d.injuries || []).includes(inj.id) ? 'checked' : ''}>
                <div><strong>${esc(inj.label)}</strong></div>
              </label>`
            ).join('')}
          </div>
        </div>
      `;
    }

    root.innerHTML = `
      <div class="card-header">
        <h2 id="wizard-title" style="margin:0; font-size:1.2rem;">${wizardState.editingPlanId ? '✏️ Chỉnh sửa hồ sơ giáo án' : '✨ Thiết lập Giáo Án Cá Nhân Hóa'}</h2>
        <button type="button" id="wiz-close" class="btn btn-outline btn-sm">✕ Đóng</button>
      </div>
      <div class="wizard-steps-bar">${progressPills}</div>
      <div>${bodyHtml}</div>
      <div style="display:flex; justify-content:space-between; gap:0.5rem; margin-top:1.25rem; border-top:1px solid var(--border); padding-top:1rem;">
        <div>
          ${step > 1 ? `<button type="button" id="wiz-prev" class="btn btn-outline">◀ Quay lại</button>` : ''}
        </div>
        <div style="display:flex; gap:0.5rem;">
          ${
            step < 5
              ? `<button type="button" id="wiz-next" class="btn btn-primary">Tiếp theo ▶</button>`
              : `<button type="button" id="wiz-finish" class="btn btn-accent">🚀 Sinh Giáo Án Ngay</button>`
          }
        </div>
      </div>
    `;

    bindWizardStepEvents();
  }

  function collectCurrentWizardStep() {
    const d = wizardState.draft;
    const step = wizardState.step;
    if (step === 1) {
      d.distanceId = document.getElementById('wiz-distance').value;
      d.goalTime = document.getElementById('wiz-goal').value.trim();
      d.startDate = document.getElementById('wiz-start').value || Storage.getTodayISO();
      d.raceDate = document.getElementById('wiz-race').value;
      d.name = document.getElementById('wiz-name').value.trim();
      if (Planner.diffDays(d.startDate, d.raceDate) < 7) {
        showToast('Ngày thi đấu cần cách ngày bắt đầu ít nhất 7 ngày!');
        return false;
      }
    } else if (step === 2) {
      const checked = document.querySelector('input[name="wiz-level"]:checked');
      if (checked) d.level = checked.value;
      // Tự đề xuất chế độ ăn cân bằng cho người mới nếu tạo mới
      if (!wizardState.editingPlanId) {
        d.nutritionMode = d.level === 'beginner' ? 'balanced' : 'slowcarb';
      }
    } else if (step === 3) {
      const s = document.querySelector('input[name="wiz-sessions"]:checked');
      const l = document.querySelector('input[name="wiz-longday"]:checked');
      if (s) d.sessionsPerWeek = Number(s.value);
      if (l) d.longRunDay = Number(l.value);
    } else if (step === 4) {
      const t = document.querySelector('input[name="wiz-terrain"]:checked');
      if (t) d.terrain = t.value;
      d.easyHr = Math.max(110, Math.min(165, Number(document.getElementById('wiz-easy-hr').value) || 135));
    } else if (step === 5) {
      const p = document.querySelector('input[name="wiz-phil"]:checked');
      if (p) d.philosophy = p.value;
      d.injuries = Array.from(document.querySelectorAll('input[name="wiz-injury"]:checked')).map((el) => el.value);
    }
    return true;
  }

  function bindWizardStepEvents() {
    document.getElementById('wiz-close').onclick = closeWizard;

    if (wizardState.step === 1) {
      const distSel = document.getElementById('wiz-distance');
      const goalIn = document.getElementById('wiz-goal');
      const startIn = document.getElementById('wiz-start');
      const raceIn = document.getElementById('wiz-race');

      distSel.addEventListener('change', () => {
        const dist = Data.DISTANCES.find((x) => x.id === distSel.value);
        if (dist) {
          goalIn.value = dist.defaultGoal;
          wizardState.draft.distanceId = dist.id;
          wizardState.draft.goalTime = dist.defaultGoal;
          if (!wizardState.editingPlanId) {
            const targetRace = Planner.formatISODate(
              Planner.addDays(Planner.parseISODate(startIn.value || Storage.getTodayISO()), dist.recWeeks * 7)
            );
            raceIn.value = targetRace;
            wizardState.draft.raceDate = targetRace;
          }
          renderWizard();
        }
      });

      [startIn, raceIn].forEach((el) => {
        el.addEventListener('change', () => {
          wizardState.draft.startDate = startIn.value;
          wizardState.draft.raceDate = raceIn.value;
          wizardState.draft.goalTime = goalIn.value;
          wizardState.draft.name = document.getElementById('wiz-name').value;
          renderWizard();
        });
      });

      document.querySelectorAll('[data-quick-weeks]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const wks = Number(btn.dataset.quickWeeks);
          const sDate = startIn.value || Storage.getTodayISO();
          wizardState.draft.startDate = sDate;
          wizardState.draft.raceDate = Planner.formatISODate(Planner.addDays(Planner.parseISODate(sDate), wks * 7));
          wizardState.draft.goalTime = goalIn.value;
          wizardState.draft.name = document.getElementById('wiz-name').value;
          renderWizard();
        });
      });
    }

    if (wizardState.step === 4) {
      const hrInput = document.getElementById('wiz-easy-hr');
      hrInput.addEventListener('input', () => {
        const b = Planner.computeBpm(hrInput.value);
        const box = document.getElementById('wiz-bpm-preview');
        if (box) {
          box.innerHTML = `<strong>App sẽ luôn hiển thị nhịp tim cụ thể theo bpm:</strong><br>
            • Phục hồi: <strong>${esc(b.recovery)}</strong> • Chạy dễ: <strong>${esc(b.easy)}</strong><br>
            • Chạy bền: <strong>${esc(b.steady)}</strong> • Biến tốc dốc 85%: <strong>${esc(b.hillSprint)}</strong>`;
        }
      });
    }

    const prevBtn = document.getElementById('wiz-prev');
    if (prevBtn) {
      prevBtn.onclick = () => {
        collectCurrentWizardStep();
        wizardState.step -= 1;
        renderWizard();
      };
    }

    const nextBtn = document.getElementById('wiz-next');
    if (nextBtn) {
      nextBtn.onclick = () => {
        if (!collectCurrentWizardStep()) return;
        wizardState.step += 1;
        renderWizard();
      };
    }

    const finishBtn = document.getElementById('wiz-finish');
    if (finishBtn) {
      finishBtn.onclick = () => {
        if (!collectCurrentWizardStep()) return;
        const d = wizardState.draft;
        const dist = Data.DISTANCES.find((x) => x.id === d.distanceId) || Data.DISTANCES[0];
        const wks = Planner.calculateTotalWeeks(d.startDate, d.raceDate);
        if (!d.name) {
          d.name = `${dist.label} — ${wks} tuần (${d.philosophy === 'med' ? 'MED' : 'Khối lượng cao'} ${d.sessionsPerWeek} buổi/tuần)`;
        }
        if (wizardState.editingPlanId) {
          d.id = wizardState.editingPlanId;
          const updatedPlan = Planner.generatePlan(d);
          const idx = state.plans.findIndex((p) => p.id === wizardState.editingPlanId);
          if (idx >= 0) state.plans[idx] = updatedPlan;
          state.activePlanId = updatedPlan.id;
        } else {
          d.id = 'plan_' + Date.now();
          const newPlan = Planner.generatePlan(d);
          state.plans.unshift(newPlan);
          state.activePlanId = newPlan.id;
        }
        selectedDateISO = d.startDate;
        scheduleWeekFilter = 'all';
        Storage.saveState(state);
        closeWizard();
        renderPlanSelector();
        renderCurrentView();
        showToast(`Đã tạo thành công giáo án ${wks} tuần!`);
      };
    }
  }

  // =========================================================================
  // KHỞI TẠO SỰ KIỆN TOÀN CỤC & PWA SERVICE WORKER
  // =========================================================================
  function initGlobalEvents() {
    // Điều hướng tab
    document.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    // Chuyển cỡ chữ 3 mức
    document.querySelectorAll('.font-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.preferences.fontSize = btn.dataset.fontChoice;
        Storage.saveState(state);
        applyPreferences();
      });
    });

    // Chuyển chế độ Sáng / Tối
    document.getElementById('btn-toggle-theme').addEventListener('click', () => {
      state.preferences.theme = state.preferences.theme === 'dark' ? 'light' : 'dark';
      Storage.saveState(state);
      applyPreferences();
    });

    // Bật / Tắt âm thanh bíp
    document.getElementById('btn-toggle-sound').addEventListener('click', () => {
      state.preferences.soundEnabled = !(state.preferences.soundEnabled !== false);
      Storage.saveState(state);
      applyPreferences();
      if (state.preferences.soundEnabled) Timers.beep(880, 120, 'triangle');
      showToast(state.preferences.soundEnabled ? 'Đã bật âm báo đồng hồ.' : 'Đã tắt âm báo.');
    });

    // Chuyển giáo án đang chọn
    document.getElementById('plan-select').addEventListener('change', (e) => {
      state.activePlanId = e.target.value;
      selectedDateISO = Storage.getTodayISO();
      scheduleWeekFilter = 'all';
      hillRepsOverride = null;
      Storage.saveState(state);
      renderCurrentView();
      showToast('Đã chuyển giáo án.');
    });

    // Mở Wizard tạo mới / Sửa / Nạp mẫu Ultra 55km
    document.getElementById('btn-open-wizard').addEventListener('click', () => openWizard(null));
    document.getElementById('btn-edit-plan').addEventListener('click', () => openWizard(getActivePlan()));
    document.getElementById('btn-load-preset').addEventListener('click', () => {
      const existing = state.plans.find((p) => p.id === 'preset_ultra55_med_13w');
      if (existing) {
        state.activePlanId = existing.id;
      } else {
        const presetPlan = Planner.generatePlan(Data.createUltra55PresetProfile(Storage.getTodayISO()));
        state.plans.unshift(presetPlan);
        state.activePlanId = presetPlan.id;
      }
      selectedDateISO = Storage.getTodayISO();
      scheduleWeekFilter = 'all';
      Storage.saveState(state);
      renderPlanSelector();
      renderCurrentView();
      showToast('Đã mở mẫu Ultra Trail 55km dưới 11 giờ (13 tuần - MED)!');
    });

    // Khôi phục file JSON
    const importInput = document.getElementById('json-import-input');
    importInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const restored = Storage.parseBackupJSON(reader.result);
          state = restored;
          Storage.saveState(state);
          applyPreferences();
          renderPlanSelector();
          renderCurrentView();
          showToast('Khôi phục dữ liệu từ file JSON thành công!');
        } catch (err) {
          showToast('Lỗi khôi phục: ' + err.message);
        }
        importInput.value = '';
      };
      reader.readAsText(file, 'UTF-8');
    });

    // Đóng modal khi bấm Esc
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && wizardState.open) closeWizard();
    });

    // PWA Install prompt
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      const installBtn = document.getElementById('btn-install-pwa');
      if (installBtn) installBtn.classList.remove('hidden');
    });

    const installBtn = document.getElementById('btn-install-pwa');
    if (installBtn) {
      installBtn.addEventListener('click', async () => {
        if (!deferredInstallPrompt) return;
        deferredInstallPrompt.prompt();
        await deferredInstallPrompt.userChoice;
        deferredInstallPrompt = null;
        installBtn.classList.add('hidden');
      });
    }

    // Đăng ký Service Worker cho hoạt động Offline
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('./service-worker.js').catch((err) => {
        console.warn('Không thể đăng ký Service Worker:', err);
      });
    }
  }

  // Khởi chạy ứng dụng
  applyPreferences();
  renderPlanSelector();
  initGlobalEvents();
  renderCurrentView();
})();
