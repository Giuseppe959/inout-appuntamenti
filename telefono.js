/* App del telefono: accesso con l'utente di Supabase e la stessa pagina Appuntamenti del programma per PC */
(function () {
  const { I, avviso, modale } = UI;
  const esc = U.esc;
  const CHIAVE = "inout_appuntamenti_sessione";
  const INATTIVITA_AMM = 5 * 60 * 1000;

  const logo = `<div class="logo"><span class="l1">in</span><span class="amp">&amp;</span><span class="l3">out</span><span class="sub1">tende</span><span></span><span class="sub3">e dintorni...</span></div>`;

  // ------------------------------------------------------------------ quello che la pagina Appuntamenti usa del programma per PC
  window.App = {
    testata(titolo, sotto, azioni) {
      return `<div class="testata"><div><h1>${titolo}</h1></div><div class="azioni">${azioni || ""}</div></div>`;
    },
    vai(pagina, param) {
      if (pagina === "preventivo") return avviso("", "info", { titolo: `Preventivo N° ${param && param.id}`, perche: "I preventivi si aprono dal programma sul computer.", come: "Sul telefono puoi vedere e gestire solo gli appuntamenti." });
      return Telefono.pagina();
    },
    async nuovoCliente() {
      const CAMPI = [
        { k: "denominazione", t: "Nome / denominazione", obbl: true }, { k: "referente", t: "Referente" },
        { k: "telefono", t: "Telefono", tipo: "tel" }, { k: "email", t: "Email", tipo: "email" },
        { k: "indirizzo", t: "Indirizzo" }, { k: "cap", t: "CAP", tipo: "tel", max: 5 },
        { k: "comune", t: "Comune" }, { k: "provincia", t: "Provincia (sigla)", max: 2 }];
      return new Promise(risolvi => {
        let fatto = false;
        const m = modale({ titolo: "Nuovo cliente", sotto: "Lo trovi poi anche nel programma sul computer.", classe: "media",
          corpo: `<div class="riga-campi">${CAMPI.map(c => `<div class="campo"><label>${c.t}${c.obbl ? ' <span class="obbl">*</span>' : ""}</label>
            <input class="in" data-k="${c.k}" type="${c.tipo || "text"}" ${c.max ? `maxlength="${c.max}"` : ""}></div>`).join("")}</div>`,
          piede: `<button class="btn ghost" data-no>Annulla</button><button class="btn pri" data-si>${I.spunta} Salva</button>`,
          onChiudi: () => { if (!fatto) risolvi(null); } });
        const el = k => m.corpo.querySelector(`[data-k="${k}"]`);
        el("cap").addEventListener("input", function () { this.value = this.value.replace(/\D/g, "").slice(0, 5); });
        el("provincia").addEventListener("input", function () { this.value = this.value.toUpperCase(); });
        m.piede.querySelector("[data-no]").onclick = () => m.chiudi();
        m.piede.querySelector("[data-si]").onclick = async () => {
          const v = {};
          CAMPI.forEach(c => { const x = el(c.k).value.trim(); v[c.k] = x || null; });
          el("denominazione").classList.toggle("errore", !v.denominazione);
          if (!v.denominazione) return avviso("", "errore", { titolo: "Manca il nome del cliente", perche: "Senza «Nome / denominazione» il cliente non può essere salvato.", come: "Scrivilo e premi di nuovo Salva." });
          const { data, error } = await supabase.from("cliente").insert(v).select("cliente_id, denominazione");
          if (error) return Diagnosi.tecnico("salvare il cliente", error);
          fatto = true; m.chiudi(); avviso("Cliente inserito correttamente!", "ok"); risolvi(data[0]);
        };
      });
    }
  };

  // ------------------------------------------------------------------ accesso
  function ricordaSessione() {
    const s = Accesso.sessione;
    try {
      if (s && !s.super && localStorage.getItem(CHIAVE + "_ricorda") === "1") localStorage.setItem(CHIAVE, JSON.stringify({ refresh: s.refresh }));
      else localStorage.removeItem(CHIAVE);
    } catch (e) { /* */ }
  }

  function schermataAccesso() {
    fermaInattivita();
    document.querySelectorAll(".velo, #notifiche .notifica").forEach(x => x.remove());
    const app = document.getElementById("app");
    app.innerHTML = `<div class="tel-accesso">
      <div class="tel-marca">${logo}<p>Appuntamenti</p></div>
      <div class="box"><h2>Bentornato</h2><p class="muto">Accedi con lo stesso utente del programma sul computer.</p>
        <div class="riga-campi mt20">
          <div class="campo"><label>Email o nome utente</label><input class="in" id="aEmail" type="email" autocomplete="username" autocapitalize="off" spellcheck="false"></div>
          <div class="campo"><label>Password</label><input class="in" id="aPass" type="password" autocomplete="current-password"></div>
          <label class="check"><input type="checkbox" id="aRicorda" checked> Resta collegato su questo telefono</label>
          <button class="btn pri grande" id="aVai">Accedi ${I.avanti}</button></div>
        <p class="fioco tel-nota">Serve la connessione a internet: gli appuntamenti sono gli stessi del programma sul computer.</p></div></div>`;
    const email = document.getElementById("aEmail"), pass = document.getElementById("aPass"), bottone = document.getElementById("aVai");
    const vai = async () => {
      bottone.disabled = true;
      try {
        let indirizzo = email.value.trim();
        if (indirizzo && !indirizzo.includes("@")) {                // amministratore (nome utente)
          const st = await Accesso.rpcAnonima("inout_amm_stato", { nome: indirizzo });
          if (!st || !st.amministratore) throw new Error("Email o password non corretti");
          if (st.primo_accesso) throw new Error("L'amministratore deve prima scegliere la sua password dal programma sul computer");
          indirizzo = st.email;
        }
        await Accesso.entra(indirizzo, pass.value);
        try { localStorage.setItem(CHIAVE + "_ricorda", document.getElementById("aRicorda").checked ? "1" : "0"); } catch (e) { /* */ }
        ricordaSessione();
        entra();
        avviso("Bentornato!", "ok");
      } catch (e) {
        avviso("", "errore", { titolo: "Accesso non riuscito", perche: e.message + ".", come: "Controlla email (o nome utente) e password, attenzione alle maiuscole." });
      } finally { bottone.disabled = false; }
    };
    bottone.onclick = vai;
    app.querySelector(".box").addEventListener("keydown", e => { if (e.key === "Enter") vai(); });
  }

  function entra() {
    const s = Accesso.sessione;
    const nome = s.super ? "Amministratore" : s.email;
    document.getElementById("app").innerHTML = `<header class="tel-barra">${logo}<span class="spazio"></span>
        <span class="tel-utente" title="${esc(nome)}">${esc(nome)}</span>
        <button class="icona-btn" id="esci" title="Esci">${I.esci}</button></header>
      <main id="main" class="tel-main"></main>`;
    document.getElementById("esci").onclick = esci;
    if (s.super) avviaInattivita();
    pagina();
  }

  async function pagina() {
    const main = document.getElementById("main");
    if (!main) return;
    try { await Appuntamenti.pagina(main, {}); }
    catch (e) {
      main.innerHTML = `<div class="pagina"><div class="card vuoto"><div class="ic">${I.errore}</div><h3>Appuntamenti non caricati</h3>
        <p>${esc(e.message || e)}</p><button class="btn pri" id="riprova">Riprova</button></div></div>`;
      document.getElementById("riprova").onclick = pagina;
      if (/Accesso richiesto|Sessione scaduta/.test(String(e.message))) schermataAccesso();
    }
  }

  async function esci() {
    await Accesso.esci();
    try { localStorage.removeItem(CHIAVE); } catch (e) { /* */ }
    schermataAccesso();
  }

  // amministratore: scollegato dopo 5 minuti senza toccare lo schermo
  let ultimo = Date.now(), timer = null;
  const tocco = () => { ultimo = Date.now(); };
  function avviaInattivita() {
    ultimo = Date.now();
    ["touchstart", "keydown", "mousedown", "scroll"].forEach(e => document.addEventListener(e, tocco, true));
    timer = setInterval(() => { if (Date.now() - ultimo > INATTIVITA_AMM) esci(); }, 10000);
  }
  function fermaInattivita() {
    if (timer) clearInterval(timer);
    timer = null;
    ["touchstart", "keydown", "mousedown", "scroll"].forEach(e => document.removeEventListener(e, tocco, true));
  }

  // tasto "indietro" di Android: chiude prima la finestra aperta
  window.indietro = function () {
    const veli = document.querySelectorAll(".velo");
    if (!veli.length) return false;
    const v = veli[veli.length - 1];
    const ch = v.querySelector(".chiudi") || v.querySelector("[data-no]");
    if (ch) ch.click(); else v.remove();
    return true;
  };
  // web app: il tasto "indietro" del telefono chiude la finestra aperta invece di uscire dalla pagina
  if (!/InOutAndroid/.test(navigator.userAgent)) {
    let aperte = 0, ignora = 0, chiudendo = 0;
    new MutationObserver(() => {
      const n = document.querySelectorAll(".velo").length;
      if (n > aperte) for (let i = aperte; i < n; i++) history.pushState({ finestra: true }, "");
      else if (n < aperte) {
        const tolte = aperte - n, daTasto = Math.min(chiudendo, tolte);
        chiudendo -= daTasto;
        if (tolte > daTasto) { ignora++; history.go(-(tolte - daTasto)); }   // chiusa con i pulsanti: si toglie la voce dalla cronologia
      }
      aperte = n;
    }).observe(document.body, { childList: true });
    window.addEventListener("popstate", () => {
      if (ignora > 0) { ignora--; return; }
      if (document.querySelector(".velo")) { chiudendo++; window.indietro(); }
    });
  }
  // quando l'app torna in primo piano gli appuntamenti si ricaricano (potrebbero essere cambiati dal computer)
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && Accesso.sessione && !document.querySelector(".velo")) pagina();
  });

  async function avvio() {
    let ricordato = null;
    try { ricordato = JSON.parse(localStorage.getItem(CHIAVE) || "null"); } catch (e) { /* */ }
    if (ricordato && ricordato.refresh) {
      try { await Accesso.riprendi(ricordato.refresh); ricordaSessione(); return entra(); }
      catch (e) { if (!/internet/.test(e.message)) try { localStorage.removeItem(CHIAVE); } catch (x) { /* */ } }
    }
    schermataAccesso();
  }

  window.Telefono = { ricordaSessione, pagina };
  // stesse funzioni che il programma per PC chiede a Python: qui non servono
  window.pywebview = { api: new Proxy({}, { get: () => () => Promise.resolve(null) }) };
  avvio();
})();
