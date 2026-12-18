/*
 * Collegamento diretto a Supabase per l'app del telefono.
 * Stessa sintassi usata dalle pagine del programma per PC (supabase.from(...).select(...).eq(...)),
 * cosi' la pagina Appuntamenti e' la stessa identica. Ogni richiesta parte con l'accesso dell'utente.
 */
(function () {
  const CFG = window.INOUT_CONFIG;
  const PAGINA = 1000;
  const CHIAVI = { appuntamento: ["appuntamento_id"], cliente: ["cliente_id"], preventivo: ["preventivo_id"] };

  // ------------------------------------------------------------------ accesso
  const Accesso = {
    sessione: null,          // { access, refresh, scade, email, super }
    _salva(r) {
      const u = r.user || {};
      this.sessione = { access: r.access_token, refresh: r.refresh_token, scade: Date.now() + (r.expires_in || 3600) * 1000,
        email: u.email, super: !!((u.app_metadata || {}).super) };
      return this.sessione;
    },
    async _token(grant, corpo) {
      let r;
      try {
        r = await fetch(`${CFG.url}/auth/v1/token?grant_type=${grant}`, { method: "POST",
          headers: { apikey: CFG.anon, "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
      } catch (e) { throw new Error("Impossibile collegarsi a Supabase: controlla la connessione a internet e riprova."); }
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        const m = String(j.error_description || j.msg || j.message || "");
        if (/confirm/i.test(m)) throw new Error("L'email non è ancora stata confermata: apri il messaggio di Supabase e clicca il link di conferma.");
        throw new Error(grant === "password" ? "Email o password non corretti" : "Sessione scaduta: accedi di nuovo.");
      }
      return this._salva(j);
    },
    entra(email, password) { return this._token("password", { email: email.trim(), password }); },
    riprendi(refresh) { return this._token("refresh_token", { refresh_token: refresh }); },
    async valido() {
      if (!this.sessione) throw new Error("Accesso richiesto");
      if (Date.now() > this.sessione.scade - 90000) {
        const sup = this.sessione.super;
        await this.riprendi(this.sessione.refresh);
        this.sessione.super = this.sessione.super || sup;
        if (window.Telefono) Telefono.ricordaSessione();
      }
      return this.sessione.access;
    },
    async esci() {
      const s = this.sessione; this.sessione = null;
      if (s) try { await fetch(`${CFG.url}/auth/v1/logout`, { method: "POST", headers: { apikey: CFG.anon, Authorization: "Bearer " + s.access } }); } catch (e) { /* */ }
    },
    // funzioni di Supabase chiamabili prima dell'accesso (amministratore)
    async rpcAnonima(nome, parametri) {
      const r = await fetch(`${CFG.url}/rest/v1/rpc/${nome}`, { method: "POST",
        headers: { apikey: CFG.anon, Authorization: "Bearer " + CFG.anon, "Content-Type": "application/json" }, body: JSON.stringify(parametri || {}) });
      const j = await r.json().catch(() => null);
      if (!r.ok) throw new Error((j && j.message) || "Errore " + r.status);
      return j;
    }
  };

  // ------------------------------------------------------------------ errori come nel programma per PC
  function messaggio(j, tabella) {
    j = j || {};
    const c = String(j.code || ""), t = String(j.message || j.msg || "Errore sconosciuto");
    if (c === "23505") return tabella === "cliente" ? "Esiste già questo cliente." : "Esiste già un elemento con lo stesso codice.";
    if (c === "23503") return "Operazione non consentita: questo dato è collegato ad altri.";
    if (c === "23502") { const col = (t.match(/"([^"]+)"/) || [])[1] || ""; return `Manca il campo «${col}», che è obbligatorio.`; }
    if (c === "22P02" || c === "22003" || c === "22007" || c === "22008") return "Uno dei valori inseriti non è valido.";
    if (c === "42501" || /row-level security|JWT/i.test(t)) return "Accesso richiesto: rientra nell'app.";
    return t;
  }
  const q = v => '"' + String(v === null || v === undefined ? "null" : v).replace(/\\/g, "\\\\").replace(/"/g, '\\"') + '"';
  function uuid() {
    const b = new Uint8Array(16); crypto.getRandomValues(b);
    b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    const h = [...b].map(x => x.toString(16).padStart(2, "0")).join("");
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
  }

  async function http(metodo, percorso, params, corpo, prefer, riprova = true) {
    const token = await Accesso.valido();
    const qs = params.map(([k, v]) => encodeURIComponent(k) + "=" + encodeURIComponent(v).replace(/%2C/g, ",").replace(/%28/g, "(").replace(/%29/g, ")")).join("&");
    let r;
    try {
      r = await fetch(`${CFG.url}${percorso}${qs ? "?" + qs : ""}`, { method: metodo,
        headers: Object.assign({ apikey: CFG.anon, Authorization: "Bearer " + token, "Content-Type": "application/json" }, prefer ? { Prefer: prefer } : {}),
        body: corpo === undefined ? undefined : JSON.stringify(corpo) });
    } catch (e) { throw new Error("Impossibile collegarsi a Supabase: controlla la connessione a internet e riprova."); }
    const testo = await r.text();
    const j = testo ? JSON.parse(testo) : null;
    if (r.status === 401 && riprova && Accesso.sessione) {
      Accesso.sessione.scade = 0;
      return http(metodo, percorso, params, corpo, prefer, false);
    }
    return { ok: r.ok, j };
  }

  class Richiesta {
    constructor(tabella) { this.s = { table: tabella, op: "select", select: "*", filters: [], orders: [], limit: null }; }
    select(c) { if (this.s.op === "select") this.s.select = c || "*"; else { this.s.returning = true; this.s.select = c || "*"; } return this; }
    insert(v) { this.s.op = "insert"; this.s.values = Array.isArray(v) ? v : [v]; return this; }
    update(v) { this.s.op = "update"; this.s.values = v; return this; }
    delete() { this.s.op = "delete"; return this; }
    _f(op, c, v) { this.s.filters.push([op, String(c).trim(), v === undefined ? null : v]); return this; }
    eq(c, v) { return this._f("eq", c, v); } neq(c, v) { return this._f("neq", c, v); }
    gt(c, v) { return this._f("gt", c, v); } gte(c, v) { return this._f("gte", c, v); }
    lt(c, v) { return this._f("lt", c, v); } lte(c, v) { return this._f("lte", c, v); }
    like(c, v) { return this._f("ilike", c, v); } ilike(c, v) { return this._f("ilike", c, v); }
    is(c, v) { return this._f("is", c, v); } in(c, v) { return this._f("in", c, v); }
    match(o) { Object.keys(o || {}).forEach(k => this.eq(k, o[k])); return this; }
    order(col, o = {}) { this.s.orders.push({ col: String(col).trim(), asc: o.ascending !== false, nullsFirst: o.nullsFirst === undefined ? null : o.nullsFirst }); return this; }
    limit(n) { this.s.limit = n; return this; }
    single() { this.s.single = true; return this; }
    maybeSingle() { this.s.maybeSingle = true; return this; }

    _filtri() {
      const p = [], comp = [];
      for (const [op, col, val] of this.s.filters) {
        if (op === "eq") p.push([col, val === null ? "is.null" : "eq." + val]);
        else if (op === "neq") comp.push(`or(${col}.is.null,${col}.neq.${q(val)})`);
        else if (op === "ilike") p.push([col, "ilike." + val]);
        else if (op === "is") p.push([col, val === null || val === "null" ? "is.null" : "not.is.null"]);
        else if (op === "in") p.push([col, "in.(" + (val || []).map(q).join(",") + ")"]);
        else p.push([col, `${op}.${val}`]);
      }
      if (comp.length) p.push(["and", "(" + comp.join(",") + ")"]);
      return p;
    }
    async _esegui() {
      const s = this.s, t = s.table, sel = String(s.select || "*").replace(/\s+/g, "");
      if (s.op === "select") {
        const ord = s.orders.map(o => `${o.col}.${o.asc ? "asc" : "desc"}.${(o.nullsFirst === null ? !o.asc : o.nullsFirst) ? "nullsfirst" : "nullslast"}`);
        (CHIAVI[t] || []).forEach(k => { if (!s.orders.some(o => o.col === k)) ord.push(k + ".asc"); });
        const base = [["select", sel], ...this._filtri()].concat(ord.length ? [["order", ord.join(",")]] : []);
        let out = [], da = 0;
        for (;;) {
          const quanti = s.limit === null ? PAGINA : Math.min(PAGINA, s.limit - out.length);
          if (quanti <= 0) break;
          const r = await http("GET", "/rest/v1/" + t, base.concat([["limit", quanti], ["offset", da]]));
          if (!r.ok) throw new Error(messaggio(r.j, t));
          out = out.concat(r.j || []);
          if (!r.j || r.j.length < quanti) break;
          da += r.j.length;
        }
        // stesso ordinamento del programma per PC (maiuscole e minuscole insieme)
        for (const o of s.orders.slice().reverse()) {
          const k = v => v === null || v === undefined ? null : (typeof v === "number" ? v : String(v).toLocaleLowerCase("it"));
          const nn = out.filter(r => r[o.col] !== null && r[o.col] !== undefined), nu = out.filter(r => r[o.col] === null || r[o.col] === undefined);
          nn.sort((a, b) => { const x = k(a[o.col]), y = k(b[o.col]); const c = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "it"); return o.asc ? c : -c; });
          const nf = o.nullsFirst === null ? !o.asc : o.nullsFirst;
          out = nf ? nu.concat(nn) : nn.concat(nu);
        }
        if (s.single || s.maybeSingle) {
          if (out.length === 1) return out[0];
          if (s.maybeSingle && !out.length) return null;
          throw new Error(`Trovati ${out.length} record invece di 1`);
        }
        return out;
      }
      if (s.op === "insert") {
        const righe = s.values.map(v => {
          const r = Object.assign({}, v);
          if (t === "cliente" && !r.cliente_id) r.cliente_id = uuid();
          if (t === "cliente" && !r.created_at) r.created_at = new Date().toISOString();
          return r;
        });
        const cols = [...new Set(righe.flatMap(r => Object.keys(r)))];
        const corpo = righe.map(r => Object.fromEntries(cols.map(c => [c, r[c] === undefined ? null : r[c]])));
        const p = [["columns", cols.join(",")]].concat(s.returning ? [["select", sel]] : []);
        const r = await http("POST", "/rest/v1/" + t, p, corpo, s.returning ? "return=representation" : "return=minimal");
        if (!r.ok) throw new Error(messaggio(r.j, t));
        return s.returning ? r.j : null;
      }
      if (!s.filters.length) throw new Error("Operazione senza filtro non consentita");
      if (s.op === "update") {
        const r = await http("PATCH", "/rest/v1/" + t, this._filtri(), s.values, "return=minimal");
        if (!r.ok) throw new Error(messaggio(r.j, t));
        return null;
      }
      if (s.op === "delete") {
        const r = await http("DELETE", "/rest/v1/" + t, this._filtri(), undefined, "return=minimal");
        if (!r.ok) throw new Error(messaggio(r.j, t));
        return null;
      }
      throw new Error("Operazione sconosciuta");
    }
    esegui() { return this._esegui().then(data => ({ data, error: null }), e => ({ data: null, error: { message: String(e && e.message || e) } })); }
    then(ok, ko) { return this.esegui().then(ok, ko); }
    catch(ko) { return this.esegui().catch(ko); }
  }

  window.Accesso = Accesso;
  window.supabase = { from: t => new Richiesta(t) };
})();
