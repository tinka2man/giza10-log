/* Giza-10 Log 共通処理：保存・追加シート・ダミーデータ・バックアップ */
(function () {
  const params = new URLSearchParams(location.search);
  if (params.get("demo") === "off") { sessionStorage.removeItem("giza10-demo-data"); location.replace(location.pathname); }
  if (params.get("demo") === "data") sessionStorage.setItem("giza10-demo-data", "1");
  const DEMO = sessionStorage.getItem("giza10-demo-data") === "1";
  const KEY = DEMO ? "giza10-demo-v1" : "giza10-records-v1";
  const YEARS = [26, 27, 28, 29, 30, 32, 33];
  const ROUTES = ["お釣り", "もらった", "ネットで購入", "古銭店で購入", "その他"];
  const $ = (s, r = document) => r.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
  const fmtDate = d => d.replace(/-/g, "/");
  const fmt = n => Number(n).toLocaleString("ja-JP");

  /* ダミーデータ（複数年号をまとめて入手した記録を含む） */
  function makeDummy() {
  // [日付, 入手経路, メモ, [[年号, 枚数], ...]]  年号が複数あるものは「まとめて入手」
  const demo = [
    ["2024-03-12", "ネットで購入", "フリマアプリで購入", [[26, 1]]],
    ["2024-05-03", "もらった", "祖父からもらった", [[27, 1], [28, 1]]],
    ["2024-06-21", "古銭店で購入", "", [[26, 1], [29, 1]]],
    ["2024-08-15", "その他", "実家の貯金箱から発見", [[28, 2], [30, 3], [32, 8], [33, 14]]],
    ["2024-11-02", "お釣り", "コンビニのお釣り", [[32, 1]]],
    ["2025-01-18", "もらった", "友達からもらった", [[30, 2], [33, 3]]],
    ["2025-02-27", "お釣り", "スーパーのお釣り", [[33, 2]]],
    ["2025-04-05", "ネットで購入", "ネットオークションでまとめ買い（100枚セット）", [[28, 5], [29, 3], [30, 12], [32, 48], [33, 32]]],
    ["2025-07-14", "お釣り", "お祭りの屋台のお釣り", [[30, 1]]],
    ["2025-09-20", "ネットで購入", "ネットオークションで大量落札", [[32, 230], [33, 410]]]
  ];
    const t = Date.now(), records = [];
    let n = 0;
    demo.forEach(([date, route, memo, items], i) => items.forEach(([year, count]) => records.push({ id: t + n++, batch: t + i, date, year, count, route, memo })));
    return { records, count: demo.length };
  }

  const FIRST = "初回入力", FIRST_OLD = "最初から持っていた分";
  const store = {
    /* 以前の「最初から持っていた分」のメモは、入手経路「初回入力」として扱う */
    load() { try { return JSON.parse(localStorage.getItem(KEY) || "[]").map(r => r.memo === FIRST_OLD && !r.route ? { ...r, route: FIRST, memo: "" } : r); } catch { return []; } },
    save(r) { localStorage.setItem(KEY, JSON.stringify(r)); }
  };

  /* まとめて入手した記録（同じ batch）を1件にまとめる。batch がない古い記録は、1件ずつ別扱い */
  function group(recs, onlyYear) {
    const map = new Map();
    recs.forEach(r => {
      if (onlyYear && r.year != onlyYear) return;
      const k = String(r.batch ?? r.id);
      if (!map.has(k)) map.set(k, { key: k, date: r.date, route: r.route || "", memo: r.memo || "", items: [], total: 0, id: r.id });
      const g = map.get(k);
      g.items.push({ year: r.year, count: r.count }); g.total += r.count; g.id = Math.max(g.id, r.id);
    });
    map.forEach(g => g.items.sort((a, b) => a.year - b.year));
    return [...map.values()];
  }

  /* ?counts=522,3567,... で、年号ごとの枚数（昭和26〜33年の順）を指定したデモ表示 */
  function demoFromCounts(str) {
    const t = Date.now(), d = today();
    return str.split(",").map(v => parseInt(v) || 0).slice(0, YEARS.length)
      .map((count, k) => ({ id: t + k, batch: t, date: d, year: YEARS[k], count, route: FIRST, memo: "" }))
      .filter(r => r.count > 0);
  }
  if (DEMO && (params.get("demo") === "data" || !localStorage.getItem(KEY))) localStorage.setItem(KEY, JSON.stringify(params.get("counts") ? demoFromCounts(params.get("counts")) : makeDummy().records));

  const COLORS = ["#4eaaa6", "#b8d19b", "#e7df9a", "#e9c65f", "#f98a30", "#c5440f", "#8c2d08"];
  const G10 = { group, YEARS, ROUTES, COLORS, yearColor: y => COLORS[YEARS.indexOf(+y)], $, esc, today, fmtDate, fmt, store, onChange() {} };
  window.G10 = G10;

  function toast(msg) {
    const t = document.createElement("div");
    t.className = "toast"; t.setAttribute("role", "status"); t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 2200);
  }

  const sheet = document.createElement("div");
  sheet.className = "sheet"; sheet.hidden = true;
  sheet.innerHTML = `
    <div class="sheet-bg" data-close></div>
    <div class="sheet-body" role="dialog" aria-modal="true" aria-labelledby="sheetTitle">
      <div class="sheet-h"><span id="sheetTitle">入手を記録</span>
        <button type="button" data-close aria-label="閉じる"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
      <form id="addForm">
        <div class="fld" data-full><span id="dLabel">入手した年月日</span>
          <div class="dsel" role="group" aria-labelledby="dLabel">
            <select id="dY" aria-label="年"></select><select id="dM" aria-label="月"></select><select id="dD" aria-label="日"></select>
          </div></div>
        <div class="fld"><span id="cLabel">年号ごとの枚数（まとめて入手したときは、複数の年号に入力できます）</span>
          <div class="w-list a-list">${YEARS.map(y => `
            <div class="w-row"><label for="a${y}">昭和${y}年</label>
              <div class="step">
                <button type="button" data-d="-1" data-y="${y}" aria-label="昭和${y}年を1枚減らす">−</button>
                <input type="number" id="a${y}" min="0" value="0" inputmode="numeric">
                <button type="button" data-d="1" data-y="${y}" aria-label="昭和${y}年を1枚増やす">＋</button>
              </div></div>`).join("")}
          </div>
          <div class="a-total">合計 <b id="aTotal">0</b> 枚</div>
          <div class="f-err" id="aErr" role="alert" hidden>どれかの年号に、1枚以上の枚数を入力してください。</div>
        </div>
        <div class="fld" data-full><span id="rLabel">入手した経路（任意）</span>
          <div class="rchips" role="group" aria-labelledby="rLabel">${ROUTES.map(r => `<button type="button" class="rchip" data-route="${r}" aria-pressed="false">${r}</button>`).join("")}</div></div>
        <div class="fld" data-full><label for="fMemo">メモ（補足があれば）</label><textarea id="fMemo" placeholder="例：コンビニで1枚だけ混ざっていた"></textarea></div>
        <button class="btn wide" type="submit" id="aSubmit">記録する</button>
      </form>
      <details><summary>データの管理</summary>
        <div class="row-btns">
          <button type="button" class="btn ghost" id="demoBtn">最初の入力画面をデモ表示</button>
          <button type="button" class="btn ghost" id="demoInstallBtn">ホーム画面の案内をデモ表示</button>
          <button type="button" class="btn ghost" id="dummyBtn">ダミーデータを入れる</button>
          <button type="button" class="btn ghost" id="exportBtn">バックアップを書き出す</button>
          <button type="button" class="btn ghost" id="importBtn">バックアップから復元</button>
          <input type="file" id="importFile" accept=".json" hidden>
        </div>
      </details>
    </div>`;
  document.body.appendChild(sheet);

  let first = false;
  function setFirst(on) {
    first = on;
    sheet.querySelectorAll("[data-full]").forEach(el => { el.hidden = on; });
    $("#sheetTitle", sheet).textContent = on ? "ギザ10の所持枚数を入力" : "入手を記録";
    $("#cLabel", sheet).textContent = on ? "年号ごとの枚数を入力すると、最初の記録として登録されます。" : "年号ごとの枚数（まとめて入手したときは、複数の年号に入力できます）";
    $("#aSubmit", sheet).textContent = on ? "この内容ではじめる" : "記録する";
  }
  let opener = null;
  function open() {
    /* 所持0枚のときは、最初の「所持枚数の登録」として同じ画面を開く */
    setFirst(!store.load().length);
    opener = document.activeElement;
    setDate(today());
    sheet.hidden = false;
    resetCounts();
    $("#dY", sheet).focus();
  }
  function close() { sheet.hidden = true; if (opener) opener.focus(); }
  document.addEventListener("click", e => {
    if (e.target.closest("[data-open-add]")) open();
    if (e.target.closest("[data-close]") && !sheet.hidden) close();
  });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !sheet.hidden) close(); });

  /* 日付：年・月・日の選択式（端末の設定で和暦表示になるカレンダー入力は使わない） */
  const dY = $("#dY", sheet), dM = $("#dM", sheet), dD = $("#dD", sheet);
  const thisYear = new Date().getFullYear();
  for (let y = thisYear; y >= 1950; y--) dY.add(new Option(`${y}年`, y));
  for (let m = 1; m <= 12; m++) dM.add(new Option(`${m}月`, m));
  function fillDays() {
    const keep = +dD.value || 1, n = new Date(+dY.value, +dM.value, 0).getDate();
    dD.innerHTML = "";
    for (let d = 1; d <= n; d++) dD.add(new Option(`${d}日`, d));
    dD.value = Math.min(keep, n);
  }
  dY.onchange = dM.onchange = fillDays;
  function setDate(str) { const [y, m, d] = str.split("-").map(Number); dY.value = y; dM.value = m; fillDays(); dD.value = d; }
  function getDate() { const p = n => String(n).padStart(2, "0"); return `${dY.value}-${p(dM.value)}-${p(dD.value)}`; }

  const aIn = YEARS.map(y => $("#a" + y, sheet));
  const aNum = i => Math.max(0, parseInt(i.value) || 0);
  const aSum = () => aIn.reduce((t, i) => t + aNum(i), 0);
  function updTotal() { $("#aTotal", sheet).textContent = fmt(aSum()); if (aSum() > 0) $("#aErr", sheet).hidden = true; }
  let route = "";
  function setRoute(r) { route = r; sheet.querySelectorAll(".rchip").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.route === r))); }
  $(".rchips", sheet).addEventListener("click", e => { const b = e.target.closest(".rchip"); if (b) setRoute(route === b.dataset.route ? "" : b.dataset.route); });
  function resetCounts() { setRoute(""); aIn.forEach(i => i.value = 0); updTotal(); $("#aErr", sheet).hidden = true; }
  $("#addForm", sheet).addEventListener("click", e => {
    const b = e.target.closest("button[data-d]");
    if (!b) return;
    const i = $("#a" + b.dataset.y, sheet);
    i.value = Math.max(0, aNum(i) + +b.dataset.d); updTotal();
  });
  $("#addForm", sheet).addEventListener("input", updTotal);

  $("#addForm", sheet).addEventListener("submit", e => {
    e.preventDefault();
    if (aSum() === 0) { $("#aErr", sheet).hidden = false; return; }
    const date = first ? today() : getDate(), memo = first ? "" : $("#fMemo", sheet).value.trim();
    if (first) localStorage.setItem(FLAG, "1");
    const all = store.load(), t = Date.now();
    let kinds = 0;
    YEARS.forEach((y, k) => { const c = aNum(aIn[k]); if (c > 0) { kinds++; all.push({ id: t + k, batch: t, date, year: y, count: c, route: first ? FIRST : route, memo }); } });
    store.save(all);
    const total = aSum();
    if (first) route = "";
    $("#fMemo", sheet).value = ""; resetCounts();
    close(); G10.onChange();
    toast(kinds === 1 ? `${fmt(total)}枚を記録しました` : `${kinds}種類・${fmt(total)}枚を記録しました`);
  });

  $("#demoBtn", sheet).onclick = () => G10.showWelcome();
  $("#demoInstallBtn", sheet).onclick = () => G10.showInstallGuide();
  $("#dummyBtn", sheet).onclick = () => {
    const all = store.load();
    if (all.length && !confirm("ダミーデータを追加しますか？（既存の記録は残ります）")) return;
    const made = makeDummy();
    made.records.forEach(r => all.push(r));
    store.save(all); close(); G10.onChange(); toast(`ダミーデータを${made.count}件入れました`);
  };
  $("#exportBtn", sheet).onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(store.load(), null, 2)], { type: "application/json" }));
    a.download = "giza10-backup.json"; a.click();
  };
  $("#importBtn", sheet).onclick = () => $("#importFile", sheet).click();
  $("#importFile", sheet).onchange = async e => {
    try {
      const data = JSON.parse(await e.target.files[0].text());
      if (!Array.isArray(data)) throw 0;
      if (confirm("今の記録をバックアップの内容に置き換えます。よろしいですか？")) {
        store.save(data); close(); G10.onChange(); toast("復元しました");
      }
    } catch { alert("このファイルは読み込めません。書き出したバックアップ(JSON)を選んでください。"); }
    e.target.value = "";
  };
  /* 初回：いま持っている枚数を入力する画面 */
  const FLAG = "giza10-welcomed-v1";
  function welcome(demo) {
    const w = document.createElement("div");
    w.className = "welcome";
    w.innerHTML = `
      <div class="w-body" role="dialog" aria-modal="true" aria-labelledby="wTitle">
        ${demo ? `<div class="w-demo">デモ表示：入力しても保存されません</div>` : ""}
        <h2 id="wTitle">ギザ10の所持枚数を入力</h2>
        <p class="w-sub">年号ごとの枚数を入力すると、最初の記録として登録されます。</p>
        <form id="wForm">
          <div class="w-list">${YEARS.map(y => `
            <div class="w-row"><label for="w${y}">昭和${y}年</label>
              <div class="step">
                <button type="button" data-d="-1" data-y="${y}" aria-label="昭和${y}年を1枚減らす">−</button>
                <input type="number" id="w${y}" min="0" value="0" inputmode="numeric">
                <button type="button" data-d="1" data-y="${y}" aria-label="昭和${y}年を1枚増やす">＋</button>
              </div></div>`).join("")}
          </div>
          <div class="w-total">合計 <b id="wTotal">0</b> 枚</div>
          <button class="btn wide" type="submit">この内容ではじめる</button>
          <button class="w-skip" type="button" id="wSkip">あとで入力する</button>
        </form>
      </div>`;
    document.body.appendChild(w);
    document.body.style.overflow = "hidden";
    const inputs = YEARS.map(y => $("#w" + y, w));
    const num = i => Math.max(0, parseInt(i.value) || 0);
    const upd = () => { $("#wTotal", w).textContent = fmt(inputs.reduce((a, i) => a + num(i), 0)); };
    w.addEventListener("click", e => {
      const b = e.target.closest("button[data-d]");
      if (!b) return;
      const i = $("#w" + b.dataset.y, w);
      i.value = Math.max(0, num(i) + +b.dataset.d); upd();
    });
    w.addEventListener("input", upd);
    const done = () => { if (!demo) localStorage.setItem(FLAG, "1"); document.body.style.overflow = ""; w.remove(); };
    $("#wSkip", w).onclick = done;
    $("#wForm", w).addEventListener("submit", e => {
      e.preventDefault();
      if (demo) { done(); toast("デモなので保存していません"); return; }
      const all = store.load(), d = today(), t0 = Date.now();
      YEARS.forEach((y, k) => { const c = num(inputs[k]); if (c > 0) all.push({ id: t0 + k, batch: t0, date: d, year: y, count: c, route: FIRST, memo: "" }); });
      store.save(all); done(); G10.onChange();
      const t = inputs.reduce((a, i) => a + num(i), 0);
      if (t > 0) toast(`${fmt(t)}枚を記録しました`);
    });
  }
  /* 初回：ホーム画面への追加を案内する画面（スマホのブラウザで開いたときだけ） */
  const SKIP = "giza10-install-skip-v1";
  const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/.test(navigator.userAgent);
  const standalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  let installEvt = null;
  addEventListener("beforeinstallprompt", e => { e.preventDefault(); installEvt = e; const b = $("#gInstall"); if (b) b.hidden = false; });
  const shareSvg = `<svg class="g-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3M8 7l4-4 4 4"/><path d="M7 11H6a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>`;

  function installGuide(demo, next) {
    const g = document.createElement("div");
    g.className = "welcome";
    const steps = isAndroid
      ? [`右上のメニュー（︙）を押す`, `「ホーム画面に追加」または「アプリをインストール」を押す`, `ホーム画面にできたアイコンから開く`]
      : [`画面下の共有ボタン ${shareSvg} を押す`, `「ホーム画面に追加」を押す`, `ホーム画面にできたアイコンから開く`];
    g.innerHTML = `
      <div class="w-body" role="dialog" aria-modal="true" aria-labelledby="gTitle">
        ${demo ? `<div class="w-demo">デモ表示：この案内は保存されません</div>` : ""}
        <h2 id="gTitle">先にホーム画面に追加しましょう</h2>
        <p class="w-sub">追加したアイコンから開くと、入力した記録がそのまま使えます。ブラウザで入力した記録は、追加後のアプリに引き継がれないことがあります。</p>
        <ol class="g-steps">${steps.map((t, i) => `<li><span class="g-n">${i + 1}</span><span>${t}</span></li>`).join("")}</ol>
        <button class="btn wide" type="button" id="gInstall" hidden>ホーム画面に追加する</button>
        <button class="w-skip" type="button" id="gSkip">追加せずに続ける</button>
      </div>`;
    document.body.appendChild(g);
    document.body.style.overflow = "hidden";
    if (installEvt) $("#gInstall", g).hidden = false;
    $("#gInstall", g).onclick = async () => { installEvt.prompt(); await installEvt.userChoice.catch(() => {}); installEvt = null; $("#gInstall", g).hidden = true; };
    $("#gSkip", g).onclick = () => {
      if (!demo) localStorage.setItem(SKIP, "1");
      document.body.style.overflow = ""; g.remove();
      if (next) next();
    };
  }
  G10.showInstallGuide = () => { if (!sheet.hidden) close(); installGuide(true); };

  G10.showWelcome = () => { if (!sheet.hidden) close(); welcome(true); };
  if (DEMO) {
    const bar = document.createElement("div");
    bar.className = "demo-bar";
    bar.innerHTML = `デモデータを表示中です。実際の記録には影響しません。<a href="?demo=off">終了する</a>`;
    const c = $(".content"); if (c) c.prepend(bar);
  }
  const demoMode = params.get("demo");
  if (demoMode === "welcome") welcome(true);
  else if (demoMode === "install") installGuide(true);
  else if (!DEMO && !store.load().length && !localStorage.getItem(FLAG)) {
    const mobile = isIOS || isAndroid;
    if (mobile && !standalone() && !localStorage.getItem(SKIP)) installGuide(false, welcome);
    else welcome();
  }
  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
})();
