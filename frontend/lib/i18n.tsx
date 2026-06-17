"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

export type Lang = "en" | "it";

type Dict = Record<string, string>;

// ---------------------------------------------------------------------------
// Diccionarios. Clave -> texto. Soportan interpolacion con {var}.
// ---------------------------------------------------------------------------
const en: Dict = {
  // Nav / layout
  "nav.tagline": "Document intelligence",
  "nav.dashboard": "Dashboard",
  "nav.catalog": "Catalog",
  "nav.api": "API",
  "nav.language": "Language",

  // Dashboard
  "dash.title": "Dashboard",
  "dash.subtitle": "Upload an invoice and follow the processing live.",
  "dash.backendError":
    "Could not connect to the backend ({msg}). Is it running on :8000?",
  "dash.documents": "Documents",
  "dash.uploadInvoice": "Upload invoice",

  // Metric cards
  "metric.documents": "Documents",
  "metric.totalValue": "Total value",
  "metric.anomalies": "Anomalies",
  "metric.processing": "Processing",
  "metric.documentsSub": "{n} processed",
  "metric.anomaliesSub": "flagged lines",
  "metric.processingSub": "in the pipeline",

  // Status
  "status.processing": "Processing",
  "status.done": "Done",
  "status.error": "Error",

  // Documents table
  "doc.empty": "You haven't uploaded any documents yet.",
  "doc.colDocument": "Document",
  "doc.colVendor": "Vendor",
  "doc.colTotal": "Total",
  "doc.colAnomalies": "Anomalies",
  "doc.colStatus": "Status",

  // Charts
  "chart.spendByVendor": "Spend by vendor",
  "chart.anomaliesByDoc": "Anomalies by document",
  "chart.noData": "No data yet",

  // Upload zone
  "upload.received": "Received",
  "upload.extracting": "Extracting text",
  "upload.analyzing": "Analyzing with AI",
  "upload.validating": "Validating",
  "upload.reconciling": "Reconciling",
  "upload.done": "Done",
  "upload.onlyPdf": "Only PDF files are accepted.",
  "upload.uploading": "Uploading…",
  "upload.another": "Upload another",
  "upload.errorTitle": "Could not process",
  "upload.connectionLost": "Live connection lost.",
  "upload.failed": "Upload error.",
  "upload.retry": "Retry",
  "upload.dropTitle": "Drag a PDF invoice",
  "upload.dropSub": "or click to choose a file",
  "upload.document": "Document",

  // Document detail
  "detail.back": "← Dashboard",
  "detail.vendor": "Vendor",
  "detail.date": "Date",
  "detail.total": "Total",
  "detail.anomalies": "Anomalies",
  "detail.lineItems": "Line items",
  "detail.rawText": "Raw extracted text",
  "detail.auditLog": "Audit log",
  "detail.loadError": "Could not load.",

  // Line items
  "line.empty": "No line items extracted.",
  "line.colDescription": "Description",
  "line.colQty": "Qty",
  "line.colUnit": "Unit price",
  "line.colTotal": "Total",
  "line.colMatch": "Match",

  // Audit
  "audit.empty": "No audit records.",

  // Catalog
  "cat.title": "Reference catalog",
  "cat.subtitle":
    "The prices invoices are reconciled against. Manage products, set ranges and use AI to import or detect duplicates.",
  "cat.error": "Could not load the catalog ({msg}). Is the backend on :8000?",
  "cat.summaryActive": "Active products",
  "cat.summaryAvg": "Average price",
  "cat.summaryArchived": "Archived",
  "cat.btnAdd": "+ Add product",
  "cat.btnImport": "✨ Import with AI",
  "cat.btnDedupe": "🔀 Detect duplicates",
  "cat.analyzing": "Analyzing…",
  "cat.showArchived": "Show archived",
  "cat.search": "Search…",
  "cat.dupTitle": "Possible duplicates found ({n})",
  "cat.close": "✕ close",
  "cat.products": "Products",
  "cat.resultsOne": "{n} result",
  "cat.resultsMany": "{n} results",
  "cat.colProduct": "Product",
  "cat.colStandardPrice": "Standard price",
  "cat.colRange": "Acceptable range",
  "cat.colActions": "Actions",
  "cat.archivedBadge": "archived",
  "cat.edit": "Edit",
  "cat.archive": "Archive",
  "cat.restore": "Restore",
  "cat.delete": "Delete",
  "cat.emptyProducts": "No products to show.",
  "cat.showing": "Showing",
  "cat.of": "of",
  "cat.prev": "← Previous",
  "cat.next": "Next →",

  // Catalog form / modals
  "cat.modalAdd": "Add product",
  "cat.modalEdit": "Edit product",
  "cat.formProduct": "Product",
  "cat.formProductPh": "e.g. Dell Latitude 5440 Laptop",
  "cat.formStdPrice": "Standard price (USD)",
  "cat.formMin": "Minimum (optional)",
  "cat.formMax": "Maximum (optional)",
  "cat.formRangeHint":
    "If you leave the range empty, the standard price ± 20% tolerance is used.",
  "cat.errName": "Name is required.",
  "cat.errPrice": "Invalid standard price.",
  "cat.errMinMax": "The minimum can't be greater than the maximum.",
  "cat.cancel": "Cancel",
  "cat.save": "Save",
  "cat.saving": "Saving…",

  // Catalog toasts / errors
  "cat.toastUpdated": "Product updated.",
  "cat.toastAdded": "Product added.",
  "cat.toastDeleted": "Product deleted.",
  "cat.toastArchived": "Product archived.",
  "cat.toastRestored": "Product restored.",
  "cat.toastNoDupes": "No duplicates found.",
  "cat.toastBulkAdded": "{n} product(s) added.",
  "cat.toastNoProducts": "The AI found no products in the text.",
  "cat.errSave": "Error saving",
  "cat.errDelete": "Error deleting",
  "cat.errAI": "AI error",
  "cat.errGeneric": "Error",

  // Catalog AI import
  "cat.importTitle": "Import with AI",
  "cat.importHelp":
    "Paste a list of products as free text (messy, prices in any format). The AI structures it for you.",
  "cat.importPlaceholder":
    "e.g.\nsamsung 27 inch monitor 320 usd\nmechanical keyboard 89\nusb-c cable between 10 and 15 dollars",
  "cat.importAnalyze": "✨ Analyze with AI",
  "cat.importDetected": "The AI detected {n} product(s). Review and confirm.",
  "cat.importBack": "← Back",
  "cat.importAddN": "Add {n} to catalog",
  "cat.importAdding": "Adding…",
  "cat.importColProduct": "Product",
  "cat.importColPrice": "Price",
  "cat.importColRange": "Range",

  // Catalog delete confirm
  "cat.deleteTitle": "Delete product?",
  "cat.deleteBody":
    "You're about to permanently delete {name}. This action can't be undone.",
  "cat.deleteHint":
    "💡 If you only want to stop using it, Archive it instead of deleting.",
  "cat.deleteConfirm": "Yes, delete",

  // Misc
  "common.close": "Close",
  "common.exportCsv": "Export CSV",
};

const it: Dict = {
  // Nav / layout
  "nav.tagline": "Intelligenza documentale",
  "nav.dashboard": "Dashboard",
  "nav.catalog": "Catalogo",
  "nav.api": "API",
  "nav.language": "Lingua",

  // Dashboard
  "dash.title": "Dashboard",
  "dash.subtitle": "Carica una fattura e segui l'elaborazione in tempo reale.",
  "dash.backendError":
    "Impossibile connettersi al backend ({msg}). È in esecuzione su :8000?",
  "dash.documents": "Documenti",
  "dash.uploadInvoice": "Carica fattura",

  // Metric cards
  "metric.documents": "Documenti",
  "metric.totalValue": "Valore totale",
  "metric.anomalies": "Anomalie",
  "metric.processing": "In corso",
  "metric.documentsSub": "{n} elaborati",
  "metric.anomaliesSub": "righe segnalate",
  "metric.processingSub": "nella pipeline",

  // Status
  "status.processing": "In corso",
  "status.done": "Completato",
  "status.error": "Errore",

  // Documents table
  "doc.empty": "Non hai ancora caricato documenti.",
  "doc.colDocument": "Documento",
  "doc.colVendor": "Fornitore",
  "doc.colTotal": "Totale",
  "doc.colAnomalies": "Anomalie",
  "doc.colStatus": "Stato",

  // Charts
  "chart.spendByVendor": "Spesa per fornitore",
  "chart.anomaliesByDoc": "Anomalie per documento",
  "chart.noData": "Ancora nessun dato",

  // Upload zone
  "upload.received": "Ricevuto",
  "upload.extracting": "Estrazione testo",
  "upload.analyzing": "Analisi con IA",
  "upload.validating": "Validazione",
  "upload.reconciling": "Riconciliazione",
  "upload.done": "Completato",
  "upload.onlyPdf": "Sono accettati solo file PDF.",
  "upload.uploading": "Caricamento…",
  "upload.another": "Carica un'altra",
  "upload.errorTitle": "Impossibile elaborare",
  "upload.connectionLost": "Connessione in tempo reale persa.",
  "upload.failed": "Errore di caricamento.",
  "upload.retry": "Riprova",
  "upload.dropTitle": "Trascina una fattura PDF",
  "upload.dropSub": "o clicca per scegliere un file",
  "upload.document": "Documento",

  // Document detail
  "detail.back": "← Dashboard",
  "detail.vendor": "Fornitore",
  "detail.date": "Data",
  "detail.total": "Totale",
  "detail.anomalies": "Anomalie",
  "detail.lineItems": "Voci",
  "detail.rawText": "Testo grezzo estratto",
  "detail.auditLog": "Registro di controllo",
  "detail.loadError": "Impossibile caricare.",

  // Line items
  "line.empty": "Nessuna voce estratta.",
  "line.colDescription": "Descrizione",
  "line.colQty": "Q.tà",
  "line.colUnit": "Prezzo unit.",
  "line.colTotal": "Totale",
  "line.colMatch": "Corrisp.",

  // Audit
  "audit.empty": "Nessun record di controllo.",

  // Catalog
  "cat.title": "Catalogo di riferimento",
  "cat.subtitle":
    "I prezzi con cui vengono riconciliate le fatture. Gestisci i prodotti, definisci intervalli e usa l'IA per importare o rilevare duplicati.",
  "cat.error":
    "Impossibile caricare il catalogo ({msg}). Il backend è su :8000?",
  "cat.summaryActive": "Prodotti attivi",
  "cat.summaryAvg": "Prezzo medio",
  "cat.summaryArchived": "Archiviati",
  "cat.btnAdd": "+ Aggiungi prodotto",
  "cat.btnImport": "✨ Importa con IA",
  "cat.btnDedupe": "🔀 Rileva duplicati",
  "cat.analyzing": "Analisi…",
  "cat.showArchived": "Mostra archiviati",
  "cat.search": "Cerca…",
  "cat.dupTitle": "Possibili duplicati trovati ({n})",
  "cat.close": "✕ chiudi",
  "cat.products": "Prodotti",
  "cat.resultsOne": "{n} risultato",
  "cat.resultsMany": "{n} risultati",
  "cat.colProduct": "Prodotto",
  "cat.colStandardPrice": "Prezzo standard",
  "cat.colRange": "Intervallo accettabile",
  "cat.colActions": "Azioni",
  "cat.archivedBadge": "archiviato",
  "cat.edit": "Modifica",
  "cat.archive": "Archivia",
  "cat.restore": "Ripristina",
  "cat.delete": "Elimina",
  "cat.emptyProducts": "Nessun prodotto da mostrare.",
  "cat.showing": "Visualizzati",
  "cat.of": "di",
  "cat.prev": "← Precedente",
  "cat.next": "Successivo →",

  // Catalog form / modals
  "cat.modalAdd": "Aggiungi prodotto",
  "cat.modalEdit": "Modifica prodotto",
  "cat.formProduct": "Prodotto",
  "cat.formProductPh": "es. Laptop Dell Latitude 5440",
  "cat.formStdPrice": "Prezzo standard (USD)",
  "cat.formMin": "Minimo (opzionale)",
  "cat.formMax": "Massimo (opzionale)",
  "cat.formRangeHint":
    "Se lasci l'intervallo vuoto, si usa il prezzo standard ± 20% di tolleranza.",
  "cat.errName": "Il nome è obbligatorio.",
  "cat.errPrice": "Prezzo standard non valido.",
  "cat.errMinMax": "Il minimo non può essere maggiore del massimo.",
  "cat.cancel": "Annulla",
  "cat.save": "Salva",
  "cat.saving": "Salvataggio…",

  // Catalog toasts / errors
  "cat.toastUpdated": "Prodotto aggiornato.",
  "cat.toastAdded": "Prodotto aggiunto.",
  "cat.toastDeleted": "Prodotto eliminato.",
  "cat.toastArchived": "Prodotto archiviato.",
  "cat.toastRestored": "Prodotto ripristinato.",
  "cat.toastNoDupes": "Nessun duplicato trovato.",
  "cat.toastBulkAdded": "{n} prodotto/i aggiunto/i.",
  "cat.toastNoProducts": "L'IA non ha trovato prodotti nel testo.",
  "cat.errSave": "Errore nel salvataggio",
  "cat.errDelete": "Errore nell'eliminazione",
  "cat.errAI": "Errore IA",
  "cat.errGeneric": "Errore",

  // Catalog AI import
  "cat.importTitle": "Importa con IA",
  "cat.importHelp":
    "Incolla un elenco di prodotti come testo libero (disordinato, prezzi in qualsiasi formato). L'IA lo struttura per te.",
  "cat.importPlaceholder":
    "es.\nmonitor samsung 27 pollici 320 usd\ntastiera meccanica 89\ncavo usb-c tra 10 e 15 dollari",
  "cat.importAnalyze": "✨ Analizza con IA",
  "cat.importDetected": "L'IA ha rilevato {n} prodotto/i. Controlla e conferma.",
  "cat.importBack": "← Indietro",
  "cat.importAddN": "Aggiungi {n} al catalogo",
  "cat.importAdding": "Aggiunta…",
  "cat.importColProduct": "Prodotto",
  "cat.importColPrice": "Prezzo",
  "cat.importColRange": "Intervallo",

  // Catalog delete confirm
  "cat.deleteTitle": "Eliminare il prodotto?",
  "cat.deleteBody":
    "Stai per eliminare definitivamente {name}. Questa azione non può essere annullata.",
  "cat.deleteHint":
    "💡 Se vuoi solo smettere di usarlo, Archivialo invece di eliminarlo.",
  "cat.deleteConfirm": "Sì, elimina",

  // Misc
  "common.close": "Chiudi",
  "common.exportCsv": "Esporta CSV",
};

const messages: Record<Lang, Dict> = { en, it };

interface I18nContextValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");

  // Al montar, leemos el idioma guardado (evita mismatch de hidratacion: el
  // primer render siempre es "en" en server y cliente).
  useEffect(() => {
    const stored = localStorage.getItem("lang");
    if (stored === "en" || stored === "it") {
      setLangState(stored);
      document.documentElement.lang = stored;
    }
  }, []);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    localStorage.setItem("lang", l);
    document.documentElement.lang = l;
  }, []);

  const t = useCallback(
    (key: string, vars?: Record<string, string | number>) => {
      let str = messages[lang][key] ?? messages.en[key] ?? key;
      if (vars) {
        for (const [k, v] of Object.entries(vars)) {
          str = str.replace(new RegExp(`\\{${k}\\}`, "g"), String(v));
        }
      }
      return str;
    },
    [lang]
  );

  return (
    <I18nContext.Provider value={{ lang, setLang, t }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used within I18nProvider");
  return ctx;
}
