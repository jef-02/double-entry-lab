/**
 * DoubleEntry Lab v1.0.1 - Accounting Engine & Error Diagnostics
 * Author: Jefferson Fleuriné (github.com/jef-02)
 * License: MIT
 *
 * Implements:
 * - Module 1: Basic Operations (OP-1 to OP-7) & Separate Period-End Periodic Inventory
 * - Module 2: Doubtful Accounts (FR Classes 1-7 & IFRS Allowance, Net Imputation Write-Off)
 * - Module 3: Straight-Line Depreciation (monthly prorata m/12 from availability date, residual floor)
 * - Order-independent, duplicate-aggregating evaluator with smart diagnostic priority
 */

(function () {
  "use strict";

  var DATA = window.DEL_DATA;

  function getCurrency(code) {
    for (var i = 0; i < DATA.currencies.length; i++) {
      if (DATA.currencies[i].code === code) return DATA.currencies[i];
    }
    return DATA.currencies[0];
  }

  function getAccountById(id) {
    for (var i = 0; i < DATA.accounts.length; i++) {
      if (DATA.accounts[i].id === id) return DATA.accounts[i];
    }
    return null;
  }

  function getTolerance(decimals) {
    return decimals === 0 ? 0 : 0.01;
  }

  function roundMoney(val, decimals) {
    var d = typeof decimals === "number" ? decimals : 2;
    if (!isFinite(val)) return 0;
    var factor = Math.pow(10, d);
    var sign = val < 0 ? -1 : 1;
    var res = sign * Math.round((Math.abs(val) + 1e-9) * factor) / factor;
    return res === 0 ? 0 : res;
  }

  function parseAmount(raw) {
    if (typeof raw === "number") return isFinite(raw) ? raw : NaN;
    if (typeof raw !== "string") return 0;
    var s = raw.trim().replace(/[\s\u00A0\u202F]/g, "");
    if (s === "") return 0;

    var hasComma = s.indexOf(",") !== -1;
    var hasDot = s.indexOf(".") !== -1;

    if (hasComma && hasDot) {
      if (s.lastIndexOf(",") > s.lastIndexOf(".")) {
        // European style: 1.500,50
        s = s.replace(/\./g, "").replace(",", ".");
      } else {
        // US style: 1,500.50
        s = s.replace(/,/g, "");
      }
    } else if (hasComma) {
      var parts = s.split(",");
      if (parts.length === 2 && parts[1].length <= 2) {
        s = parts[0] + "." + parts[1];
      } else {
        s = s.replace(/,/g, "");
      }
    }

    var n = Number(s);
    return isFinite(n) ? n : NaN;
  }

  function formatMoney(val, currencyCode, lang) {
    var cur = getCurrency(currencyCode);
    var rounded = roundMoney(val, cur.decimals);
    var locale = lang === "fr" ? "fr-FR" : "en-US";
    try {
      var numStr = rounded.toLocaleString(locale, {
        minimumFractionDigits: cur.decimals,
        maximumFractionDigits: cur.decimals
      });
      return cur.symbol + " " + numStr;
    } catch (e) {
      return cur.symbol + " " + rounded.toFixed(cur.decimals);
    }
  }

  function formatPlainNumber(val, decimals) {
    var d = typeof decimals === "number" ? decimals : 2;
    return roundMoney(val, d).toFixed(d);
  }

  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function scaleAmount(baseUsd, currencyCode) {
    var cur = getCurrency(currencyCode);
    return roundMoney(baseUsd * cur.scale, cur.decimals);
  }

  function makeId() {
    return "ex_" + Date.now().toString(36) + "_" + Math.floor(Math.random() * 100000).toString(36);
  }

  function monthName(m, lang) {
    var list = DATA.months[lang] || DATA.months.en;
    return list[m] || String(m);
  }

  function buildDepreciationSchedule(cost, residual, lifeYears, availMonth, startYear, decimals) {
    var d = typeof decimals === "number" ? decimals : 2;
    var costR = roundMoney(cost, d);
    var resR = roundMoney(residual, d);
    if (costR < resR || resR < 0 || lifeYears < 1 || availMonth < 1 || availMonth > 12) {
      return [];
    }
    var base = roundMoney(costR - resR, d);
    if (base <= 0) return [];

    var annualExact = base / lifeYears;
    var totalMonths = lifeYears * 12;
    var monthsRem = totalMonths;
    var accum = 0;
    var rows = [];
    var yr = startYear;
    var first = true;

    while (monthsRem > 0) {
      var m = first ? (13 - availMonth) : Math.min(12, monthsRem);
      first = false;
      var dep;
      if (m === monthsRem) {
        // Final period plug guarantees accum === base and VNC === residual exactly
        dep = roundMoney(base - accum, d);
      } else {
        dep = roundMoney(annualExact * (m / 12), d);
        if (roundMoney(accum + dep, d) > base) {
          dep = roundMoney(base - accum, d);
        }
      }
      accum = roundMoney(accum + dep, d);
      var vnc = roundMoney(costR - accum, d);
      if (vnc < resR) vnc = resR;
      rows.push({
        year: yr,
        months: m,
        dep: dep,
        accum: accum,
        vnc: vnc
      });
      monthsRem -= m;
      yr += 1;
    }
    return rows;
  }

  // ---------------- MODULE 1 GENERATORS ----------------

  function genBasicOps(mode, currencyCode) {
    var op = pick(["op1", "op2", "op3", "op4", "op5", "op6", "op7"]);
    var fmt = function (v, l) { return formatMoney(v, currencyCode, l); };
    var cashOrCredit;

    if (op === "op1") {
      var cap = scaleAmount(randInt(100, 400) * 100, currencyCode);
      return {
        id: makeId(),
        module: "basic",
        subType: "ops",
        caseCode: "OP-1",
        mode: mode,
        currency: currencyCode,
        noEntryRequired: false,
        hintNoteKey: "periodic",
        prompt: {
          en: "The owner invests " + fmt(cap, "en") + " in cash into the business bank account as initial capital.",
          fr: "Le propriétaire apporte " + fmt(cap, "fr") + " en espèces sur le compte bancaire pour constituer le capital initial."
        },
        steps: [
          {
            label: { en: "Rule", fr: "Règle" },
            detail: {
              en: "Cash & Bank increases (Debit); Owner's Capital increases (Credit).",
              fr: "La Trésorerie augmente (Débit) ; le Capital social augmente (Crédit)."
            }
          }
        ],
        lines: [
          { account: "cash", debit: cap, credit: 0 },
          { account: "capital", debit: 0, credit: cap }
        ],
        schedule: null
      };
    }

    if (op === "op2") {
      var eqAmt = scaleAmount(randInt(30, 140) * 100, currencyCode);
      cashOrCredit = pick(["cash", "ap"]);
      return {
        id: makeId(),
        module: "basic",
        subType: "ops",
        caseCode: "OP-2",
        mode: mode,
        currency: currencyCode,
        noEntryRequired: false,
        hintNoteKey: "periodic",
        prompt: {
          en: "The business purchases office equipment for " + fmt(eqAmt, "en") + (cashOrCredit === "cash" ? ", paid immediately by bank transfer." : ", on credit from a supplier."),
          fr: "L'entreprise achète du matériel de bureau pour " + fmt(eqAmt, "fr") + (cashOrCredit === "cash" ? ", payé immédiatement par virement bancaire." : ", à crédit auprès d'un fournisseur.")
        },
        steps: [
          {
            label: { en: "Rule", fr: "Règle" },
            detail: {
              en: "Long-term Equipment increases (Debit); " + (cashOrCredit === "cash" ? "Cash decreases (Credit)." : "Accounts Payable increases (Credit)."),
              fr: "Les Immobilisations corporelles augmentent (Débit) ; " + (cashOrCredit === "cash" ? "la Trésorerie diminue (Crédit)." : "les dettes Fournisseurs augmentent (Crédit).")
            }
          }
        ],
        lines: [
          { account: "equipment", debit: eqAmt, credit: 0 },
          { account: cashOrCredit, debit: 0, credit: eqAmt }
        ],
        schedule: null
      };
    }

    if (op === "op3") {
      var pur = scaleAmount(randInt(18, 95) * 100, currencyCode);
      cashOrCredit = pick(["cash", "ap"]);
      return {
        id: makeId(),
        module: "basic",
        subType: "ops",
        caseCode: "OP-3",
        mode: mode,
        currency: currencyCode,
        noEntryRequired: false,
        hintNoteKey: "periodic",
        prompt: {
          en: "Using the periodic inventory method, the business purchases merchandise for resale totaling " + fmt(pur, "en") + (cashOrCredit === "cash" ? ", paid in cash." : ", on credit from a supplier."),
          fr: "En inventaire intermittent, l'entreprise achète des marchandises pour " + fmt(pur, "fr") + (cashOrCredit === "cash" ? ", payées au comptant." : ", à crédit auprès d'un fournisseur.")
        },
        steps: [
          {
            label: { en: "Periodic Method", fr: "Inventaire intermittent" },
            detail: {
              en: "Record purchases directly in Purchases (do NOT debit Inventory during the period).",
              fr: "Enregistrez dans Achats de marchandises (ne PAS débiter Stocks en cours de période)."
            }
          }
        ],
        lines: [
          { account: "purchases", debit: pur, credit: 0 },
          { account: cashOrCredit, debit: 0, credit: pur }
        ],
        schedule: null
      };
    }

    if (op === "op4") {
      var sale = scaleAmount(randInt(25, 130) * 100, currencyCode);
      var cashOrAr = pick(["cash", "ar"]);
      return {
        id: makeId(),
        module: "basic",
        subType: "ops",
        caseCode: "OP-4",
        mode: mode,
        currency: currencyCode,
        noEntryRequired: false,
        hintNoteKey: "periodic",
        prompt: {
          en: "Using the periodic inventory method, the business sells merchandise for " + fmt(sale, "en") + (cashOrAr === "cash" ? " for cash." : " on credit to a customer."),
          fr: "En inventaire intermittent, l'entreprise vend des marchandises pour " + fmt(sale, "fr") + (cashOrAr === "cash" ? " au comptant." : " à crédit à un client.")
        },
        steps: [
          {
            label: { en: "Periodic Method", fr: "Inventaire intermittent" },
            detail: {
              en: "Record revenue only (do NOT record COGS / Inventory sortie during the period).",
              fr: "Comptabilisez uniquement le produit de vente (aucune sortie de stock en cours de période)."
            }
          }
        ],
        lines: [
          { account: cashOrAr, debit: sale, credit: 0 },
          { account: "sales", debit: 0, credit: sale }
        ],
        schedule: null
      };
    }

    if (op === "op5") {
      var col = scaleAmount(randInt(12, 80) * 100, currencyCode);
      return {
        id: makeId(),
        module: "basic",
        subType: "ops",
        caseCode: "OP-5",
        mode: mode,
        currency: currencyCode,
        noEntryRequired: false,
        hintNoteKey: "periodic",
        prompt: {
          en: "A customer pays " + fmt(col, "en") + " by bank transfer to settle an existing credit balance.",
          fr: "Un client règle " + fmt(col, "fr") + " par virement bancaire sur une créance existante."
        },
        steps: [
          {
            label: { en: "Rule", fr: "Règle" },
            detail: {
              en: "Cash increases (Debit); Accounts Receivable decreases (Credit).",
              fr: "La Trésorerie augmente (Débit) ; la créance Clients diminue (Crédit)."
            }
          }
        ],
        lines: [
          { account: "cash", debit: col, credit: 0 },
          { account: "ar", debit: 0, credit: col }
        ],
        schedule: null
      };
    }

    if (op === "op6") {
      var pay = scaleAmount(randInt(10, 75) * 100, currencyCode);
      return {
        id: makeId(),
        module: "basic",
        subType: "ops",
        caseCode: "OP-6",
        mode: mode,
        currency: currencyCode,
        noEntryRequired: false,
        hintNoteKey: "periodic",
        prompt: {
          en: "The business pays a supplier " + fmt(pay, "en") + " from its bank account to settle an outstanding invoice.",
          fr: "L'entreprise paie " + fmt(pay, "fr") + " par banque à un fournisseur pour solder une facture antérieure."
        },
        steps: [
          {
            label: { en: "Rule", fr: "Règle" },
            detail: {
              en: "Accounts Payable decreases (Debit); Cash decreases (Credit).",
              fr: "La dette Fournisseurs diminue (Débit) ; la Trésorerie diminue (Crédit)."
            }
          }
        ],
        lines: [
          { account: "ap", debit: pay, credit: 0 },
          { account: "cash", debit: 0, credit: pay }
        ],
        schedule: null
      };
    }

    // op7: operating expenses (compound rent + salary or single)
    var kind = pick(["rent", "salary", "both"]);
    var rent = scaleAmount(randInt(8, 25) * 100, currencyCode);
    var sal = scaleAmount(randInt(18, 50) * 100, currencyCode);
    var cur = getCurrency(currencyCode);

    if (kind === "rent") {
      return {
        id: makeId(),
        module: "basic",
        subType: "ops",
        caseCode: "OP-7",
        mode: mode,
        currency: currencyCode,
        noEntryRequired: false,
        hintNoteKey: "periodic",
        prompt: {
          en: "The business pays monthly office rent of " + fmt(rent, "en") + " in cash.",
          fr: "L'entreprise paie le loyer mensuel du local de " + fmt(rent, "fr") + " par caisse/banque."
        },
        steps: [
          {
            label: { en: "Rule", fr: "Règle" },
            detail: {
              en: "Rent Expense increases (Debit); Cash decreases (Credit).",
              fr: "La charge Loyer augmente (Débit) ; la Trésorerie diminue (Crédit)."
            }
          }
        ],
        lines: [
          { account: "rent_exp", debit: rent, credit: 0 },
          { account: "cash", debit: 0, credit: rent }
        ],
        schedule: null
      };
    }

    if (kind === "salary") {
      return {
        id: makeId(),
        module: "basic",
        subType: "ops",
        caseCode: "OP-7",
        mode: mode,
        currency: currencyCode,
        noEntryRequired: false,
        hintNoteKey: "periodic",
        prompt: {
          en: "The business pays employee salaries of " + fmt(sal, "en") + " via bank transfer.",
          fr: "L'entreprise verse les salaires du mois pour " + fmt(sal, "fr") + " par virement bancaire."
        },
        steps: [
          {
            label: { en: "Rule", fr: "Règle" },
            detail: {
              en: "Salaries Expense increases (Debit); Cash decreases (Credit).",
              fr: "Les Charges de personnel augmentent (Débit) ; la Trésorerie diminue (Crédit)."
            }
          }
        ],
        lines: [
          { account: "salary_exp", debit: sal, credit: 0 },
          { account: "cash", debit: 0, credit: sal }
        ],
        schedule: null
      };
    }

    var totalExp = roundMoney(rent + sal, cur.decimals);
    return {
      id: makeId(),
      module: "basic",
      subType: "ops",
      caseCode: "OP-7",
      mode: mode,
      currency: currencyCode,
      noEntryRequired: false,
      hintNoteKey: "periodic",
      prompt: {
        en: "The business pays both monthly rent (" + fmt(rent, "en") + ") and employee salaries (" + fmt(sal, "en") + ") in one combined bank payment.",
        fr: "L'entreprise règle en un seul virement bancaire le loyer mensuel (" + fmt(rent, "fr") + ") et les salaires (" + fmt(sal, "fr") + ")."
      },
      steps: [
        {
          label: { en: "Compound Entry", fr: "Écriture composée" },
          detail: {
            en: "Debit Rent (" + fmt(rent, "en") + ") and Salaries (" + fmt(sal, "en") + "); Credit Cash for the total (" + fmt(totalExp, "en") + ").",
            fr: "Débitez Loyer (" + fmt(rent, "fr") + ") et Salaires (" + fmt(sal, "fr") + ") ; créditez Trésorerie du total (" + fmt(totalExp, "fr") + ")."
          }
        }
      ],
      lines: [
        { account: "rent_exp", debit: rent, credit: 0 },
        { account: "salary_exp", debit: sal, credit: 0 },
        { account: "cash", debit: 0, credit: totalExp }
      ],
      schedule: null
    };
  }

  function genInventoryEnd(mode, currencyCode) {
    var cur = getCurrency(currencyCode);
    var fmt = function (v, l) { return formatMoney(v, currencyCode, l); };
    var si = scaleAmount(randInt(20, 60) * 100, currencyCode);
    var pur = scaleAmount(randInt(60, 150) * 100, currencyCode);
    var scenario = pick(["increase", "decrease", "same"]);
    var sf;
    if (scenario === "increase") {
      sf = roundMoney(si + scaleAmount(randInt(5, 25) * 100, currencyCode), cur.decimals);
    } else if (scenario === "decrease") {
      var drop = scaleAmount(randInt(5, 18) * 100, currencyCode);
      sf = roundMoney(Math.max(scaleAmount(400, currencyCode), si - drop), cur.decimals);
    } else {
      sf = si;
    }

    var varStock = roundMoney(si - sf, cur.decimals); // FR: SI - SF
    var cogs = roundMoney(si + pur - sf, cur.decimals);
    var varDescEn = varStock < 0
      ? "Credit balance of " + fmt(Math.abs(varStock), "en") + " (inventory increased — reduces expenses)."
      : (varStock > 0 ? "Debit balance of " + fmt(varStock, "en") + " (inventory decreased — increases expenses)." : "Zero net change (still cancel SI and record SF).");
    var varDescFr = varStock < 0
      ? "Solde créditeur de " + fmt(Math.abs(varStock), "fr") + " (stockage — diminue les charges)."
      : (varStock > 0 ? "Solde débiteur de " + fmt(varStock, "fr") + " (déstockage — augmente les charges)." : "Variation nette nulle (on annule quand même SI et on constate SF).");

    if (mode === "fr") {
      return {
        id: makeId(),
        module: "basic",
        subType: "inventory_end",
        caseCode: scenario === "increase" ? "INV-UP" : (scenario === "decrease" ? "INV-DN" : "INV-EQ"),
        mode: mode,
        currency: currencyCode,
        noEntryRequired: false,
        hintNoteKey: "periodic",
        prompt: {
          en: "Period-end periodic inventory adjustment (Francophone classes): Opening Inventory (SI) is " + fmt(si, "en") + ", Purchases during the period totaled " + fmt(pur, "en") + ", and the physical count shows Ending Inventory (SF) of " + fmt(sf, "en") + ". Enter BOTH closing entries (cancel SI, then record SF).",
          fr: "Ajustement de stock de fin de période (inventaire intermittent) : Stock initial (SI) = " + fmt(si, "fr") + ", Achats de la période = " + fmt(pur, "fr") + ", Stock final physique (SF) = " + fmt(sf, "fr") + ". Passez les DEUX écritures (annulation de SI puis constatation de SF)."
        },
        steps: [
          {
            label: { en: "1. Cancel Opening Inventory (SI)", fr: "1. Annuler le Stock initial (SI)" },
            detail: {
              en: "Dr Inventory Change " + fmt(si, "en") + " / Cr Inventory " + fmt(si, "en"),
              fr: "Dr Variation des stocks " + fmt(si, "fr") + " / Cr Stocks de marchandises " + fmt(si, "fr")
            }
          },
          {
            label: { en: "2. Record Ending Inventory (SF)", fr: "2. Constater le Stock final (SF)" },
            detail: {
              en: "Dr Inventory " + fmt(sf, "en") + " / Cr Inventory Change " + fmt(sf, "en"),
              fr: "Dr Stocks de marchandises " + fmt(sf, "fr") + " / Cr Variation des stocks " + fmt(sf, "fr")
            }
          },
          {
            label: { en: "Resulting Check", fr: "Contrôle de résultat" },
            detail: {
              en: varDescEn + " CAMV / COGS = SI + Purchases − SF = " + fmt(cogs, "en") + ".",
              fr: varDescFr + " CAMV = SI + Achats − SF = " + fmt(cogs, "fr") + "."
            }
          }
        ],
        lines: [
          { account: "inventory_change", debit: si, credit: 0 },
          { account: "inventory", debit: 0, credit: si },
          { account: "inventory", debit: sf, credit: 0 },
          { account: "inventory_change", debit: 0, credit: sf }
        ],
        schedule: null
      };
    }

    // IFRS / Universal Periodic closing entries to COGS
    return {
      id: makeId(),
      module: "basic",
      subType: "inventory_end",
      caseCode: scenario === "increase" ? "INV-UP" : (scenario === "decrease" ? "INV-DN" : "INV-EQ"),
      mode: mode,
      currency: currencyCode,
      noEntryRequired: false,
      hintNoteKey: "periodic",
      prompt: {
        en: "Period-end periodic inventory adjustment (IFRS / COGS closing): Opening Inventory (SI) is " + fmt(si, "en") + ", Purchases during the period totaled " + fmt(pur, "en") + ", and Ending Inventory (SF) is " + fmt(sf, "en") + ". Record the 3 closing steps: (1) close SI to COGS, (2) transfer Purchases to COGS, and (3) record SF from COGS.",
        fr: "Ajustement de stock de fin de période (clôture IFRS / CMV) : Stock initial (SI) = " + fmt(si, "fr") + ", Achats de la période = " + fmt(pur, "fr") + ", Stock final (SF) = " + fmt(sf, "fr") + ". Passez les 3 écritures : (1) solder SI dans CMV, (2) transférer Achats dans CMV, (3) constater SF par crédit de CMV."
      },
      steps: [
        {
          label: { en: "1. Close SI to COGS", fr: "1. Solder SI dans CMV" },
          detail: {
            en: "Dr COGS " + fmt(si, "en") + " / Cr Inventory " + fmt(si, "en"),
            fr: "Dr Coût des marchandises vendues " + fmt(si, "fr") + " / Cr Stocks " + fmt(si, "fr")
          }
        },
        {
          label: { en: "2. Transfer Purchases to COGS", fr: "2. Transférer Achats dans CMV" },
          detail: {
            en: "Dr COGS " + fmt(pur, "en") + " / Cr Purchases " + fmt(pur, "en"),
            fr: "Dr Coût des marchandises vendues " + fmt(pur, "fr") + " / Cr Achats " + fmt(pur, "fr")
          }
        },
        {
          label: { en: "3. Record Ending Inventory (SF)", fr: "3. Constater le Stock final (SF)" },
          detail: {
            en: "Dr Inventory " + fmt(sf, "en") + " / Cr COGS " + fmt(sf, "en") + "  → Net COGS = " + fmt(cogs, "en") + ".",
            fr: "Dr Stocks " + fmt(sf, "fr") + " / Cr CMV " + fmt(sf, "fr") + "  → CMV net = " + fmt(cogs, "fr") + "."
          }
        }
      ],
      lines: [
        { account: "cogs", debit: si, credit: 0 },
        { account: "inventory", debit: 0, credit: si },
        { account: "cogs", debit: pur, credit: 0 },
        { account: "purchases", debit: 0, credit: pur },
        { account: "inventory", debit: sf, credit: 0 },
        { account: "cogs", debit: 0, credit: sf }
      ],
      schedule: null
    };
  }

  // ---------------- MODULE 2 GENERATORS ----------------

  function genDoubtfulProvision(mode, currencyCode) {
    var cur = getCurrency(currencyCode);
    var fmt = function (v, l) { return formatMoney(v, currencyCode, l); };
    var caseKind = pick(["initial", "increase", "decrease", "unchanged"]);
    var debt = scaleAmount(randInt(20, 80) * 100, currencyCode);
    var arAcct = mode === "fr" ? "ar_doubtful" : "ar";

    if (caseKind === "initial") {
      var rate = pick([20, 25, 30, 35, 40, 50]);
      var prov = roundMoney(debt * (rate / 100), cur.decimals);
      if (mode === "fr") {
        return {
          id: makeId(),
          module: "doubtful",
          subType: "provision",
          caseCode: "M2-INIT",
          mode: mode,
          currency: currencyCode,
          noEntryRequired: false,
          hintNoteKey: "netImputation",
          prompt: {
            en: "A customer owing " + fmt(debt, "en") + " faces payment difficulties (no prior allowance). Reclassify the receivable as doubtful AND record a " + rate + "% allowance.",
            fr: "Un client qui doit " + fmt(debt, "fr") + " présente des difficultés de paiement (aucune provision antérieure). Reclassez la créance en client douteux ET constituez une dépréciation de " + rate + " %."
          },
          steps: [
            {
              label: { en: "1. Reclassify Customer", fr: "1. Reclasser la créance" },
              detail: {
                en: "Dr Doubtful Accounts Receivable " + fmt(debt, "en") + " / Cr Accounts Receivable " + fmt(debt, "en"),
                fr: "Dr Clients douteux " + fmt(debt, "fr") + " / Cr Clients " + fmt(debt, "fr")
              }
            },
            {
              label: { en: "2. Allowance Calculation", fr: "2. Calcul de la provision" },
              detail: {
                en: fmt(debt, "en") + " × " + rate + "% = " + fmt(prov, "en") + " (Dr Bad Debt Expense / Cr Allowance).",
                fr: fmt(debt, "fr") + " × " + rate + " % = " + fmt(prov, "fr") + " (Dr Dotations / Cr Dépréciations clients)."
              }
            }
          ],
          lines: [
            { account: "ar_doubtful", debit: debt, credit: 0 },
            { account: "ar", debit: 0, credit: debt },
            { account: "bad_debt_prov", debit: prov, credit: 0 },
            { account: "allowance", debit: 0, credit: prov }
          ],
          schedule: null
        };
      }

      return {
        id: makeId(),
        module: "doubtful",
        subType: "provision",
        caseCode: "M2-INIT",
        mode: mode,
        currency: currencyCode,
        noEntryRequired: false,
        hintNoteKey: "netImputation",
        prompt: {
          en: "A customer balance of " + fmt(debt, "en") + " is assessed with " + rate + "% collection risk (no prior allowance). Under IFRS / Allowance method, record the initial allowance (no reclassification entry required).",
          fr: "Une créance client de " + fmt(debt, "fr") + " présente un risque de perte de " + rate + " % (sans provision antérieure). Selon la méthode IFRS / Allowance, constituez la provision (sans reclassement séparé)."
        },
        steps: [
          {
            label: { en: "Allowance Calculation", fr: "Calcul de la provision" },
            detail: {
              en: fmt(debt, "en") + " × " + rate + "% = " + fmt(prov, "en") + ". Net Receivable = " + fmt(debt - prov, "en") + ".",
              fr: fmt(debt, "fr") + " × " + rate + " % = " + fmt(prov, "fr") + ". Valeur nette = " + fmt(debt - prov, "fr") + "."
            }
          }
        ],
        lines: [
          { account: "bad_debt_prov", debit: prov, credit: 0 },
          { account: "allowance", debit: 0, credit: prov }
        ],
        schedule: null
      };
    }

    if (caseKind === "increase") {
      var oldRate = pick([20, 25, 30]);
      var newRate = pick([45, 50, 60, 70]);
      var pOld = roundMoney(debt * (oldRate / 100), cur.decimals);
      var pNew = roundMoney(debt * (newRate / 100), cur.decimals);
      var delta = roundMoney(pNew - pOld, cur.decimals);
      return {
        id: makeId(),
        module: "doubtful",
        subType: "provision",
        caseCode: "M2-INC",
        mode: mode,
        currency: currencyCode,
        noEntryRequired: false,
        hintNoteKey: "netImputation",
        prompt: {
          en: "Year-end review: Doubtful receivable = " + fmt(debt, "en") + ". Prior allowance = " + fmt(pOld, "en") + " (" + oldRate + "%). Risk has increased; required new allowance is " + newRate + "% of the receivable. Record the adjustment.",
          fr: "Révision de clôture : Créance douteuse = " + fmt(debt, "fr") + ". Provision existante = " + fmt(pOld, "fr") + " (" + oldRate + " %). Le risque augmente ; la nouvelle provision cible est de " + newRate + " %. Enregistrez l'ajustement."
        },
        steps: [
          {
            label: { en: "Required Adjustment", fr: "Ajustement requis" },
            detail: {
              en: "Target = " + fmt(debt, "en") + " × " + newRate + "% = " + fmt(pNew, "en") + ". Increase = " + fmt(pNew, "en") + " − " + fmt(pOld, "en") + " = " + fmt(delta, "en") + ".",
              fr: "Cible = " + fmt(debt, "fr") + " × " + newRate + " % = " + fmt(pNew, "fr") + ". Dotation = " + fmt(pNew, "fr") + " − " + fmt(pOld, "fr") + " = " + fmt(delta, "fr") + "."
            }
          }
        ],
        lines: [
          { account: "bad_debt_prov", debit: delta, credit: 0 },
          { account: "allowance", debit: 0, credit: delta }
        ],
        schedule: null
      };
    }

    if (caseKind === "decrease") {
      var oldR = pick([50, 55, 60, 70]);
      var newR = pick([15, 20, 25, 30]);
      var pO = roundMoney(debt * (oldR / 100), cur.decimals);
      var pN = roundMoney(debt * (newR / 100), cur.decimals);
      var rev = roundMoney(pO - pN, cur.decimals);
      return {
        id: makeId(),
        module: "doubtful",
        subType: "provision",
        caseCode: "M2-DEC",
        mode: mode,
        currency: currencyCode,
        noEntryRequired: false,
        hintNoteKey: "netImputation",
        prompt: {
          en: "Year-end review: Doubtful receivable = " + fmt(debt, "en") + ". Prior allowance = " + fmt(pO, "en") + " (" + oldR + "%). Collection outlook improved; new target allowance is " + newR + "%. Record the adjustment.",
          fr: "Révision de clôture : Créance douteuse = " + fmt(debt, "fr") + ". Provision existante = " + fmt(pO, "fr") + " (" + oldR + " %). La situation s'améliore ; la nouvelle provision cible est de " + newR + " %. Enregistrez l'ajustement."
        },
        steps: [
          {
            label: { en: "Required Reversal", fr: "Reprise nécessaire" },
            detail: {
              en: "Target = " + fmt(debt, "en") + " × " + newR + "% = " + fmt(pN, "en") + ". Reduction = " + fmt(pO, "en") + " − " + fmt(pN, "en") + " = " + fmt(rev, "en") + ".",
              fr: "Cible = " + fmt(debt, "fr") + " × " + newR + " % = " + fmt(pN, "fr") + ". Reprise = " + fmt(pO, "fr") + " − " + fmt(pN, "fr") + " = " + fmt(rev, "fr") + "."
            }
          }
        ],
        lines: [
          { account: "allowance", debit: rev, credit: 0 },
          { account: "allowance_reversal", debit: 0, credit: rev }
        ],
        schedule: null
      };
    }

    // unchanged edge case (Δ = 0)
    var sameRate = pick([25, 30, 40]);
    var pSame = roundMoney(debt * (sameRate / 100), cur.decimals);
    return {
      id: makeId(),
      module: "doubtful",
      subType: "provision",
      caseCode: "M2-EQ",
      mode: mode,
      currency: currencyCode,
      noEntryRequired: true,
      hintNoteKey: "netImputation",
      prompt: {
        en: "Year-end review: Doubtful receivable = " + fmt(debt, "en") + " (account " + getAccountById(arAcct).name.en + "). Existing allowance = " + fmt(pSame, "en") + ". Risk assessment remains " + sameRate + "% of the receivable.",
        fr: "Révision de clôture : Créance douteuse = " + fmt(debt, "fr") + ". Provision existante = " + fmt(pSame, "fr") + ". L'évaluation du risque reste inchangée à " + sameRate + " % de la créance."
      },
      steps: [
        {
          label: { en: "No Adjustment", fr: "Aucun ajustement" },
          detail: {
            en: "Target = " + fmt(pSame, "en") + " = Existing allowance. Difference Δ = 0 → No entry required.",
            fr: "Cible = " + fmt(pSame, "fr") + " = Provision existante. Écart Δ = 0 → Aucune écriture requise."
          }
        }
      ],
      lines: [],
      schedule: null
    };
  }

  function genDoubtfulWriteoff(mode, currencyCode) {
    var cur = getCurrency(currencyCode);
    var fmt = function (v, l) { return formatMoney(v, currencyCode, l); };
    var woKind = pick(["partial", "exact", "excess", "direct"]);
    var arAcct = mode === "fr" ? "ar_doubtful" : "ar";
    var arNameEn = getAccountById(arAcct).name.en;
    var arNameFr = getAccountById(arAcct).name.fr;

    if (woKind === "partial") {
      var debt = scaleAmount(randInt(20, 60) * 100, currencyCode);
      var rate = pick([30, 40, 50, 60]);
      var prov = roundMoney(debt * (rate / 100), cur.decimals);
      var loss = roundMoney(debt - prov, cur.decimals);
      return {
        id: makeId(),
        module: "doubtful",
        subType: "writeoff",
        caseCode: "M2-WO-LT",
        mode: mode,
        currency: currencyCode,
        noEntryRequired: false,
        hintNoteKey: "netImputation",
        prompt: {
          en: "A doubtful receivable of " + fmt(debt, "en") + " is confirmed definitively uncollectible. Prior allowance recorded is " + fmt(prov, "en") + " (" + rate + "%). Write off the balance using net imputation (no double recording of loss and reversal).",
          fr: "Une créance douteuse de " + fmt(debt, "fr") + " devient définitivement irrécouvrable. La provision constituée est de " + fmt(prov, "fr") + " (" + rate + " %). Enregistrez la radiation par imputation nette (sans double enregistrement perte/reprise)."
        },
        steps: [
          {
            label: { en: "1. Use Existing Allowance", fr: "1. Utiliser la provision" },
            detail: {
              en: "U = min(C, P) = " + fmt(prov, "en") + " (Dr Allowance).",
              fr: "U = min(C, P) = " + fmt(prov, "fr") + " (Dr Dépréciations clients)."
            }
          },
          {
            label: { en: "2. Uncovered Shortfall", fr: "2. Part non couverte (Perte)" },
            detail: {
              en: "Loss = C − P = " + fmt(debt, "en") + " − " + fmt(prov, "en") + " = " + fmt(loss, "en") + " (Dr Uncollectible Debt Loss). Credit " + arNameEn + " for " + fmt(debt, "en") + ".",
              fr: "Perte = C − P = " + fmt(debt, "fr") + " − " + fmt(prov, "fr") + " = " + fmt(loss, "fr") + " (Dr Pertes sur créances irrécouvrables). Créditez " + arNameFr + " de " + fmt(debt, "fr") + "."
            }
          }
        ],
        lines: [
          { account: "allowance", debit: prov, credit: 0 },
          { account: "bad_debt_loss", debit: loss, credit: 0 },
          { account: arAcct, debit: 0, credit: debt }
        ],
        schedule: null
      };
    }

    if (woKind === "exact") {
      var debtE = scaleAmount(randInt(15, 50) * 100, currencyCode);
      return {
        id: makeId(),
        module: "doubtful",
        subType: "writeoff",
        caseCode: "M2-WO-EQ",
        mode: mode,
        currency: currencyCode,
        noEntryRequired: false,
        hintNoteKey: "netImputation",
        prompt: {
          en: "A doubtful receivable of " + fmt(debtE, "en") + " is 100% covered by an existing allowance of " + fmt(debtE, "en") + ". It is now confirmed uncollectible. Write it off.",
          fr: "Une créance douteuse de " + fmt(debtE, "fr") + " est couverte à 100 % par une provision de " + fmt(debtE, "fr") + ". Elle devient définitivement irrécouvrable. Passez la radiation."
        },
        steps: [
          {
            label: { en: "Exact Coverage (P = C)", fr: "Couverture exacte (P = C)" },
            detail: {
              en: "Dr Allowance " + fmt(debtE, "en") + " / Cr " + arNameEn + " " + fmt(debtE, "en") + ". Additional loss = 0; reversal = 0.",
              fr: "Dr Dépréciations " + fmt(debtE, "fr") + " / Cr " + arNameFr + " " + fmt(debtE, "fr") + ". Perte supplémentaire = 0 ; reprise = 0."
            }
          }
        ],
        lines: [
          { account: "allowance", debit: debtE, credit: 0 },
          { account: arAcct, debit: 0, credit: debtE }
        ],
        schedule: null
      };
    }

    if (woKind === "excess") {
      var c0 = scaleAmount(randInt(20, 60) * 100, currencyCode);
      var pOldEx = roundMoney(c0 * 0.6, cur.decimals);
      var paid = roundMoney(c0 * 0.5, cur.decimals);
      var cRem = roundMoney(c0 - paid, cur.decimals);
      var excess = roundMoney(pOldEx - cRem, cur.decimals);
      return {
        id: makeId(),
        module: "doubtful",
        subType: "writeoff",
        caseCode: "M2-WO-GT",
        mode: mode,
        currency: currencyCode,
        noEntryRequired: false,
        hintNoteKey: "netImputation",
        prompt: {
          en: "Original doubtful receivable = " + fmt(c0, "en") + " with an existing allowance of " + fmt(pOldEx, "en") + " (60%). Today the client makes a final cash payment of " + fmt(paid, "en") + ", and the remaining " + fmt(cRem, "en") + " is confirmed uncollectible. Record the payment, write off the remaining balance, and release the excess allowance.",
          fr: "Créance douteuse initiale = " + fmt(c0, "fr") + " avec provision existante de " + fmt(pOldEx, "fr") + " (60 %). Le client verse un règlement final de " + fmt(paid, "fr") + " par banque, et le solde de " + fmt(cRem, "fr") + " est définitivement irrécouvrable. Enregistrez l'encaissement, la radiation et la reprise de l'excédent."
        },
        steps: [
          {
            label: { en: "1. Record Final Payment", fr: "1. Enregistrer le paiement reçu" },
            detail: {
              en: "Dr Cash " + fmt(paid, "en") + " / Cr " + arNameEn + " " + fmt(paid, "en"),
              fr: "Dr Trésorerie " + fmt(paid, "fr") + " / Cr " + arNameFr + " " + fmt(paid, "fr")
            }
          },
          {
            label: { en: "2. Write off Remaining Balance", fr: "2. Solder la créance restante" },
            detail: {
              en: "C_rem = " + fmt(cRem, "en") + " < P (" + fmt(pOldEx, "en") + "). Dr Allowance " + fmt(cRem, "en") + " / Cr " + arNameEn + " " + fmt(cRem, "en"),
              fr: "Solde = " + fmt(cRem, "fr") + " < P (" + fmt(pOldEx, "fr") + "). Dr Dépréciations " + fmt(cRem, "fr") + " / Cr " + arNameFr + " " + fmt(cRem, "fr")
            }
          },
          {
            label: { en: "3. Release Excess Allowance", fr: "3. Libérer l'excédent de provision" },
            detail: {
              en: "Excess = " + fmt(pOldEx, "en") + " − " + fmt(cRem, "en") + " = " + fmt(excess, "en") + " (Dr Allowance / Cr Allowance Reversal). Cumulative P&L = −" + fmt(cRem, "en") + ".",
              fr: "Excédent = " + fmt(pOldEx, "fr") + " − " + fmt(cRem, "fr") + " = " + fmt(excess, "fr") + " (Dr Dépréciations / Cr Reprises). Impact résultat cumulé = −" + fmt(cRem, "fr") + "."
            }
          }
        ],
        lines: [
          { account: "cash", debit: paid, credit: 0 },
          { account: arAcct, debit: 0, credit: paid },
          { account: "allowance", debit: cRem, credit: 0 },
          { account: arAcct, debit: 0, credit: cRem },
          { account: "allowance", debit: excess, credit: 0 },
          { account: "allowance_reversal", debit: 0, credit: excess }
        ],
        schedule: null
      };
    }

    // direct write-off (P = 0)
    var debtDir = scaleAmount(randInt(8, 35) * 100, currencyCode);
    return {
      id: makeId(),
      module: "doubtful",
      subType: "writeoff",
      caseCode: "M2-WO-0",
      mode: mode,
      currency: currencyCode,
      noEntryRequired: false,
      hintNoteKey: "netImputation",
      prompt: {
        en: "An ordinary customer receivable of " + fmt(debtDir, "en") + " (no prior allowance, P = 0) suddenly becomes definitively uncollectible. Record the direct write-off.",
        fr: "Une créance client ordinaire de " + fmt(debtDir, "fr") + " (aucune provision antérieure, P = 0) devient brusquement irrécouvrable. Enregistrez la perte directe."
      },
      steps: [
        {
          label: { en: "Direct Write-Off (P = 0)", fr: "Perte directe (P = 0)" },
          detail: {
            en: "Dr Uncollectible Debt Loss " + fmt(debtDir, "en") + " / Cr Accounts Receivable " + fmt(debtDir, "en"),
            fr: "Dr Pertes sur créances irrécouvrables " + fmt(debtDir, "fr") + " / Cr Clients " + fmt(debtDir, "fr")
          }
        }
      ],
      lines: [
        { account: "bad_debt_loss", debit: debtDir, credit: 0 },
        { account: "ar", debit: 0, credit: debtDir }
      ],
      schedule: null
    };
  }

  // ---------------- MODULE 3 GENERATOR ----------------

  function genDepreciation(mode, currencyCode) {
    var cur = getCurrency(currencyCode);
    var fmt = function (v, l) { return formatMoney(v, currencyCode, l); };
    var assets = [
      { en: "delivery van", fr: "camionnette de livraison" },
      { en: "production machine", fr: "machine de production" },
      { en: "computer network system", fr: "système informatique" },
      { en: "commercial refrigeration unit", fr: "équipement frigorifique" }
    ];
    var asset = pick(assets);
    var startYear = pick([2025, 2026]);
    var lifeYears = pick([3, 4, 5]);
    var special = pick(["standard", "standard", "standard", "roundplug", "postlife", "zero_base"]);

    var cost, residual, availMonth, buyMonth, schedule, targetRow, targetYear;

    if (special === "zero_base") {
      cost = scaleAmount(randInt(40, 90) * 100, currencyCode);
      residual = cost;
      buyMonth = randInt(1, 6);
      availMonth = randInt(buyMonth, 10);
      targetYear = startYear;
      return {
        id: makeId(),
        module: "depreciation",
        subType: "depr",
        caseCode: "M3-ZERO",
        mode: mode,
        currency: currencyCode,
        noEntryRequired: true,
        hintNoteKey: "deprRule",
        prompt: {
          en: "A " + asset.en + " is purchased on " + monthName(buyMonth, "en") + " 1, " + startYear + " and placed in service on " + monthName(availMonth, "en") + " 1, " + startYear + ". Cost = " + fmt(cost, "en") + ", Residual value = " + fmt(residual, "en") + ", Useful life = " + lifeYears + " years. Record straight-line depreciation for fiscal year ending Dec 31, " + targetYear + ".",
          fr: "Un(e) " + asset.fr + " est acquis(e) le 1er " + monthName(buyMonth, "fr") + " " + startYear + " et mis(e) en service le 1er " + monthName(availMonth, "fr") + " " + startYear + ". Coût = " + fmt(cost, "fr") + ", Valeur résiduelle = " + fmt(residual, "fr") + ", Durée de vie = " + lifeYears + " ans. Passez la dotation au 31 déc. " + targetYear + "."
        },
        steps: [
          {
            label: { en: "Depreciable Base = 0", fr: "Base amortissable = 0" },
            detail: {
              en: "Base = Cost − Residual = " + fmt(0, "en") + ". NBV cannot drop below residual value → No depreciation entry required.",
              fr: "Base = Coût − Résiduelle = " + fmt(0, "fr") + ". La VNC ne peut pas descendre sous la valeur résiduelle → Aucune écriture."
            }
          }
        ],
        lines: [],
        schedule: []
      };
    }

    if (special === "roundplug") {
      cost = scaleAmount(10000, currencyCode);
      residual = 0;
      lifeYears = 3;
      buyMonth = 1;
      availMonth = pick([1, 5, 10]);
      schedule = buildDepreciationSchedule(cost, residual, lifeYears, availMonth, startYear, cur.decimals);
      targetRow = schedule[schedule.length - 1];
      targetYear = targetRow.year;
    } else if (special === "postlife") {
      cost = scaleAmount(randInt(60, 140) * 100, currencyCode);
      residual = scaleAmount(randInt(5, 15) * 100, currencyCode);
      lifeYears = pick([3, 4]);
      buyMonth = randInt(1, 5);
      availMonth = randInt(buyMonth, 8);
      schedule = buildDepreciationSchedule(cost, residual, lifeYears, availMonth, startYear, cur.decimals);
      targetYear = schedule[schedule.length - 1].year + 1;
      return {
        id: makeId(),
        module: "depreciation",
        subType: "depr",
        caseCode: "M3-POST",
        mode: mode,
        currency: currencyCode,
        noEntryRequired: true,
        hintNoteKey: "deprRule",
        prompt: {
          en: "A " + asset.en + " (Cost = " + fmt(cost, "en") + ", Residual = " + fmt(residual, "en") + ", Life = " + lifeYears + " years) was purchased on " + monthName(buyMonth, "en") + " 1, " + startYear + " and placed in service on " + monthName(availMonth, "en") + " 1, " + startYear + ". Record straight-line depreciation for fiscal year ending Dec 31, " + targetYear + ".",
          fr: "Un(e) " + asset.fr + " (Coût = " + fmt(cost, "fr") + ", Résiduelle = " + fmt(residual, "fr") + ", Durée = " + lifeYears + " ans) a été acheté(e) le 1er " + monthName(buyMonth, "fr") + " " + startYear + " et mis(e) en service le 1er " + monthName(availMonth, "fr") + " " + startYear + ". Passez la dotation au 31 déc. " + targetYear + "."
        },
        steps: [
          {
            label: { en: "Already Fully Depreciated", fr: "Déjà totalement amorti" },
            detail: {
              en: "By the end of " + (targetYear - 1) + ", accumulated depreciation reached the depreciable base (" + fmt(cost - residual, "en") + ") and NBV equals residual value (" + fmt(residual, "en") + "). For " + targetYear + ", depreciation = 0.",
              fr: "À la fin de " + (targetYear - 1) + ", le cumul a atteint la base amortissable (" + fmt(cost - residual, "fr") + ") et la VNC est égale à la valeur résiduelle (" + fmt(residual, "fr") + "). Pour " + targetYear + ", dotation = 0."
            }
          }
        ],
        lines: [],
        schedule: schedule.map(function (r) { return Object.assign({}, r, { isTarget: false }); })
      };
    } else {
      cost = scaleAmount(randInt(80, 240) * 100, currencyCode);
      var resPct = pick([0, 10, 10, 20]);
      residual = roundMoney(cost * (resPct / 100), cur.decimals);
      buyMonth = randInt(1, 5);
      availMonth = Math.min(12, buyMonth + pick([0, 2, 3, 5]));
      schedule = buildDepreciationSchedule(cost, residual, lifeYears, availMonth, startYear, cur.decimals);
      var idx = pick([0, 0, Math.min(1, schedule.length - 1), schedule.length - 1]);
      targetRow = schedule[idx];
      targetYear = targetRow.year;
    }

    var base = roundMoney(cost - residual, cur.decimals);
    var annual = base / lifeYears;
    var markedSchedule = schedule.map(function (r) {
      return Object.assign({}, r, { isTarget: r.year === targetYear });
    });

    var diffDateNoteEn = buyMonth !== availMonth
      ? " (Note: start from the availability date, NOT the purchase date!)"
      : "";
    var diffDateNoteFr = buyMonth !== availMonth
      ? " (Attention : partez de la date de mise en service, PAS de la date d'achat !)"
      : "";

    var isLastPlug = (targetRow.year === schedule[schedule.length - 1].year);

    return {
      id: makeId(),
      module: "depreciation",
      subType: "depr",
      caseCode: targetRow.months < 12 ? "M3-PRORATA" : "M3-FULL",
      mode: mode,
      currency: currencyCode,
      noEntryRequired: false,
      hintNoteKey: "deprRule",
      prompt: {
        en: "A " + asset.en + " was purchased on " + monthName(buyMonth, "en") + " 1, " + startYear + " and became available for use on " + monthName(availMonth, "en") + " 1, " + startYear + ". Cost = " + fmt(cost, "en") + ", Residual value = " + fmt(residual, "en") + ", Useful life = " + lifeYears + " years. Record straight-line depreciation for fiscal year ending Dec 31, " + targetYear + "." + diffDateNoteEn,
        fr: "Un(e) " + asset.fr + " a été acquis(e) le 1er " + monthName(buyMonth, "fr") + " " + startYear + " et mis(e) en service le 1er " + monthName(availMonth, "fr") + " " + startYear + ". Coût = " + fmt(cost, "fr") + ", Valeur résiduelle = " + fmt(residual, "fr") + ", Durée de vie = " + lifeYears + " ans. Passez la dotation d'amortissement au 31 déc. " + targetYear + "." + diffDateNoteFr
      },
      steps: [
        {
          label: { en: "1. Depreciable Base", fr: "1. Base amortissable" },
          detail: {
            en: fmt(cost, "en") + " − " + fmt(residual, "en") + " = " + fmt(base, "en") + " (annual ≈ " + fmt(annual, "en") + " over " + lifeYears + " years).",
            fr: fmt(cost, "fr") + " − " + fmt(residual, "fr") + " = " + fmt(base, "fr") + " (annuité ≈ " + fmt(annual, "fr") + " sur " + lifeYears + " ans)."
          }
        },
        {
          label: { en: "2. Prorata & Rounding Check", fr: "2. Prorata & arrondi final" },
          detail: {
            en: "Year " + targetYear + " uses " + targetRow.months + "/12 months → " + fmt(targetRow.dep, "en") + (isLastPlug ? " (final-period plug keeps Accum = Base & NBV = Residual)." : "."),
            fr: "L'année " + targetYear + " retient " + targetRow.months + "/12 mois → " + fmt(targetRow.dep, "fr") + (isLastPlug ? " (ajustement final pour garantir Cumul = Base et VNC = Résiduelle)." : ".")
          }
        },
        {
          label: { en: "3. Resulting Balance", fr: "3. Cumul & VNC" },
          detail: {
            en: "Accumulated Depr. = " + fmt(targetRow.accum, "en") + " | Book Value (NBV) = " + fmt(targetRow.vnc, "en") + ".",
            fr: "Amortissements cumulés = " + fmt(targetRow.accum, "fr") + " | VNC = " + fmt(targetRow.vnc, "fr") + "."
          }
        }
      ],
      lines: [
        { account: "depr_exp", debit: targetRow.dep, credit: 0 },
        { account: "accum_depr", debit: 0, credit: targetRow.dep }
      ],
      schedule: markedSchedule
    };
  }

  function generateExercise(module, mode, currencyCode, subFilter) {
    if (module === "basic") {
      if (subFilter === "inventory_end") return genInventoryEnd(mode, currencyCode);
      if (subFilter === "ops") return genBasicOps(mode, currencyCode);
      return Math.random() < 0.35 ? genInventoryEnd(mode, currencyCode) : genBasicOps(mode, currencyCode);
    }
    if (module === "doubtful") {
      if (subFilter === "provision") return genDoubtfulProvision(mode, currencyCode);
      if (subFilter === "writeoff") return genDoubtfulWriteoff(mode, currencyCode);
      return Math.random() < 0.5 ? genDoubtfulProvision(mode, currencyCode) : genDoubtfulWriteoff(mode, currencyCode);
    }
    return genDepreciation(mode, currencyCode);
  }

  // ---------------- AGGREGATION & EVALUATION ----------------

  function aggregatePerSide(lines, decimals) {
    var aggD = Math.max(4, typeof decimals === "number" ? decimals : 2);
    var dr = {};
    var cr = {};
    var totalDr = 0;
    var totalCr = 0;

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      if (!line || !line.account) continue;
      var dVal = typeof line.debit === "number" ? line.debit : parseAmount(String(line.debit || ""));
      var cVal = typeof line.credit === "number" ? line.credit : parseAmount(String(line.credit || ""));
      if (isFinite(dVal) && dVal > 0) {
        dr[line.account] = roundMoney((dr[line.account] || 0) + dVal, aggD);
        totalDr = roundMoney(totalDr + dVal, aggD);
      }
      if (isFinite(cVal) && cVal > 0) {
        cr[line.account] = roundMoney((cr[line.account] || 0) + cVal, aggD);
        totalCr = roundMoney(totalCr + cVal, aggD);
      }
    }

    return { dr: dr, cr: cr, totalDr: totalDr, totalCr: totalCr };
  }

  function keysOf(obj) {
    return Object.keys(obj).sort();
  }

  function sameKeys(a, b) {
    var ka = keysOf(a);
    var kb = keysOf(b);
    if (ka.length !== kb.length) return false;
    for (var i = 0; i < ka.length; i++) {
      if (ka[i] !== kb[i]) return false;
    }
    return true;
  }

  function mapsEqual(a, b, tol) {
    if (!sameKeys(a, b)) return false;
    var keys = Object.keys(a);
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (Math.abs(a[k] - b[k]) > tol + 1e-9) return false;
    }
    return true;
  }

  function evaluateEntry(userLines, exercise, decimals, clickedNoEntry) {
    var tol = getTolerance(decimals);
    var expAgg = aggregatePerSide(exercise.lines || [], decimals);
    var userAgg = aggregatePerSide(userLines || [], decimals);

    var userCount = Object.keys(userAgg.dr).length + Object.keys(userAgg.cr).length;
    var expCount = Object.keys(expAgg.dr).length + Object.keys(expAgg.cr).length;

    // Special No-Entry cases (e.g., Δ = 0, post-life asset, residual === cost)
    if (exercise.noEntryRequired) {
      if (clickedNoEntry) {
        return { ok: true, code: "correctNoEntry", totalDr: 0, totalCr: 0 };
      }
      if (userCount === 0) {
        return { ok: false, code: "empty", totalDr: 0, totalCr: 0 };
      }
      return { ok: false, code: "missedNoEntry", totalDr: userAgg.totalDr, totalCr: userAgg.totalCr };
    }

    if (clickedNoEntry) {
      return { ok: false, code: "wrongNoEntry", totalDr: userAgg.totalDr, totalCr: userAgg.totalCr };
    }

    // Priority: empty -> unbalanced -> incomplete -> reversal -> wrongAccount -> wrongAmount -> correct
    if (userCount === 0) {
      return { ok: false, code: "empty", totalDr: 0, totalCr: 0 };
    }

    if (Math.abs(userAgg.totalDr - userAgg.totalCr) > tol + 1e-9) {
      return { ok: false, code: "unbalanced", totalDr: userAgg.totalDr, totalCr: userAgg.totalCr };
    }

    if (mapsEqual(userAgg.dr, expAgg.dr, tol) && mapsEqual(userAgg.cr, expAgg.cr, tol)) {
      return { ok: true, code: "correct", totalDr: userAgg.totalDr, totalCr: userAgg.totalCr };
    }

    if (userCount < expCount) {
      return { ok: false, code: "incomplete", totalDr: userAgg.totalDr, totalCr: userAgg.totalCr };
    }

    if (mapsEqual(userAgg.dr, expAgg.cr, tol) && mapsEqual(userAgg.cr, expAgg.dr, tol)) {
      return { ok: false, code: "reversal", totalDr: userAgg.totalDr, totalCr: userAgg.totalCr };
    }

    if (sameKeys(userAgg.dr, expAgg.dr) && sameKeys(userAgg.cr, expAgg.cr)) {
      return { ok: false, code: "wrongAmount", totalDr: userAgg.totalDr, totalCr: userAgg.totalCr };
    }

    return { ok: false, code: "wrongAccount", totalDr: userAgg.totalDr, totalCr: userAgg.totalCr };
  }

  // ---------------- T-ACCOUNTS & EQUATION ----------------

  function computeTAccounts(lines, decimals) {
    var map = {};
    var order = [];

    for (var i = 0; i < lines.length; i++) {
      var l = lines[i];
      if (!l || !l.account) continue;
      if (!map[l.account]) {
        map[l.account] = { id: l.account, debits: [], credits: [], totalDr: 0, totalCr: 0 };
        order.push(l.account);
      }
      if (l.debit > 0) {
        map[l.account].debits.push(roundMoney(l.debit, decimals));
        map[l.account].totalDr = roundMoney(map[l.account].totalDr + l.debit, decimals);
      }
      if (l.credit > 0) {
        map[l.account].credits.push(roundMoney(l.credit, decimals));
        map[l.account].totalCr = roundMoney(map[l.account].totalCr + l.credit, decimals);
      }
    }

    return order.map(function (id) {
      var item = map[id];
      var diff = roundMoney(item.totalDr - item.totalCr, decimals);
      item.balance = Math.abs(diff);
      item.balanceSide = diff > 0 ? "debit" : (diff < 0 ? "credit" : "zero");
      return item;
    });
  }

  function computeEquationImpact(lines, decimals) {
    var assets = 0;
    var liabilities = 0;
    var directEquity = 0;
    var revenue = 0;
    var expenses = 0;

    for (var i = 0; i < lines.length; i++) {
      var l = lines[i];
      var acct = getAccountById(l.account);
      if (!acct) continue;
      var netDr = (l.debit || 0) - (l.credit || 0);
      var netCr = (l.credit || 0) - (l.debit || 0);

      if (acct.eqGroup === "asset" || acct.eqGroup === "contra_asset") {
        assets += netDr;
      } else if (acct.eqGroup === "liability") {
        liabilities += netCr;
      } else if (acct.eqGroup === "equity") {
        directEquity += netCr;
      } else if (acct.eqGroup === "revenue") {
        revenue += netCr;
      } else if (acct.eqGroup === "expense") {
        expenses += netDr;
      }
    }

    assets = roundMoney(assets, decimals);
    liabilities = roundMoney(liabilities, decimals);
    revenue = roundMoney(revenue, decimals);
    expenses = roundMoney(expenses, decimals);
    var netIncome = roundMoney(revenue - expenses, decimals);
    var equity = roundMoney(directEquity + netIncome, decimals);
    var rhs = roundMoney(liabilities + equity, decimals);

    return {
      assets: assets,
      liabilities: liabilities,
      equity: equity,
      revenue: revenue,
      expenses: expenses,
      netIncome: netIncome,
      balanced: Math.abs(assets - rhs) <= getTolerance(decimals) + 1e-9
    };
  }

  window.DEL_ENGINE = {
    getCurrency: getCurrency,
    getAccountById: getAccountById,
    getTolerance: getTolerance,
    roundMoney: roundMoney,
    parseAmount: parseAmount,
    formatMoney: formatMoney,
    formatPlainNumber: formatPlainNumber,
    buildDepreciationSchedule: buildDepreciationSchedule,
    generateExercise: generateExercise,
    evaluateEntry: evaluateEntry,
    aggregatePerSide: aggregatePerSide,
    computeTAccounts: computeTAccounts,
    computeEquationImpact: computeEquationImpact
  };
})();
