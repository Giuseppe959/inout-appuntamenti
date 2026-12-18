/*
 * Funzioni di formato numeri/date.
 * formatItaliano, normalizzaPerDB, formattaData e normalizzaData sono identiche
 * a quelle del vecchio programma (loadpage.js), per avere gli stessi arrotondamenti.
 */
(function () {
  function formatItaliano(val) {
    if (val === null) return "0,00";
    const numero = Number(val.toString().replace(",", "."));
    return numero.toLocaleString("it-IT", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }
  function normalizzaPerDB(val) {
    if (!val) return 0;
    let pulito = String(val).replace(/\./g, "");
    pulito = pulito.replace(",", ".");
    return Number(pulito);
  }
  function formattaData(dataISO) {
    if (!dataISO) return "  -  -    ";
    const [anno, mese, giorno] = dataISO.split("-");
    return `${giorno}-${mese}-${anno}`;
  }
  function normalizzaData(dataISO) {
    if (!dataISO) return dataISO;
    const [giorno, mese, anno] = dataISO.split("-");
    return `${anno}-${mese}-${giorno}`;
  }

  // ---- aggiunte per la nuova interfaccia ----
  function esc(v) {
    if (v === null || v === undefined) return "";
    return String(v).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function num(v) {               // testo italiano -> numero (vuoto = 0)
    if (v === null || v === undefined || v === "") return 0;
    if (typeof v === "number") return v;
    return normalizzaPerDB(String(v).trim());
  }
  function fmt(v) {               // numero -> "1.234,56" (vuoto se null)
    if (v === null || v === undefined || v === "") return "";
    return formatItaliano(v);
  }
  function euro(v) {
    if (v === null || v === undefined || v === "" || isNaN(Number(v))) return "—";
    return Number(v).toLocaleString("it-IT", { style: "currency", currency: "EUR" });
  }
  function oggiISO() {
    const d = new Date();
    const z = n => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
  }
  function dataBreve(iso) {
    if (!iso) return "—";
    const [a, m, g] = iso.split("-");
    return `${g}/${m}/${a}`;
  }
  // Campo numerico come nel vecchio programma: solo cifre e virgola, max 2 decimali
  function mascheraNumero(el, decimali, negativo) {
    const dec = decimali === undefined ? 2 : decimali;
    el.addEventListener("input", function () {
      let v = this.value.replace(".", ",");
      const meno = negativo && v.trim().startsWith("-");
      v = v.replace(dec === 0 ? /[^0-9]/g : /[^0-9,]/g, "");
      if (meno) v = "-" + v;
      const parts = v.split(",");
      if (parts.length > 2) v = parts[0] + "," + parts.slice(1).join("");
      const p2 = v.split(",");
      if (p2[1] !== undefined) v = p2[0] + "," + p2[1].slice(0, dec);
      this.value = v;
    });
  }

  // ---- ricerca: piu' parole in qualsiasi ordine, senza badare a maiuscole, accenti, apostrofi o trattini.
  // Ogni parola cercata deve comparire nel testo; per parole lunghe vale anche senza l'ultima lettera
  // (cosi' "tappeto" trova "tappeti", "tenda" trova "tende").
  function normalizza(t) {
    return String(t == null ? "" : t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  }
  function compatto(t) { return normalizza(t).replace(/[^a-z0-9]/g, ""); }
  function preparaRicerca(query) {
    return normalizza(query).split(/[\s,;\/]+/).map(p => p.replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, "")).filter(Boolean);
  }
  function corrisponde(testo, query) {
    const parole = Array.isArray(query) ? query : preparaRicerca(query);
    if (!parole.length) return true;
    const h = normalizza(testo), hc = compatto(testo);
    return parole.every(p => {
      if (h.includes(p)) return true;
      const pc = p.replace(/[^a-z0-9]/g, "");
      if (pc && hc.includes(pc)) return true;
      return p.length >= 5 && h.includes(p.slice(0, -1));
    });
  }

  // ---- ricerca con ordinamento per pertinenza.
  // campi(elemento) -> { p: [campi principali, es. codice e nome], s: [campi secondari] }
  // Ogni parola cercata deve trovarsi; con 1-2 lettere vale solo l'INIZIO di una parola.
  // Ordine: inizio del campo principale > inizio di una parola del principale > inizio di
  // una parola secondaria > contenuta nel principale > contenuta altrove; poi alfabetico.
  const collatore = new Intl.Collator("it", { numeric: true, sensitivity: "base" });
  function punteggioParola(p, principali, secondari) {
    const pc = p.replace(/[^a-z0-9]/g, "");
    const corta = p.length <= 2;
    let best = -1;
    const prova = (testo, peso) => {
      if (!testo) return;
      const h = normalizza(testo);
      const hc = h.replace(/[^a-z0-9]/g, "");
      const parole = h.split(/[^a-z0-9]+/).filter(Boolean);
      if (h.startsWith(p) || (pc && hc.startsWith(pc))) best = Math.max(best, 100 * peso);
      else if (parole.some(w => w.startsWith(p) || (pc && w.startsWith(pc)))) best = Math.max(best, 60 * peso);
      else if (!corta && (h.includes(p) || (pc && hc.includes(pc)))) best = Math.max(best, 25 * peso);
      else if (p.length >= 5 && parole.some(w => w.startsWith(p.slice(0, -1)))) best = Math.max(best, 15 * peso);
    };
    principali.forEach(t => prova(t, 1));
    if (!corta) secondari.forEach(t => prova(t, 0.5));   // con 1-2 lettere contano solo nome/codice
    return best;
  }
  function filtraOrdina(lista, query, campi) {
    const parole = preparaRicerca(query);
    if (!parole.length) return lista.slice();
    const out = [];
    for (const el of lista) {
      const c = campi(el);
      const pr = (c.p || []).map(x => x == null ? "" : String(x));
      const se = (c.s || []).map(x => x == null ? "" : String(x));
      let tot = 0, ok = true;
      for (const p of parole) {
        const v = punteggioParola(p, pr, se);
        if (v < 0) { ok = false; break; }
        tot += v;
      }
      if (ok) out.push({ el, tot, chiave: c.o != null ? String(c.o) : pr.join(" ") });
    }
    out.sort((a, b) => b.tot - a.tot || collatore.compare(a.chiave, b.chiave));
    return out.map(x => x.el);
  }

  window.U = { normalizza, preparaRicerca, corrisponde, filtraOrdina, formatItaliano, normalizzaPerDB, formattaData, normalizzaData, esc, num, fmt, euro, oggiISO, dataBreve, mascheraNumero };
})();
