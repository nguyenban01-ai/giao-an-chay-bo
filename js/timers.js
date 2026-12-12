/* ==========================================================================
   js/timers.js — Hệ thống đồng hồ bấm giờ 4 Trụ Cột + Âm thanh bíp Web Audio API
   ========================================================================== */

window.AppTimers = (function () {
  let audioCtx = null;
  let soundEnabled = true;

  function setSoundEnabled(val) {
    soundEnabled = Boolean(val);
  }

  function isSoundEnabled() {
    return soundEnabled;
  }

  function getAudioCtx() {
    if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function beep(freq, durationMs, type) {
    if (!soundEnabled) return;
    try {
      const ctx = getAudioCtx();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.value = freq || 880;
      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (durationMs || 150) / 1000);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + (durationMs || 150) / 1000);
    } catch (e) {
      // Bỏ qua nếu trình duyệt chặn audio trước tương tác
    }
  }

  function playStartCue() {
    beep(880, 140, 'triangle');
    setTimeout(() => beep(1174, 220, 'triangle'), 160);
  }

  function playRestCue() {
    beep(660, 140, 'sine');
    setTimeout(() => beep(440, 220, 'sine'), 160);
  }

  function playFinishCue() {
    beep(587, 130, 'triangle');
    setTimeout(() => beep(880, 130, 'triangle'), 150);
    setTimeout(() => beep(1174, 320, 'triangle'), 300);
  }

  function formatMMSS(sec) {
    const s = Math.max(0, Math.ceil(sec));
    const mm = String(Math.floor(s / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  }

  // Quản lý chung các instance đồng hồ theo ID để không rò rỉ setInterval
  const instances = {};

  function stop(id) {
    const t = instances[id];
    if (t && t.interval) {
      clearInterval(t.interval);
      t.interval = null;
    }
    if (t) t.running = false;
  }

  function stopAll() {
    Object.keys(instances).forEach(stop);
  }

  // 1. Tạo đồng hồ tuần tự nhiều pha (Dùng cho Warmup, Cooldown, Hill Sprint, Plank, Contrast Shower, Foot Soak, Foam Rolling)
  function createSequenceTimer(id, config) {
    // config: { phases: [{ label, phaseClass, seconds, cue }], onUpdate(state) }
    stop(id);
    const state = {
      id,
      phases: config.phases || [],
      phaseIndex: 0,
      remaining: config.phases && config.phases[0] ? config.phases[0].seconds : 0,
      running: false,
      completed: false,
      interval: null,
      onUpdate: config.onUpdate || function () {}
    };
    instances[id] = state;

    function notify() {
      const current = state.phases[state.phaseIndex] || null;
      state.onUpdate({
        running: state.running,
        completed: state.completed,
        phaseIndex: state.phaseIndex,
        totalPhases: state.phases.length,
        currentPhase: current,
        remaining: state.remaining,
        formatted: formatMMSS(state.remaining)
      });
    }

    state.start = function () {
      if (state.phases.length === 0) return;
      if (state.completed) {
        state.phaseIndex = 0;
        state.remaining = state.phases[0].seconds;
        state.completed = false;
      }
      if (state.running) return;
      state.running = true;
      playStartCue();
      notify();

      state.interval = setInterval(() => {
        state.remaining -= 1;

        if (state.remaining > 0 && state.remaining <= 3) {
          beep(720, 90, 'sine');
        }

        if (state.remaining <= 0) {
          if (state.phaseIndex + 1 < state.phases.length) {
            state.phaseIndex += 1;
            state.remaining = state.phases[state.phaseIndex].seconds;
            const nextCls = state.phases[state.phaseIndex].phaseClass || '';
            if (nextCls === 'phase-rest') playRestCue();
            else playStartCue();
          } else {
            state.remaining = 0;
            state.completed = true;
            stop(id);
            playFinishCue();
          }
        }
        notify();
      }, 1000);
    };

    state.pause = function () {
      stop(id);
      notify();
    };

    state.reset = function () {
      stop(id);
      state.phaseIndex = 0;
      state.remaining = state.phases[0] ? state.phases[0].seconds : 0;
      state.completed = false;
      notify();
    };

    state.skip = function () {
      if (state.phaseIndex + 1 < state.phases.length) {
        state.phaseIndex += 1;
        state.remaining = state.phases[state.phaseIndex].seconds;
        playStartCue();
        notify();
      }
    };

    notify();
    return state;
  }

  // 2. Tạo danh sách pha cho Hill Sprint (20s chạy 85% / 90s đi bộ xuống dốc x N hiệp)
  function buildHillSprintPhases(reps, bpmText) {
    const n = Math.max(2, Math.min(15, Number(reps) || 6));
    const phases = [];
    for (let i = 1; i <= n; i++) {
      phases.push({
        label: `Hiệp ${i}/${n} — CHẠY DỐC 85% (${bpmText})`,
        phaseClass: 'phase-work',
        seconds: 20,
        cue: 'Đánh tay gọn mạnh, ngả nhẹ từ cổ chân, đẩy hông mạnh trong 20 giây!'
      });
      if (i < n) {
        phases.push({
          label: `Hiệp ${i}/${n} — ĐI BỘ XUỐNG DỐC HỒI NHỊP`,
          phaseClass: 'phase-rest',
          seconds: 90,
          cue: 'Đi bộ chậm rãi xuống điểm xuất phát, hít thở sâu thả lỏng vai để nhịp tim hạ về vùng dễ.'
        });
      }
    }
    return phases;
  }

  // 3. Tạo danh sách pha cho Tổ hợp Plank (3 vòng: Chính diện -> Nghiêng trái -> Nghiêng phải -> Nghỉ 60s)
  function buildPlankPhases(holdSeconds, rounds) {
    const sec = Math.max(15, Math.min(90, Number(holdSeconds) || 45));
    const totalRounds = Math.max(1, Math.min(5, Number(rounds) || 3));
    const phases = [];
    for (let r = 1; r <= totalRounds; r++) {
      phases.push({
        label: `Vòng ${r}/${totalRounds} — PLANK CHÍNH DIỆN`,
        phaseClass: 'phase-work',
        seconds: sec,
        cue: 'Khuỷu tay thẳng dưới vai, siết bụng & mông, giữ lưng thẳng tuyệt đối, hít thở đều.'
      });
      phases.push({
        label: `Vòng ${r}/${totalRounds} — PLANK NGHIÊNG TRÁI`,
        phaseClass: 'phase-work',
        seconds: sec,
        cue: 'Chuyển nhanh sang khuỷu tay trái, đẩy cao hông, không để hông sệ xuống sàn.'
      });
      phases.push({
        label: `Vòng ${r}/${totalRounds} — PLANK NGHIÊNG PHẢI`,
        phaseClass: 'phase-work',
        seconds: sec,
        cue: 'Đổi sang khuỷu tay phải, giữ đầu-vai-hông-chân thẳng hàng.'
      });
      if (r < totalRounds) {
        phases.push({
          label: `Nghỉ giữa vòng ${r}/${totalRounds}`,
          phaseClass: 'phase-rest',
          seconds: 60,
          cue: 'Thả lỏng vai và lưng 60 giây, uống ngụm nước nhỏ trước vòng tiếp theo.'
        });
      }
    }
    return phases;
  }

  // 4. Tạo danh sách pha cho Bộ đếm nhịp Bước bậc cầu thang (Lên 1s - Giữ 1s - Hạ 3s)
  function createStepUpTempoTimer(id, repsPerLeg, onUpdate) {
    stop(id);
    const totalReps = Math.max(6, Math.min(20, Number(repsPerLeg) || 12));
    // Mỗi nhịp = 5 giây: s=1 (Lên 1s), s=2 (Giữ 1s), s=3,4,5 (Hạ chậm 3s)
    const state = {
      id,
      totalReps,
      leg: 'Chân Trái',
      rep: 1,
      beat: 0, // 0=chưa chạy, 1=Lên, 2=Giữ, 3=Hạ(3), 4=Hạ(2), 5=Hạ(1)
      running: false,
      completed: false,
      interval: null
    };
    instances[id] = state;

    function getPhaseInfo() {
      if (state.completed) return { stage: 'done', label: 'Hoàn thành hiệp cho cả 2 chân!', downCount: 0 };
      if (state.beat === 0) return { stage: 'ready', label: 'Sẵn sàng — Lên 1s / Giữ 1s / Hạ 3s', downCount: 0 };
      if (state.beat === 1) return { stage: 'up', label: 'ĐẠP LÊN (1s)', downCount: 0 };
      if (state.beat === 2) return { stage: 'hold', label: 'GIỮ THĂNG BẰNG (1s)', downCount: 0 };
      return { stage: 'down', label: `HẠ CHẬM (${state.beat - 2}/3s)`, downCount: state.beat - 2 };
    }

    function notify() {
      const info = getPhaseInfo();
      onUpdate({
        running: state.running,
        completed: state.completed,
        leg: state.leg,
        rep: state.rep,
        totalReps: state.totalReps,
        stage: info.stage,
        label: info.label
      });
    }

    state.start = function () {
      if (state.completed) {
        state.leg = 'Chân Trái';
        state.rep = 1;
        state.beat = 0;
        state.completed = false;
      }
      if (state.running) return;
      state.running = true;
      state.beat = 1;
      beep(980, 120, 'triangle');
      notify();

      state.interval = setInterval(() => {
        state.beat += 1;
        if (state.beat > 5) {
          state.beat = 1;
          if (state.rep < state.totalReps) {
            state.rep += 1;
          } else if (state.leg === 'Chân Trái') {
            state.leg = 'Chân Phải';
            state.rep = 1;
            playStartCue();
          } else {
            state.completed = true;
            stop(id);
            playFinishCue();
            notify();
            return;
          }
        }
        if (state.beat === 1) beep(980, 100, 'triangle');
        else if (state.beat === 2) beep(760, 80, 'sine');
        else beep(520, 70, 'sine');
        notify();
      }, 1000);
    };

    state.pause = function () {
      stop(id);
      notify();
    };

    state.reset = function () {
      stop(id);
      state.leg = 'Chân Trái';
      state.rep = 1;
      state.beat = 0;
      state.completed = false;
      notify();
    };

    notify();
    return state;
  }

  // 5. Tạo danh sách pha cho Tắm tương phản nóng-lạnh (2 phút ấm / 1 phút lạnh x N vòng)
  function buildContrastShowerPhases(rounds) {
    const n = Math.max(2, Math.min(5, Number(rounds) || 3));
    const phases = [];
    for (let i = 1; i <= n; i++) {
      phases.push({
        label: `Vòng ${i}/${n} — NƯỚC ẤM (2 phút)`,
        phaseClass: 'phase-work',
        seconds: 120,
        cue: 'Xả nước ấm dễ chịu (38-40°C) lên bắp chân, đùi và thắt lưng để giãn mạch máu.'
      });
      phases.push({
        label: `Vòng ${i}/${n} — NƯỚC LẠNH (1 phút)`,
        phaseClass: 'phase-rest',
        seconds: 60,
        cue: 'Chuyển sang nước mát/lạnh xả từ bàn chân lên đùi giúp co mạch, đẩy nhanh dịch viêm phục hồi.'
      });
    }
    return phases;
  }

  return {
    setSoundEnabled,
    isSoundEnabled,
    beep,
    formatMMSS,
    stop,
    stopAll,
    createSequenceTimer,
    buildHillSprintPhases,
    buildPlankPhases,
    createStepUpTempoTimer,
    buildContrastShowerPhases
  };
})();
