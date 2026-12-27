/**
 * DoubleEntry Lab v1.0.1 - Core Data & Localization Module
 * Author: Jefferson Fleuriné (github.com/jef-02)
 * License: MIT
 *
 * No external dependencies. Attached to window.DEL_DATA for direct
 * GitHub Pages & offline PWA compatibility.
 */

window.DEL_DATA = {
  version: "1.0.1",

  currencies: [
    { code: "USD", symbol: "$", label: "USD ($) - US Dollar", decimals: 2, scale: 1 },
    { code: "EUR", symbol: "€", label: "EUR (€) - Euro", decimals: 2, scale: 1 },
    { code: "GBP", symbol: "£", label: "GBP (£) - British Pound", decimals: 2, scale: 1 },
    { code: "CAD", symbol: "CA$", label: "CAD ($) - Canadian Dollar", decimals: 2, scale: 1 },
    { code: "HTG", symbol: "G", label: "HTG (G) - Haitian Gourde", decimals: 2, scale: 100 },
    { code: "XOF", symbol: "CFA", label: "XOF (CFA) - West African CFA", decimals: 0, scale: 500 },
    { code: "BRL", symbol: "R$", label: "BRL (R$) - Brazilian Real", decimals: 2, scale: 5 },
    { code: "MXN", symbol: "MX$", label: "MXN ($) - Mexican Peso", decimals: 2, scale: 15 },
    { code: "CHF", symbol: "CHF", label: "CHF - Swiss Franc", decimals: 2, scale: 1 },
    { code: "JPY", symbol: "¥", label: "JPY (¥) - Japanese Yen", decimals: 0, scale: 100 }
  ],

  months: {
    en: [
      "", "January", "February", "March", "April", "May", "June",
      "July", "August", "September", "October", "November", "December"
    ],
    fr: [
      "", "janvier", "février", "mars", "avril", "mai", "juin",
      "juillet", "août", "septembre", "octobre", "novembre", "décembre"
    ]
  },

  /**
   * Universal Chart of Accounts (no hard-coded national sub-account numbers in v1.0
   * to avoid conflicts across PCG, SYSCOHADA, Haitian PCN, IFRS, and US GAAP).
   */
  accounts: [
    {
      id: "cash",
      normal: "debit",
      statement: "BS",
      eqGroup: "asset",
      ifrsCategory: "Asset",
      frClass: "Classe 5",
      name: { en: "Cash & Bank", fr: "Trésorerie (Caisse / Banque)" },
      desc: {
        en: "Cash on hand and checking/bank balances.",
        fr: "Espèces en caisse et disponibilités en banque."
      }
    },
    {
      id: "ar",
      normal: "debit",
      statement: "BS",
      eqGroup: "asset",
      ifrsCategory: "Asset",
      frClass: "Classe 4",
      name: { en: "Accounts Receivable", fr: "Clients" },
      desc: {
        en: "Amounts owed by customers from credit sales.",
        fr: "Créances détenues sur les clients ordinaires."
      }
    },
    {
      id: "ar_doubtful",
      normal: "debit",
      statement: "BS",
      eqGroup: "asset",
      ifrsCategory: "Asset",
      frClass: "Classe 4",
      name: { en: "Doubtful Accounts Receivable", fr: "Clients douteux ou litigieux" },
      desc: {
        en: "Reclassified customer receivables with collection risk.",
        fr: "Créances clients reclassées présentant un risque de non-recouvrement."
      }
    },
    {
      id: "allowance",
      normal: "credit",
      statement: "BS",
      eqGroup: "contra_asset",
      ifrsCategory: "Contra-Asset",
      frClass: "Classe 4 (Actif soustractif)",
      name: { en: "Allowance for Doubtful Accounts", fr: "Dépréciations / Provisions clients" },
      desc: {
        en: "Contra-asset estimating uncollectible receivables.",
        fr: "Compte correcteur réduisant la valeur nette des créances clients."
      }
    },
    {
      id: "inventory",
      normal: "debit",
      statement: "BS",
      eqGroup: "asset",
      ifrsCategory: "Asset",
      frClass: "Classe 3",
      name: { en: "Merchandise Inventory", fr: "Stocks de marchandises" },
      desc: {
        en: "Goods held for resale, adjusted only at period-end (periodic method).",
        fr: "Biens destinés à la revente, ajustés en fin de période (inventaire intermittent)."
      }
    },
    {
      id: "equipment",
      normal: "debit",
      statement: "BS",
      eqGroup: "asset",
      ifrsCategory: "Asset",
      frClass: "Classe 2",
      name: { en: "Equipment & Machinery", fr: "Immobilisations corporelles (Matériel)" },
      desc: {
        en: "Long-term tangible assets used in operations.",
        fr: "Biens durables utilisés pour l'activité de l'entreprise."
      }
    },
    {
      id: "accum_depr",
      normal: "credit",
      statement: "BS",
      eqGroup: "contra_asset",
      ifrsCategory: "Contra-Asset",
      frClass: "Classe 2 (Actif soustractif)",
      name: { en: "Accumulated Depreciation", fr: "Amortissements cumulés" },
      desc: {
        en: "Cumulative depreciation charged on long-term assets.",
        fr: "Cumul des amortissements constatés sur les immobilisations."
      }
    },
    {
      id: "ap",
      normal: "credit",
      statement: "BS",
      eqGroup: "liability",
      ifrsCategory: "Liability",
      frClass: "Classe 4",
      name: { en: "Accounts Payable", fr: "Fournisseurs" },
      desc: {
        en: "Amounts owed to suppliers for credit purchases.",
        fr: "Dettes envers les fournisseurs pour achats à crédit."
      }
    },
    {
      id: "capital",
      normal: "credit",
      statement: "BS",
      eqGroup: "equity",
      ifrsCategory: "Equity",
      frClass: "Classe 1",
      name: { en: "Owner's / Share Capital", fr: "Capital social / Apport" },
      desc: {
        en: "Initial or additional capital invested by owners.",
        fr: "Apports effectués par le propriétaire ou les associés."
      }
    },
    {
      id: "purchases",
      normal: "debit",
      statement: "IS",
      eqGroup: "expense",
      ifrsCategory: "Expense",
      frClass: "Classe 6",
      name: { en: "Purchases (Periodic)", fr: "Achats de marchandises" },
      desc: {
        en: "Goods purchased for resale (periodic inventory method).",
        fr: "Coût des marchandises achetées (inventaire intermittent)."
      }
    },
    {
      id: "inventory_change",
      normal: "debit",
      statement: "IS",
      eqGroup: "expense",
      ifrsCategory: "Expense / Contra-Exp.",
      frClass: "Classe 6",
      name: { en: "Inventory Change (Periodic)", fr: "Variation des stocks de marchandises" },
      desc: {
        en: "Period-end adjustment reflecting opening minus ending inventory.",
        fr: "Ajustement de fin de période (Stock initial − Stock final)."
      }
    },
    {
      id: "cogs",
      normal: "debit",
      statement: "IS",
      eqGroup: "expense",
      ifrsCategory: "Expense",
      frClass: "Classe 6",
      name: { en: "Cost of Goods Sold (Period-End)", fr: "Coût des marchandises vendues (Clôture)" },
      desc: {
        en: "Computed at period-end under the periodic method (SI + Purchases − SF).",
        fr: "Calculé en fin de période en inventaire intermittent (SI + Achats − SF)."
      }
    },
    {
      id: "rent_exp",
      normal: "debit",
      statement: "IS",
      eqGroup: "expense",
      ifrsCategory: "Expense",
      frClass: "Classe 6",
      name: { en: "Rent Expense", fr: "Charges locatives (Loyer)" },
      desc: {
        en: "Operating lease or rent costs for business premises.",
        fr: "Loyers des locaux utilisés pour l'exploitation."
      }
    },
    {
      id: "salary_exp",
      normal: "debit",
      statement: "IS",
      eqGroup: "expense",
      ifrsCategory: "Expense",
      frClass: "Classe 6",
      name: { en: "Salaries & Wages Expense", fr: "Charges de personnel (Salaires)" },
      desc: {
        en: "Employee compensation earned during the period.",
        fr: "Rémunérations dues ou versées au personnel."
      }
    },
    {
      id: "bad_debt_prov",
      normal: "debit",
      statement: "IS",
      eqGroup: "expense",
      ifrsCategory: "Expense",
      frClass: "Classe 6",
      name: { en: "Bad Debt / Impairment Expense", fr: "Dotations aux dépréciations / provisions" },
      desc: {
        en: "Expense recorded to establish or increase the allowance.",
        fr: "Charge constatant la création ou l'augmentation d'une provision client."
      }
    },
    {
      id: "bad_debt_loss",
      normal: "debit",
      statement: "IS",
      eqGroup: "expense",
      ifrsCategory: "Expense",
      frClass: "Classe 6",
      name: { en: "Uncollectible Debt Loss", fr: "Pertes sur créances irrécouvrables" },
      desc: {
        en: "Definitive loss for the uncovered portion of an uncollectible debt (net imputation in v1.0).",
        fr: "Perte définitive pour la part non couverte par la provision (imputation nette en v1.0)."
      }
    },
    {
      id: "depr_exp",
      normal: "debit",
      statement: "IS",
      eqGroup: "expense",
      ifrsCategory: "Expense",
      frClass: "Classe 6",
      name: { en: "Depreciation Expense", fr: "Dotations aux amortissements" },
      desc: {
        en: "Systematic allocation of an asset's depreciable cost.",
        fr: "Constatation de la perte de valeur annuelle d'une immobilisation."
      }
    },
    {
      id: "sales",
      normal: "credit",
      statement: "IS",
      eqGroup: "revenue",
      ifrsCategory: "Revenue",
      frClass: "Classe 7",
      name: { en: "Sales Revenue", fr: "Ventes de marchandises" },
      desc: {
        en: "Revenue earned from selling merchandise to customers.",
        fr: "Produits réalisés par la vente de marchandises."
      }
    },
    {
      id: "allowance_reversal",
      normal: "credit",
      statement: "IS",
      eqGroup: "revenue",
      ifrsCategory: "Revenue",
      frClass: "Classe 7",
      name: { en: "Allowance Reversal / Recovery", fr: "Reprises sur dépréciations / provisions" },
      desc: {
        en: "Reduction of allowance or excess portion remaining after a write-off.",
        fr: "Diminution de provision ou excédent libéré après radiation d'une créance."
      }
    }
  ],

  /**
   * Localized UI dictionary (FR / EN)
   */
  i18n: {
    en: {
      appTitle: "DoubleEntry Lab",
      appSubtitle: "Bilingual double-entry accounting simulator with randomized cases and smart diagnostics.",
      modeLabel: "Framework",
      modeIfrs: "IFRS / Universal",
      modeFr: "Francophone (Classes 1–7)",
      currencyLabel: "Currency",
      moduleLabel: "Module",
      modules: {
        basic: "1. Basic & Periodic",
        doubtful: "2. Doubtful Accounts",
        depreciation: "3. Depreciation",
        errors: "Error Log"
      },
      subFilters: {
        all: "All",
        ops: "Normal Ops",
        inventory_end: "Period-End Inv.",
        provision: "Allowance",
        writeoff: "Write-Off"
      },
      scoreLabel: "Solved",
      streakLabel: "Streak",
      newExercise: "New Exercise",
      checkEntry: "Check Entry",
      noEntryBtn: "No Entry Needed",
      showSolution: "Show Solution",
      addLine: "+ Add Line",
      removeLine: "Remove",
      colAccount: "Account",
      colDebit: "Debit",
      colCredit: "Credit",
      totalLabel: "Totals",
      balanced: "Balanced",
      unbalanced: "Unbalanced",
      selectAccount: "-- Select account --",
      scenarioTitle: "Transaction Scenario",
      hintTitle: "Diagnostic Feedback",
      solutionTitle: "Reference Journal Entry",
      explanationTitle: "Step-by-Step Breakdown",
      tAccountsTitle: "Impact on T-Accounts",
      eqTitle: "Accounting Equation Impact",
      eqAssets: "Assets",
      eqLiab: "Liabilities",
      eqEquity: "Equity (incl. Net Income)",
      eqNetInc: "Net Income",
      eqCheckOk: "Equation holds: ΔAssets = ΔLiabilities + ΔEquity",
      scheduleTitle: "Straight-Line Depreciation Schedule",
      schYear: "Year",
      schMonths: "Months",
      schDep: "Depreciation",
      schAccum: "Accum. Depr.",
      schVnc: "Book Value (NBV)",
      errorLogTitle: "Saved Error Log (Local)",
      errorLogEmpty: "No mistakes recorded yet. Practice any module to build your offline review log!",
      retryExercise: "Retry",
      deleteError: "Delete",
      clearLog: "Clear Log",
      correctMsg: "Correct! Your entry is balanced and matches the required accounting treatment.",
      correctNoEntryMsg: "Correct! No journal entry is required for this situation.",
      wrongNoEntryMsg: "A journal entry IS required for this transaction. Check the scenario carefully.",
      needNoEntryMsg: "No journal entry is needed here! Use the 'No Entry Needed' button for zero-impact cases.",
      noEntryLabel: "No journal entry required.",
      diagnostics: {
        empty: "Please select accounts and enter positive amounts before checking (or tap 'No Entry Needed').",
        unbalanced: "Unbalanced entry: Total Debits do not equal Total Credits.",
        incomplete: "Incomplete entry: One or more required lines are missing.",
        reversal: "Reversal error: Right accounts and amounts, but Debits and Credits are swapped.",
        wrongAccount: "Wrong account error: Review the economic nature (Balance Sheet vs. Income Statement / Class) and ensure no extra incorrect lines are included.",
        wrongAmount: "Calculation error: Accounts and sides are correct, but one or more amounts are off. Double-check percentages, subtractions, or prorata temporis (m/12)."
      },
      notes: {
        periodic: "v1.0 uses Periodic Inventory: normal purchases go to Purchases; Inventory is adjusted only at period-end. No VAT/tax included.",
        netImputation: "v1.0 uses Net Imputation on write-offs: Allowance is used up to min(C, P); only shortfall (C − P) goes to Loss, and only excess (P − C) goes to Reversal. Same net P&L impact as gross PCG methods, without inflating revenues/expenses.",
        deprRule: "Depreciation starts on the availability date (1st of month), using monthly prorata (m/12). Total depreciation never exceeds the depreciable base, and NBV never drops below residual value."
      },
      errorTypes: {
        unbalanced: "Unbalanced",
        incomplete: "Incomplete",
        reversal: "Reversal",
        wrongAccount: "Wrong Account",
        wrongAmount: "Calculation Error",
        missedNoEntry: "Missed No-Entry"
      },
      offlineBadge: "Offline-Ready · Local Storage",
      installBtn: "Install App",
      footer: "Built by Jefferson Fleuriné · Open Source (MIT) · No tracking, no paywall",
      disclaimerNote: "Tax/VAT/TCA excluded in v1.0 because statutory rates vary by country. No national sub-account numbers are hard-coded.",
      themeLight: "Light",
      themeDark: "Dark",
      statusSolved: "Attempt saved to Error Log for later review.",
      viewToggleHint: "Show Account Class/Category"
    },
    fr: {
      appTitle: "DoubleEntry Lab",
      appSubtitle: "Simulateur bilingue de comptabilité en partie double avec cas aléatoires et diagnostic d'erreurs.",
      modeLabel: "Référentiel",
      modeIfrs: "IFRS / Universel",
      modeFr: "Francophone (Classes 1–7)",
      currencyLabel: "Devise",
      moduleLabel: "Module",
      modules: {
        basic: "1. Journal & Stocks",
        doubtful: "2. Créances douteuses",
        depreciation: "3. Amortissements",
        errors: "Journal d'erreurs"
      },
      subFilters: {
        all: "Tout",
        ops: "Opérations",
        inventory_end: "Inventaire fin",
        provision: "Provisions",
        writeoff: "Radiation"
      },
      scoreLabel: "Réussis",
      streakLabel: "Série",
      newExercise: "Nouvel exercice",
      checkEntry: "Vérifier l'écriture",
      noEntryBtn: "Aucune écriture",
      showSolution: "Voir la solution",
      addLine: "+ Ajouter une ligne",
      removeLine: "Retirer",
      colAccount: "Compte",
      colDebit: "Débit",
      colCredit: "Crédit",
      totalLabel: "Totaux",
      balanced: "Équilibrée",
      unbalanced: "Déséquilibrée",
      selectAccount: "-- Choisir un compte --",
      scenarioTitle: "Énoncé de l'opération",
      hintTitle: "Diagnostic pédagogique",
      solutionTitle: "Écriture de référence",
      explanationTitle: "Détail des calculs",
      tAccountsTitle: "Impact sur les comptes en T",
      eqTitle: "Impact sur l'équation comptable",
      eqAssets: "Actif",
      eqLiab: "Passif",
      eqEquity: "Capitaux propres (incl. Résultat)",
      eqNetInc: "Résultat net",
      eqCheckOk: "Équation vérifiée : ΔActif = ΔPassif + ΔCapitaux propres",
      scheduleTitle: "Tableau d'amortissement linéaire",
      schYear: "Année",
      schMonths: "Mois",
      schDep: "Dotation",
      schAccum: "Cumul amort.",
      schVnc: "VNC",
      errorLogTitle: "Journal d'erreurs (Local)",
      errorLogEmpty: "Aucune erreur enregistrée. Pratiquez un module pour alimenter votre révision hors ligne !",
      retryExercise: "Refaire",
      deleteError: "Suppr.",
      clearLog: "Vider le journal",
      correctMsg: "Bravo ! Votre écriture est équilibrée et conforme au traitement comptable attendu.",
      correctNoEntryMsg: "Bravo ! Aucune écriture comptable n'est requise dans cette situation.",
      wrongNoEntryMsg: "Une écriture comptable EST requise pour cette opération. Relisez bien l'énoncé.",
      needNoEntryMsg: "Aucune écriture n'est nécessaire ici ! Utilisez le bouton « Aucune écriture » dans ce cas.",
      noEntryLabel: "Aucune écriture requise.",
      diagnostics: {
        empty: "Veuillez choisir des comptes et saisir des montants positifs avant de vérifier (ou cliquez sur « Aucune écriture »).",
        unbalanced: "Déséquilibre : le total des Débits est différent du total des Crédits.",
        incomplete: "Écriture incomplète : il manque une ou plusieurs lignes obligatoires.",
        reversal: "Erreur d'inversion : les comptes et montants sont justes, mais Débit et Crédit sont inversés.",
        wrongAccount: "Erreur de compte : vérifiez la nature (Bilan vs Résultat / Classe) et assurez-vous qu'aucune ligne superflue n'est ajoutée.",
        wrongAmount: "Erreur de calcul : les comptes et le sens sont corrects, mais un ou plusieurs montants sont inexacts. Vérifiez les pourcentages, soustractions ou le prorata (m/12)."
      },
      notes: {
        periodic: "La v1.0 applique l'Inventaire intermittent : les achats vont en Achats de marchandises et les stocks ne sont ajustés qu'en fin de période. Sans TVA/TCA.",
        netImputation: "La v1.0 applique l'Imputation nette lors des radiations : la provision est utilisée jusqu'à min(C, P) ; seul le manque (C − P) va en Perte et seul l'excédent (P − C) va en Reprise. Même résultat net qu'en méthode brute, sans gonfler charges et produits.",
        deprRule: "L'amortissement débute à la date de mise en service (1er du mois), au prorata temporis (m/12). Le cumul ne dépasse jamais la base amortissable et la VNC ne descend jamais sous la valeur résiduelle."
      },
      errorTypes: {
        unbalanced: "Déséquilibre",
        incomplete: "Incomplète",
        reversal: "Inversion",
        wrongAccount: "Mauvais compte",
        wrongAmount: "Erreur de calcul",
        missedNoEntry: "Écriture inutile"
      },
      offlineBadge: "Hors ligne · Stockage local",
      installBtn: "Installer",
      footer: "Conçu par Jefferson Fleuriné · Open Source (MIT) · Sans publicité ni abonnement",
      disclaimerNote: "La TVA / TCA est exclue de la v1.0 car les taux fiscaux varient selon les pays. Aucun numéro de sous-compte national n'est figé.",
      themeLight: "Clair",
      themeDark: "Sombre",
      statusSolved: "Erreur ajoutée au Journal d'erreurs pour révision ultérieure.",
      viewToggleHint: "Afficher Classe / Catégorie"
    }
  }
};
