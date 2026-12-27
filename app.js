/**
 * DoubleEntry Lab v1.0.1 - UI Controller & Offline Persistence
 * Author: Jefferson Fleuriné (github.com/jef-02)
 * License: MIT
 */

(function () {
  "use strict";

  var DATA = window.DEL_DATA;
  var ENG = window.DEL_ENGINE;
  var STORE_KEY = "double_entry_lab_state_v1";

  var defaultState = {
    lang: "fr",
    theme: (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) ? "dark" : "light",
    mode: "fr",
    currency: "USD",
    module: "basic",
    subFilter: { basic: "all", doubtful: "all" },
    showClassHint: true,
    solved: 0,
    streak: 0,
    errorLog: []
  };

  var state = loadState();
  var currentExercise = null;
  var activeRetryErrorId = null;
  var rows = [];
  var lastFeedback = null;
  var showSolutionFlag = false;
  var deferredInstallPrompt = null;

  var el = {};

  function loadState() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (!raw) return Object.assign({}, defaultState);
      var parsed = JSON.parse(raw);
      return {
        lang: parsed.lang === "en" ? "en" : "fr",
        theme: parsed.theme === "dark" ? "dark" : "light",
        mode: parsed.mode === "ifrs" ? "ifrs" : "fr",
        currency: ENG.getCurrency(parsed.currency).code,
        module: ["basic", "doubtful", "depreciation", "errors"].indexOf(parsed.module) !== -1 ? parsed.module : "basic",
        subFilter: parsed.subFilter && typeof parsed.subFilter === "object"
          ? {
              basic: parsed.subFilter.basic || "all",
              doubtful: parsed.subFilter.doubtful || "all"
            }
          : { basic: "all", doubtful: "all" },
        showClassHint: typeof parsed.showClassHint === "boolean" ? parsed.showClassHint : true,
        solved: typeof parsed.solved === "number" ? parsed.solved : 0,
        streak: typeof parsed.streak === "number" ? parsed.streak : 0,
        errorLog: Array.isArray(parsed.errorLog) ? parsed.errorLog.slice(0, 60) : []
      };
    } catch (e) {
      return Object.assign({}, defaultState);
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(state));
    } catch (e) {
      // Storage quota or private mode fallback
    }
  }

  function t() {
    return DATA.i18n[state.lang] || DATA.i18n.en;
  }

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function cacheElements() {
    var ids = [
      "appTitle", "appSubtitle", "offlineBadge", "langBtn", "themeBtn", "installBtn",
      "modeLabel", "modeSelect", "currencyLabel", "currencySelect",
      "scoreLabel", "scoreVal", "streakLabel", "streakVal",
      "showClassToggle", "showClassLabel",
      "tabsBar", "subFilterBar",
      "workspaceSection", "scenarioTitle", "caseTag", "scenarioText", "ruleNote",
      "journalHeadAcct", "journalHeadDr", "journalHeadCr", "journalRows",
      "addLineBtn", "totalsLabel", "totalDrVal", "totalCrVal", "balancePill",
      "checkBtn", "noEntryBtn", "showSolBtn", "newExBtn",
      "feedbackSection", "feedbackBanner", "solutionWrap",
      "errorsSection", "errorLogTitle", "clearLogBtn", "errorList",
      "footerMain", "footerDisclaimer"
    ];
    for (var i = 0; i < ids.length; i++) {
      el[ids[i]] = document.getElementById(ids[i]);
    }
  }

  function applyTheme() {
    document.documentElement.setAttribute("data-theme", state.theme);
    var dict = t();
    el.themeBtn.textContent = state.theme === "dark" ? ("☀️ " + dict.themeLight) : ("🌙 " + dict.themeDark);
  }

  function populateSelects() {
    // Currency dropdown
    var curHtml = "";
    for (var i = 0; i < DATA.currencies.length; i++) {
      var c = DATA.currencies[i];
      curHtml += '<option value="' + esc(c.code) + '"' + (c.code === state.currency ? " selected" : "") + ">" + esc(c.label) + "</option>";
    }
    el.currencySelect.innerHTML = curHtml;

    // Mode dropdown
    var dict = t();
    el.modeSelect.innerHTML =
      '<option value="ifrs"' + (state.mode === "ifrs" ? " selected" : "") + ">" + esc(dict.modeIfrs) + "</option>" +
      '<option value="fr"' + (state.mode === "fr" ? " selected" : "") + ">" + esc(dict.modeFr) + "</option>";
  }

  function renderStaticText() {
    var dict = t();
    document.documentElement.lang = state.lang;
    el.appTitle.textContent = dict.appTitle;
    el.appSubtitle.textContent = dict.appSubtitle;
    el.offlineBadge.textContent = dict.offlineBadge;
    el.langBtn.textContent = state.lang === "fr" ? "FR / EN" : "EN / FR";
    el.installBtn.textContent = dict.installBtn;
    el.modeLabel.textContent = dict.modeLabel;
    el.currencyLabel.textContent = dict.currencyLabel;
    el.scoreLabel.textContent = dict.scoreLabel;
    el.streakLabel.textContent = dict.streakLabel;
    el.scoreVal.textContent = String(state.solved);
    el.streakVal.textContent = String(state.streak);
    el.showClassToggle.checked = state.showClassHint;
    el.showClassLabel.textContent = dict.viewToggleHint;

    el.scenarioTitle.textContent = dict.scenarioTitle;
    el.journalHeadAcct.textContent = dict.colAccount;
    el.journalHeadDr.textContent = dict.colDebit;
    el.journalHeadCr.textContent = dict.colCredit;
    el.addLineBtn.textContent = dict.addLine;
    el.totalsLabel.textContent = dict.totalLabel;
    el.checkBtn.textContent = dict.checkEntry;
    el.noEntryBtn.textContent = dict.noEntryBtn;
    el.showSolBtn.textContent = dict.showSolution;
    el.newExBtn.textContent = dict.newExercise;

    el.errorLogTitle.textContent = dict.errorLogTitle;
    el.clearLogBtn.textContent = dict.clearLog;
    el.footerMain.textContent = dict.footer;
    el.footerDisclaimer.textContent = dict.disclaimerNote;

    applyTheme();
    populateSelects();
  }

  function renderTabs() {
    var dict = t();
    var mods = ["basic", "doubtful", "depreciation", "errors"];
    var html = "";
    for (var i = 0; i < mods.length; i++) {
      var m = mods[i];
      var active = state.module === m ? " active" : "";
      var badge = (m === "errors" && state.errorLog.length > 0)
        ? ' <span class="count-pill">' + state.errorLog.length + "</span>"
        : "";
      html += '<button type="button" class="tab-btn' + active + '" data-mod="' + m + '">' + esc(dict.modules[m]) + badge + "</button>";
    }
    el.tabsBar.innerHTML = html;

    var btns = el.tabsBar.querySelectorAll(".tab-btn");
    for (var j = 0; j < btns.length; j++) {
      btns[j].addEventListener("click", onTabClick);
    }
  }

  function renderSubFilters() {
    var dict = t();
    if (state.module === "basic") {
      var bCur = state.subFilter.basic || "all";
      el.subFilterBar.classList.remove("hidden");
      el.subFilterBar.innerHTML =
        subPillHtml("all", dict.subFilters.all, bCur === "all") +
        subPillHtml("ops", dict.subFilters.ops, bCur === "ops") +
        subPillHtml("inventory_end", dict.subFilters.inventory_end, bCur === "inventory_end");
    } else if (state.module === "doubtful") {
      var dCur = state.subFilter.doubtful || "all";
      el.subFilterBar.classList.remove("hidden");
      el.subFilterBar.innerHTML =
        subPillHtml("all", dict.subFilters.all, dCur === "all") +
        subPillHtml("provision", dict.subFilters.provision, dCur === "provision") +
        subPillHtml("writeoff", dict.subFilters.writeoff, dCur === "writeoff");
    } else {
      el.subFilterBar.classList.add("hidden");
      el.subFilterBar.innerHTML = "";
      return;
    }

    var pills = el.subFilterBar.querySelectorAll(".sub-pill");
    for (var i = 0; i < pills.length; i++) {
      pills[i].addEventListener("click", onSubFilterClick);
    }
  }

  function subPillHtml(val, label, active) {
    return '<button type="button" class="sub-pill' + (active ? " active" : "") + '" data-sub="' + esc(val) + '">' + esc(label) + "</button>";
  }

  function onTabClick(e) {
    var mod = e.currentTarget.getAttribute("data-mod");
    if (!mod || mod === state.module) return;
    state.module = mod;
    saveState();
    renderTabs();
    renderSubFilters();
    if (mod === "errors") {
      showErrorView();
    } else {
      startNewExercise();
    }
  }

  function onSubFilterClick(e) {
    var val = e.currentTarget.getAttribute("data-sub");
    if (state.module === "basic" || state.module === "doubtful") {
      state.subFilter[state.module] = val;
      saveState();
      renderSubFilters();
      startNewExercise();
    }
  }

  function getDefaultRowCount(ex) {
    if (!ex || ex.noEntryRequired) return 2;
    if (ex.subType === "inventory_end") return state.mode === "ifrs" ? 6 : 4;
    if (ex.caseCode === "M2-WO-GT") return 6;
    if (ex.lines && ex.lines.length > 2) return Math.min(6, ex.lines.length);
    return 2;
  }

  function startNewExercise(exerciseObj, retryErrId) {
    activeRetryErrorId = retryErrId || null;
    lastFeedback = null;
    showSolutionFlag = false;

    if (exerciseObj) {
      currentExercise = exerciseObj;
    } else {
      var sf = (state.module === "basic" || state.module === "doubtful") ? state.subFilter[state.module] : "all";
      currentExercise = ENG.generateExercise(state.module, state.mode, state.currency, sf);
    }

    rows = [];
    var n = getDefaultRowCount(currentExercise);
    for (var i = 0; i < n; i++) {
      rows.push({ account: "", debit: "", credit: "" });
    }

    el.errorsSection.classList.add("hidden");
    el.workspaceSection.classList.remove("hidden");
    renderExercise();
    renderFeedback();
  }

  function accountOptionLabel(acct) {
    var baseName = acct.name[state.lang] || acct.name.en;
    if (!state.showClassHint) return baseName;
    var tag = state.mode === "fr" ? acct.frClass : acct.ifrsCategory;
    return baseName + " · [" + tag + "]";
  }

  function buildAccountOptions(selectedId) {
    var dict = t();
    var html = '<option value="">' + esc(dict.selectAccount) + "</option>";
    var sorted = DATA.accounts.slice().sort(function (a, b) {
      var na = a.name[state.lang] || a.name.en;
      var nb = b.name[state.lang] || b.name.en;
      return na.localeCompare(nb, state.lang === "fr" ? "fr" : "en");
    });
    for (var i = 0; i < sorted.length; i++) {
      var a = sorted[i];
      html += '<option value="' + esc(a.id) + '"' + (a.id === selectedId ? " selected" : "") + ">" + esc(accountOptionLabel(a)) + "</option>";
    }
    return html;
  }

  function renderExercise() {
    if (!currentExercise) return;
    var dict = t();
    el.caseTag.textContent = currentExercise.caseCode + " · " + (currentExercise.mode === "fr" ? "FR" : "IFRS");
    el.scenarioText.textContent = currentExercise.prompt[state.lang] || currentExercise.prompt.en;

    var noteKey = currentExercise.hintNoteKey;
    if (noteKey && dict.notes[noteKey]) {
      el.ruleNote.classList.remove("hidden");
      el.ruleNote.textContent = dict.notes[noteKey];
    } else {
      el.ruleNote.classList.add("hidden");
    }

    renderJournalRows();
  }

  function renderJournalRows() {
    var dict = t();
    var html = "";
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      html +=
        '<div class="j-row" data-idx="' + i + '">' +
          '<div class="j-row-acct">' +
            '<label>' + esc(dict.colAccount) + "</label>" +
            '<select class="inp-acct" data-idx="' + i + '">' + buildAccountOptions(r.account) + "</select>" +
          "</div>" +
          '<div>' +
            '<label>' + esc(dict.colDebit) + "</label>" +
            '<input type="text" inputmode="decimal" autocomplete="off" class="inp-dr" data-idx="' + i + '" placeholder="0" value="' + esc(r.debit) + '">' +
          "</div>" +
          '<div>' +
            '<label>' + esc(dict.colCredit) + "</label>" +
            '<input type="text" inputmode="decimal" autocomplete="off" class="inp-cr" data-idx="' + i + '" placeholder="0" value="' + esc(r.credit) + '">' +
          "</div>" +
          '<button type="button" class="btn-remove" data-idx="' + i + '" title="' + esc(dict.removeLine) + '" aria-label="' + esc(dict.removeLine) + '">&times;</button>' +
        "</div>";
    }
    el.journalRows.innerHTML = html;

    var accts = el.journalRows.querySelectorAll(".inp-acct");
    var drs = el.journalRows.querySelectorAll(".inp-dr");
    var crs = el.journalRows.querySelectorAll(".inp-cr");
    var rms = el.journalRows.querySelectorAll(".btn-remove");

    for (var j = 0; j < accts.length; j++) {
      accts[j].addEventListener("change", function (ev) {
        rows[Number(ev.target.getAttribute("data-idx"))].account = ev.target.value;
      });
      drs[j].addEventListener("input", function (ev) {
        var idx = Number(ev.target.getAttribute("data-idx"));
        rows[idx].debit = ev.target.value;
        updateTotals();
      });
      crs[j].addEventListener("input", function (ev) {
        var idx = Number(ev.target.getAttribute("data-idx"));
        rows[idx].credit = ev.target.value;
        updateTotals();
      });
      rms[j].addEventListener("click", function (ev) {
        var idx = Number(ev.currentTarget.getAttribute("data-idx"));
        if (rows.length > 1) {
          rows.splice(idx, 1);
          renderJournalRows();
        } else {
          rows[0] = { account: "", debit: "", credit: "" };
          renderJournalRows();
        }
      });
    }

    updateTotals();
  }

  function updateTotals() {
    var dict = t();
    var cur = ENG.getCurrency(currentExercise ? currentExercise.currency : state.currency);
    var sumDr = 0;
    var sumCr = 0;
    for (var i = 0; i < rows.length; i++) {
      var d = ENG.parseAmount(rows[i].debit);
      var c = ENG.parseAmount(rows[i].credit);
      if (isFinite(d) && d > 0) sumDr += d;
      if (isFinite(c) && c > 0) sumCr += c;
    }
    sumDr = ENG.roundMoney(sumDr, cur.decimals);
    sumCr = ENG.roundMoney(sumCr, cur.decimals);

    el.totalDrVal.textContent = ENG.formatMoney(sumDr, cur.code, state.lang);
    el.totalCrVal.textContent = ENG.formatMoney(sumCr, cur.code, state.lang);

    var tol = ENG.getTolerance(cur.decimals);
    var diff = ENG.roundMoney(Math.abs(sumDr - sumCr), cur.decimals);
    if (sumDr === 0 && sumCr === 0) {
      el.balancePill.className = "balance-pill neutral";
      el.balancePill.textContent = "—";
    } else if (diff <= tol + 1e-9) {
      el.balancePill.className = "balance-pill ok";
      el.balancePill.textContent = "✓ " + dict.balanced;
    } else {
      el.balancePill.className = "balance-pill err";
      el.balancePill.textContent = "✗ " + dict.unbalanced + " (" + ENG.formatMoney(diff, cur.code, state.lang) + ")";
    }
  }

  function recordError(code) {
    if (!currentExercise) return;
    // Avoid duplicating identical retry entry if already in log
    if (activeRetryErrorId) return;
    var entry = {
      id: "err_" + Date.now().toString(36) + "_" + Math.floor(Math.random() * 10000),
      timestamp: new Date().toISOString(),
      errorCode: code,
      exercise: JSON.parse(JSON.stringify(currentExercise))
    };
    state.errorLog.unshift(entry);
    if (state.errorLog.length > 60) state.errorLog.length = 60;
    saveState();
    renderTabs();
  }

  function handleCheck(clickedNoEntry) {
    if (!currentExercise) return;
    var cur = ENG.getCurrency(currentExercise.currency);
    var result = ENG.evaluateEntry(rows, currentExercise, cur.decimals, clickedNoEntry);
    lastFeedback = result;

    if (result.ok) {
      showSolutionFlag = true;
      state.solved += 1;
      state.streak += 1;
      if (activeRetryErrorId) {
        state.errorLog = state.errorLog.filter(function (item) {
          return item.id !== activeRetryErrorId;
        });
        activeRetryErrorId = null;
      }
      saveState();
      el.scoreVal.textContent = String(state.solved);
      el.streakVal.textContent = String(state.streak);
      renderTabs();
    } else if (result.code !== "empty") {
      state.streak = 0;
      el.streakVal.textContent = "0";
      recordError(result.code);
      saveState();
    }

    renderFeedback();
    el.feedbackSection.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function renderFeedback() {
    var dict = t();
    if (!lastFeedback && !showSolutionFlag) {
      el.feedbackSection.classList.add("hidden");
      return;
    }

    el.feedbackSection.classList.remove("hidden");

    if (lastFeedback) {
      var bannerCls = "feedback-box ";
      var msg = "";
      if (lastFeedback.ok) {
        bannerCls += "ok";
        msg = lastFeedback.code === "correctNoEntry" ? dict.correctNoEntryMsg : dict.correctMsg;
      } else if (lastFeedback.code === "empty") {
        bannerCls += "warn";
        msg = dict.diagnostics.empty;
      } else if (lastFeedback.code === "missedNoEntry") {
        bannerCls += "err";
        msg = dict.needNoEntryMsg + " (" + dict.statusSolved + ")";
      } else if (lastFeedback.code === "wrongNoEntry") {
        bannerCls += "err";
        msg = dict.wrongNoEntryMsg + " (" + dict.statusSolved + ")";
      } else {
        bannerCls += "err";
        msg = (dict.diagnostics[lastFeedback.code] || "") + " (" + dict.statusSolved + ")";
      }
      el.feedbackBanner.className = bannerCls;
      el.feedbackBanner.textContent = msg;
      el.feedbackBanner.classList.remove("hidden");
    } else {
      el.feedbackBanner.classList.add("hidden");
    }

    if (showSolutionFlag && currentExercise) {
      el.solutionWrap.classList.remove("hidden");
      el.solutionWrap.innerHTML = buildSolutionHtml(currentExercise);
    } else {
      el.solutionWrap.classList.add("hidden");
      el.solutionWrap.innerHTML = "";
    }
  }

  function buildSolutionHtml(ex) {
    var dict = t();
    var cur = ENG.getCurrency(ex.currency);
    var html = "";

    // 1. Reference Journal Entry
    html += '<h3 class="section-subtitle">' + esc(dict.solutionTitle) + "</h3>";
    if (ex.noEntryRequired || !ex.lines || ex.lines.length === 0) {
      html += '<div class="step-item"><strong>—</strong>' + esc(dict.noEntryLabel) + "</div>";
    } else {
      html += '<div class="table-wrap"><table class="ref-table"><thead><tr>' +
        "<th>" + esc(dict.colAccount) + "</th>" +
        '<th class="num">' + esc(dict.colDebit) + "</th>" +
        '<th class="num">' + esc(dict.colCredit) + "</th>" +
        "</tr></thead><tbody>";
      for (var i = 0; i < ex.lines.length; i++) {
        var l = ex.lines[i];
        var acct = ENG.getAccountById(l.account);
        var acctName = acct ? (acct.name[state.lang] || acct.name.en) : l.account;
        var tag = acct ? (ex.mode === "fr" ? acct.frClass : acct.ifrsCategory) : "";
        html += "<tr>" +
          "<td>" + esc(acctName) + '<span class="acct-sub">' + esc(tag) + "</span></td>" +
          '<td class="num">' + (l.debit > 0 ? esc(ENG.formatMoney(l.debit, cur.code, state.lang)) : "—") + "</td>" +
          '<td class="num">' + (l.credit > 0 ? esc(ENG.formatMoney(l.credit, cur.code, state.lang)) : "—") + "</td>" +
          "</tr>";
      }
      html += "</tbody></table></div>";
    }

    // 2. Step-by-Step Breakdown
    if (ex.steps && ex.steps.length > 0) {
      html += '<h3 class="section-subtitle">' + esc(dict.explanationTitle) + '</h3><div class="steps-list">';
      for (var s = 0; s < ex.steps.length; s++) {
        var st = ex.steps[s];
        html += '<div class="step-item"><strong>' + esc(st.label[state.lang] || st.label.en) + "</strong>" +
          esc(st.detail[state.lang] || st.detail.en) + "</div>";
      }
      html += "</div>";
    }

    // 3. Depreciation Schedule (Module 3)
    if (ex.schedule && ex.schedule.length > 0) {
      html += '<h3 class="section-subtitle">' + esc(dict.scheduleTitle) + "</h3>" +
        '<div class="table-wrap"><table class="ref-table"><thead><tr>' +
        "<th>" + esc(dict.schYear) + "</th>" +
        '<th class="num">' + esc(dict.schMonths) + "</th>" +
        '<th class="num">' + esc(dict.schDep) + "</th>" +
        '<th class="num">' + esc(dict.schAccum) + "</th>" +
        '<th class="num">' + esc(dict.schVnc) + "</th>" +
        "</tr></thead><tbody>";
      for (var k = 0; k < ex.schedule.length; k++) {
        var r = ex.schedule[k];
        html += '<tr class="' + (r.isTarget ? "target-row" : "") + '">' +
          "<td>" + r.year + (r.isTarget ? " ★" : "") + "</td>" +
          '<td class="num">' + r.months + "/12</td>" +
          '<td class="num">' + esc(ENG.formatMoney(r.dep, cur.code, state.lang)) + "</td>" +
          '<td class="num">' + esc(ENG.formatMoney(r.accum, cur.code, state.lang)) + "</td>" +
          '<td class="num">' + esc(ENG.formatMoney(r.vnc, cur.code, state.lang)) + "</td>" +
          "</tr>";
      }
      html += "</tbody></table></div>";
    }

    // 4. T-Accounts & Accounting Equation (if non-empty entry)
    if (ex.lines && ex.lines.length > 0) {
      var tAccts = ENG.computeTAccounts(ex.lines, cur.decimals);
      html += '<h3 class="section-subtitle">' + esc(dict.tAccountsTitle) + '</h3><div class="t-grid">';
      for (var ta = 0; ta < tAccts.length; ta++) {
        var item = tAccts[ta];
        var acInfo = ENG.getAccountById(item.id);
        var tName = acInfo ? (acInfo.name[state.lang] || acInfo.name.en) : item.id;
        var drLines = item.debits.map(function (v) { return "<div>" + esc(ENG.formatMoney(v, cur.code, state.lang)) + "</div>"; }).join("");
        var crLines = item.credits.map(function (v) { return "<div>" + esc(ENG.formatMoney(v, cur.code, state.lang)) + "</div>"; }).join("");
        var balLabel = item.balanceSide === "zero"
          ? "0"
          : (item.balanceSide === "debit" ? "Dr " : "Cr ") + ENG.formatMoney(item.balance, cur.code, state.lang);
        html += '<div class="t-card"><div class="t-title">' + esc(tName) + '</div>' +
          '<div class="t-body"><div class="t-col dr">' + drLines + '</div><div class="t-col cr">' + crLines + '</div></div>' +
          '<div class="t-bal">' + esc(balLabel) + "</div></div>";
      }
      html += "</div>";

      var eq = ENG.computeEquationImpact(ex.lines, cur.decimals);
      var signFmt = function (v) { return (v > 0 ? "+" : "") + ENG.formatMoney(v, cur.code, state.lang); };
      html += '<h3 class="section-subtitle">' + esc(dict.eqTitle) + '</h3><div class="eq-grid">' +
        '<div class="eq-tile"><small>' + esc(dict.eqAssets) + "</small><strong>" + esc(signFmt(eq.assets)) + "</strong></div>" +
        '<div class="eq-tile"><small>' + esc(dict.eqLiab) + "</small><strong>" + esc(signFmt(eq.liabilities)) + "</strong></div>" +
        '<div class="eq-tile"><small>' + esc(dict.eqEquity) + "</small><strong>" + esc(signFmt(eq.equity)) + "</strong></div>" +
        '<div class="eq-tile"><small>' + esc(dict.eqNetInc) + "</small><strong>" + esc(signFmt(eq.netIncome)) + "</strong></div>" +
        "</div>";
      if (eq.balanced) {
        html += '<div class="eq-verify">✓ ' + esc(dict.eqCheckOk) + "</div>";
      }
    }

    return html;
  }

  function showErrorView() {
    var dict = t();
    el.workspaceSection.classList.add("hidden");
    el.feedbackSection.classList.add("hidden");
    el.errorsSection.classList.remove("hidden");

    if (state.errorLog.length === 0) {
      el.clearLogBtn.classList.add("hidden");
      el.errorList.innerHTML = '<div class="empty-state">' + esc(dict.errorLogEmpty) + "</div>";
      return;
    }

    el.clearLogBtn.classList.remove("hidden");
    var html = "";
    for (var i = 0; i < state.errorLog.length; i++) {
      var item = state.errorLog[i];
      var ex = item.exercise;
      var errLabel = dict.errorTypes[item.errorCode] || item.errorCode;
      var dt = "";
      try {
        dt = new Date(item.timestamp).toLocaleDateString(state.lang === "fr" ? "fr-FR" : "en-US", {
          month: "short", day: "numeric", hour: "2-digit", minute: "2-digit"
        });
      } catch (e) { dt = ""; }
      html +=
        '<div class="error-item">' +
          '<div class="error-meta">' +
            '<span class="err-badge">' + esc(errLabel) + "</span>" +
            '<span class="case-tag">' + esc(ex.caseCode) + " · " + (ex.mode === "fr" ? "FR" : "IFRS") + "</span>" +
            '<span style="color:var(--text-muted)">' + esc(dt) + "</span>" +
          "</div>" +
          '<p class="error-prompt">' + esc(ex.prompt[state.lang] || ex.prompt.en) + "</p>" +
          '<div class="error-actions">' +
            '<button type="button" class="btn btn-primary btn-retry" data-id="' + esc(item.id) + '">' + esc(dict.retryExercise) + "</button>" +
            '<button type="button" class="btn btn-ghost btn-del-err" data-id="' + esc(item.id) + '">' + esc(dict.deleteError) + "</button>" +
          "</div>" +
        "</div>";
    }
    el.errorList.innerHTML = html;

    var retryBtns = el.errorList.querySelectorAll(".btn-retry");
    var delBtns = el.errorList.querySelectorAll(".btn-del-err");
    for (var j = 0; j < retryBtns.length; j++) {
      retryBtns[j].addEventListener("click", function (ev) {
        var id = ev.currentTarget.getAttribute("data-id");
        var found = state.errorLog.filter(function (x) { return x.id === id; })[0];
        if (found) {
          state.module = found.exercise.module;
          state.mode = found.exercise.mode;
          state.currency = found.exercise.currency;
          saveState();
          renderStaticText();
          renderTabs();
          renderSubFilters();
          startNewExercise(JSON.parse(JSON.stringify(found.exercise)), found.id);
        }
      });
    }
    for (var k = 0; k < delBtns.length; k++) {
      delBtns[k].addEventListener("click", function (ev) {
        var id = ev.currentTarget.getAttribute("data-id");
        state.errorLog = state.errorLog.filter(function (x) { return x.id !== id; });
        saveState();
        renderTabs();
        showErrorView();
      });
    }
  }

  function bindEvents() {
    el.langBtn.addEventListener("click", function () {
      state.lang = state.lang === "fr" ? "en" : "fr";
      saveState();
      renderStaticText();
      renderTabs();
      renderSubFilters();
      if (state.module === "errors") {
        showErrorView();
      } else {
        renderExercise();
        renderFeedback();
      }
    });

    el.themeBtn.addEventListener("click", function () {
      state.theme = state.theme === "dark" ? "light" : "dark";
      saveState();
      applyTheme();
    });

    el.modeSelect.addEventListener("change", function () {
      state.mode = el.modeSelect.value === "ifrs" ? "ifrs" : "fr";
      saveState();
      if (state.module !== "errors") startNewExercise();
    });

    el.currencySelect.addEventListener("change", function () {
      state.currency = ENG.getCurrency(el.currencySelect.value).code;
      saveState();
      if (state.module !== "errors") startNewExercise();
    });

    el.showClassToggle.addEventListener("change", function () {
      state.showClassHint = !!el.showClassToggle.checked;
      saveState();
      renderJournalRows();
    });

    el.addLineBtn.addEventListener("click", function () {
      rows.push({ account: "", debit: "", credit: "" });
      renderJournalRows();
    });

    el.checkBtn.addEventListener("click", function () {
      handleCheck(false);
    });

    el.noEntryBtn.addEventListener("click", function () {
      handleCheck(true);
    });

    el.showSolBtn.addEventListener("click", function () {
      showSolutionFlag = true;
      renderFeedback();
      el.feedbackSection.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });

    el.newExBtn.addEventListener("click", function () {
      startNewExercise();
    });

    el.clearLogBtn.addEventListener("click", function () {
      state.errorLog = [];
      saveState();
      renderTabs();
      showErrorView();
    });

    // PWA install prompt
    window.addEventListener("beforeinstallprompt", function (e) {
      e.preventDefault();
      deferredInstallPrompt = e;
      el.installBtn.classList.remove("hidden");
    });

    el.installBtn.addEventListener("click", function () {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      deferredInstallPrompt.userChoice.then(function () {
        deferredInstallPrompt = null;
        el.installBtn.classList.add("hidden");
      });
    });

    window.addEventListener("appinstalled", function () {
      el.installBtn.classList.add("hidden");
    });
  }

  function registerSW() {
    if ("serviceWorker" in navigator) {
      window.addEventListener("load", function () {
        navigator.serviceWorker.register("./sw.js").catch(function () {
          // Ignore registration error on file:// previews
        });
      });
    }
  }

  function init() {
    cacheElements();
    renderStaticText();
    renderTabs();
    renderSubFilters();
    bindEvents();
    if (state.module === "errors") {
      showErrorView();
    } else {
      startNewExercise();
    }
    registerSW();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
