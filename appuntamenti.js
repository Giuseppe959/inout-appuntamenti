/* Appuntamenti con i clienti: calendario del mese + tabella con filtri, in un'unica pagina (dalla 2.21) */
(function () {
  const { I, avviso, modale, conferma } = UI;
  const esc = U.esc;
  const db = () => window.supabase;

  const TIPI = [
    { v: "sopralluogo", t: "Sopralluogo e misure", c: "#38bdf8", luogo: "cliente" },
    { v: "showroom", t: "Scelta tessuti in showroom", c: "#a78bfa", luogo: "showroom" },
    { v: "consegna_prev", t: "Presentazione preventivo", c: "#fbbf24", luogo: "" },
    { v: "montaggio", t: "Montaggio / installazione", c: "#34d399", luogo: "cliente" },
    { v: "consegna", t: "Consegna merce", c: "#2dd4bf", luogo: "cliente" },
    { v: "assistenza", t: "Assistenza / riparazione", c: "#fb923c", luogo: "cliente" },
    { v: "altro", t: "Altro", c: "#94a3b8", luogo: "" },
  ];
  const TIPO = Object.fromEntries(TIPI.map(t => [t.v, t]));
  const tipo = v => TIPO[v] || TIPO.altro;
  const STATI = { P: "Programmato", F: "Fatto", A: "Annullato" };
  const SELECT = "*, cliente(denominazione, telefono, email, indirizzo, cap, comune, provincia), preventivo(descrizione, stato)";
  const GIORNI = ["domenica", "lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato"];
  const MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];

  // ----------------------------------------------------------------- date
  const z = n => String(n).padStart(2, "0");
  const iso = d => `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
  const daISO = s => { const [a, m, g] = s.split("-").map(Number); return new Date(a, m - 1, g); };
  const piuGiorni = (s, n) => { const d = daISO(s); d.setDate(d.getDate() + n); return iso(d); };
  function nomeGiorno(s, conOggi = true) {
    const d = daISO(s), oggi = U.oggiISO();
    const base = `${GIORNI[d.getDay()]} ${d.getDate()} ${MESI[d.getMonth()]}${d.getFullYear() !== new Date().getFullYear() ? " " + d.getFullYear() : ""}`;
    if (!conOggi) return base;
    if (s === oggi) return "Oggi · " + base;
    if (s === piuGiorni(oggi, 1)) return "Domani · " + base;
    if (s === piuGiorni(oggi, -1)) return "Ieri · " + base;
    return base.charAt(0).toUpperCase() + base.slice(1);
  }
  const minuti = h => { if (!h) return null; const [a, b] = h.split(":").map(Number); return a * 60 + b; };
  const daMinuti = m => `${z(Math.floor(m / 60) % 24)}:${z(m % 60)}`;
  const orario = a => a.ora_fine ? `${a.ora_inizio}–${a.ora_fine}` : a.ora_inizio;

  // nome e recapiti da mostrare (cliente in archivio o contatto libero)
  const nome = a => (a.cliente && a.cliente.denominazione) || a.contatto || "";
  const telefono = a => (a.cliente && a.cliente.telefono) || a.telefono || "";
  const indirizzoCliente = c => c ? [c.indirizzo, [c.cap, c.comune].filter(Boolean).join(" ") + (c.provincia ? ` (${c.provincia})` : "")].filter(x => x && x.trim()).join(", ") : "";
  const testoRicerca = a => ({ p: [nome(a), a.motivo], s: [a.luogo, a.note, a.esito, tipo(a.tipo).t, telefono(a), a.preventivo_id ? "N° " + a.preventivo_id : ""] });

  async function carica() {
    const { data, error } = await db().from("appuntamento").select(SELECT).order("data").order("ora_inizio");
    if (error) throw new Error(error.message);
    return data || [];
  }
  const daChiudere = (lista) => { const oggi = U.oggiISO(); return lista.filter(a => a.stato === "P" && a.data < oggi); };
  // Sovrapposizioni tra appuntamenti "Programmato" da oggi in poi (gli annullati, i fatti e i passati non contano).
  // Senza ora di fine si considera un'ora. Restituisce Map(appuntamento_id -> [appuntamenti in conflitto]).
  function sovrapposizioni(lista) {
    const oggi = U.oggiISO(), mappa = new Map(), perGiorno = {};
    lista.filter(a => a.stato === "P" && a.data >= oggi).forEach(a => (perGiorno[a.data] = perGiorno[a.data] || []).push(a));
    Object.values(perGiorno).forEach(g => {
      for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) {
        const a = g[i], b = g[j];
        const ai = minuti(a.ora_inizio), af = minuti(a.ora_fine) || ai + 60, bi = minuti(b.ora_inizio), bf = minuti(b.ora_fine) || bi + 60;
        if (ai < bf && bi < af) {
          (mappa.get(a.appuntamento_id) || mappa.set(a.appuntamento_id, []).get(a.appuntamento_id)).push(b);
          (mappa.get(b.appuntamento_id) || mappa.set(b.appuntamento_id, []).get(b.appuntamento_id)).push(a);
        }
      }
    });
    return mappa;
  }
  const testoConflitto = altri => "Si sovrappone con: " + altri.map(x => `${orario(x)} ${nome(x) || x.motivo}`).join(", ");

  // ===================================================================== PAGINA
  // Una sola pagina: calendario del mese in alto (con il giorno scelto a destra), sotto la tabella di tutti gli
  // appuntamenti con i suoi filtri. I filtri valgono solo per la tabella; il calendario mostra sempre tutto.
  const statoPagina = { mese: null, giorno: null, cerca: "", stato: "", tipo: "", periodo: "", ordine: "desc" };
  const FILTRO_STATI = [["", "Tutti gli stati"], ["P", "Programmati"], ["X", "Da chiudere"], ["S", "Sovrapposti"], ["F", "Fatti"], ["A", "Annullati"]];
  const PERIODI = [["", "Sempre"], ["futuri", "Da oggi in poi"], ["passati", "Passati"], ["mese", "Mese del calendario"]];

  async function pagina(main, param) {
    let lista = await carica();
    if (!statoPagina.mese) statoPagina.mese = U.oggiISO().slice(0, 7);
    if (!statoPagina.giorno) statoPagina.giorno = U.oggiISO();
    if (param && param.stato !== undefined) statoPagina.stato = param.stato;
    const opz = (lista, val) => lista.map(([v, t]) => `<option value="${v}" ${val === v ? "selected" : ""}>${t}</option>`).join("");

    main.innerHTML = `<div class="pagina">${App.testata("Appuntamenti", "Segna qui gli appuntamenti con i clienti: sopralluoghi, scelta tessuti, montaggi, consegne… con orario, motivo e note.",
      `<button class="btn pri" id="nuovoApp">${I.piu} Nuovo appuntamento</button>`)}
      <div id="avvisoChiudere"></div>
      <div id="calArea"></div>
      <div class="sez-tabella" id="sezTabella">
        <div class="flex mb14"><h3 style="margin:0">Tutti gli appuntamenti</h3><span class="fioco" id="contaApp"></span></div>
        <div class="barra-filtri">
          <div class="cerca">${I.cerca}<input class="in" id="cercaApp" placeholder="Cerca cliente, motivo, luogo, note..." value="${esc(statoPagina.cerca)}"></div>
          <select class="in filtro-app" id="statoApp">${opz(FILTRO_STATI, statoPagina.stato)}</select>
          <select class="in filtro-app" id="tipoApp">${opz([["", "Tutti i tipi"]].concat(TIPI.map(t => [t.v, t.t])), statoPagina.tipo)}</select>
          <select class="in filtro-app" id="periodoApp">${opz(PERIODI, statoPagina.periodo)}</select>
          <button class="btn ghost picc" id="azzeraApp" hidden>${I.chiudi} Togli i filtri</button>
        </div>
        <div id="tabellaApp"></div>
      </div></div>`;

    const $ = s => main.querySelector(s);
    const ricarica = async () => { lista = await carica(); disegnaTutto(); };
    let conflitti = new Map();
    function disegnaTutto() { conflitti = sovrapposizioni(lista); disegnaAvviso(); disegnaCalendario(); disegnaTabella(); }

    // ------------------------------------------------- avviso "da chiudere"
    function disegnaAvviso() {
      const n = daChiudere(lista).length, ns = conflitti.size;
      const mostra = filtro => {
        Object.assign(statoPagina, { stato: filtro, cerca: "", tipo: "", periodo: "" });
        $("#statoApp").value = filtro; $("#cercaApp").value = ""; $("#tipoApp").value = ""; $("#periodoApp").value = "";
        disegnaTabella(); $("#sezTabella").scrollIntoView({ behavior: "smooth", block: "start" });
      };
      $("#avvisoChiudere").innerHTML = (ns ? `<div class="app-sovrap-barra"><span class="ic-avv">${I.errore}</span>
          <span class="spazio"><b>${ns} appuntamenti si sovrappongono di orario.</b> <span class="muto">Controlla gli orari: sono segnati in rosso nel calendario e nella tabella.</span></span>
          <button class="btn picc" id="mostraSovrap">Mostrali ${I.avanti}</button></div>` : "")
        + (n ? `<div class="app-chiudere-barra"><span class="ic-avv">${I.info}</span>
        <span class="spazio"><b>${n === 1 ? "Un appuntamento passato è" : n + " appuntamenti passati sono"} ancora “Programmato”.</b> <span class="muto">Segnali come fatti o annullati, così l'agenda resta in ordine.</span></span>
        <button class="btn picc" id="mostraChiudere">Mostrali ${I.avanti}</button></div>` : "");
      const b = $("#mostraChiudere"); if (b) b.onclick = () => mostra("X");
      const bs = $("#mostraSovrap"); if (bs) bs.onclick = () => mostra("S");
    }

    // ------------------------------------------------------------ CALENDARIO
    function disegnaCalendario() {
      const el = $("#calArea");
      const [anno, mese] = statoPagina.mese.split("-").map(Number);
      const primo = new Date(anno, mese - 1, 1);
      const inizio = new Date(primo); inizio.setDate(1 - ((primo.getDay() + 6) % 7));     // lunedì della prima settimana
      const celle = [];
      for (let i = 0; i < 42; i++) { const d = new Date(inizio); d.setDate(inizio.getDate() + i); celle.push(iso(d)); }
      while (celle.length > 35 && celle.slice(-7).every(c => Number(c.slice(5, 7)) !== mese)) celle.splice(-7);
      const perGiorno = {};
      lista.forEach(a => (perGiorno[a.data] = perGiorno[a.data] || []).push(a));
      const nelMese = lista.filter(a => a.data.slice(0, 7) === statoPagina.mese && a.stato !== "A").length;
      const oggi = U.oggiISO(), sel = statoPagina.giorno;
      const delGiorno = (perGiorno[sel] || []);
      el.innerHTML = `<div class="cal-wrap">
        <div class="card cal">
          <div class="flex mb14"><button class="icona-btn" id="mesePrima" title="Mese precedente">${I.indietro}</button>
            <h3 style="margin:0;min-width:170px;text-align:center;text-transform:capitalize">${MESI[mese - 1]} ${anno}</h3>
            <button class="icona-btn" id="meseDopo" title="Mese successivo">${I.avanti}</button>
            <span class="fioco" style="font-size:12.5px">${nelMese} ${nelMese === 1 ? "appuntamento" : "appuntamenti"} nel mese</span><span class="spazio"></span>
            <button class="btn ghost picc" id="meseOggi">Oggi</button></div>
          <div class="cal-griglia">${["lun", "mar", "mer", "gio", "ven", "sab", "dom"].map(g => `<div class="cal-int">${g}</div>`).join("")}
          ${celle.map(c => {
            const app = (perGiorno[c] || []);
            const vis = app.slice(0, 3);
            return `<div class="cal-cella ${app.some(a => conflitti.has(a.appuntamento_id)) ? "con-conflitto" : ""} ${Number(c.slice(5, 7)) !== mese ? "fuori" : ""} ${c === oggi ? "oggi" : ""} ${c === sel ? "sel" : ""}" data-giorno="${c}" title="Clic: vedi il giorno · doppio clic: nuovo appuntamento">
              <div class="cal-num">${Number(c.slice(8))}</div>
              ${vis.map(a => `<div class="cal-app ${a.stato} ${conflitti.has(a.appuntamento_id) ? "conflitto" : ""}" style="--c:${tipo(a.tipo).c}" ${conflitti.has(a.appuntamento_id) ? `title="${esc(testoConflitto(conflitti.get(a.appuntamento_id)))}"` : ""}>${conflitti.has(a.appuntamento_id) ? `<span class="segno-conf">!</span>` : ""}<b>${a.ora_inizio}</b> ${esc(nome(a) || a.motivo)}</div>`).join("")}
              ${app.length > 3 ? `<div class="cal-altri">+${app.length - 3} altri</div>` : ""}</div>`;
          }).join("")}</div>
          <div class="cal-legenda">${TIPI.map(t => `<span><i style="background:${t.c}"></i>${t.t}</span>`).join("")}</div>
        </div>
        <div class="card cal-giorno"><div class="flex"><h3 style="margin:0">${nomeGiorno(sel)}</h3><span class="spazio"></span>
            <button class="btn picc" data-nuovo-il="${sel}">${I.piu} Nuovo</button></div>
          <div class="mt14">${delGiorno.length ? delGiorno.map(a => riga(a)).join("") + `<div class="suggerimento">Clicca un appuntamento per aprirlo, segnarlo come fatto o eliminarlo.</div>` : `<p class="muto" style="margin:0">Nessun appuntamento in questo giorno.<br><span class="fioco" style="font-size:12.5px">Doppio clic su un giorno del calendario per aggiungerne uno.</span></p>`}</div></div>
      </div>`;
      const cambiaMese = n => {
        const d = new Date(anno, mese - 1 + n, 1); statoPagina.mese = iso(d).slice(0, 7);
        disegnaCalendario(); if (statoPagina.periodo === "mese") disegnaTabella();
      };
      el.querySelector("#mesePrima").onclick = () => cambiaMese(-1);
      el.querySelector("#meseDopo").onclick = () => cambiaMese(1);
      el.querySelector("#meseOggi").onclick = () => { statoPagina.mese = U.oggiISO().slice(0, 7); statoPagina.giorno = U.oggiISO(); disegnaCalendario(); if (statoPagina.periodo === "mese") disegnaTabella(); };
      el.querySelectorAll(".cal-cella").forEach(c => {
        c.onclick = () => {
          statoPagina.giorno = c.dataset.giorno;
          const cambia = c.classList.contains("fuori");
          if (cambia) statoPagina.mese = c.dataset.giorno.slice(0, 7);
          disegnaCalendario(); if (cambia && statoPagina.periodo === "mese") disegnaTabella();
        };
        c.ondblclick = () => apriScheda(null, { data: c.dataset.giorno });
      });
      collegaAzioni(el);
    }

    // ---------------------------------------------------------------- TABELLA
    function filtrati() {
      const oggi = U.oggiISO();
      let l = lista;
      const st = statoPagina.stato;
      if (st === "X") l = daChiudere(l);
      else if (st === "S") l = l.filter(a => conflitti.has(a.appuntamento_id));
      else if (st === "P") l = l.filter(a => a.stato === "P" && a.data >= oggi);
      else if (st) l = l.filter(a => a.stato === st);
      if (statoPagina.tipo) l = l.filter(a => a.tipo === statoPagina.tipo);
      if (statoPagina.periodo === "futuri") l = l.filter(a => a.data >= oggi);
      if (statoPagina.periodo === "passati") l = l.filter(a => a.data < oggi);
      if (statoPagina.periodo === "mese") l = l.filter(a => a.data.slice(0, 7) === statoPagina.mese);
      if (statoPagina.cerca.trim()) { const ok = new Set(U.filtraOrdina(l, statoPagina.cerca, testoRicerca)); l = l.filter(a => ok.has(a)); }
      const k = a => a.data + " " + a.ora_inizio;
      return l.slice().sort((a, b) => statoPagina.ordine === "asc" ? k(a).localeCompare(k(b)) : k(b).localeCompare(k(a)));
    }
    function disegnaTabella() {
      const righe = filtrati();
      const filtriAttivi = !!(statoPagina.cerca.trim() || statoPagina.stato || statoPagina.tipo || statoPagina.periodo);
      $("#azzeraApp").hidden = !filtriAttivi;
      $("#contaApp").textContent = filtriAttivi ? `· ${righe.length} di ${lista.length}` : `· ${lista.length}`;
      const oggi = U.oggiISO();
      const freccia = statoPagina.ordine === "asc" ? "↑" : "↓";
      $("#tabellaApp").innerHTML = righe.length ? `<div class="tab-wrap"><table class="tab tab-app"><colgroup><col class="c-data"><col class="c-tipo"><col class="c-cli"><col class="c-mot"><col class="c-note"><col class="c-prev"><col class="c-stato"><col class="c-az"></colgroup><thead><tr>
          <th class="ordina" id="ordData" title="Clicca per invertire l'ordine">Data e ora ${freccia}</th><th>Tipo</th><th>Cliente</th><th>Motivo</th><th>Note</th><th class="col-prev">Prev.</th><th>Stato</th><th class="az"></th></tr></thead><tbody>
        ${righe.map(a => `<tr class="cliccabile ${a.stato === "A" ? "app-annullato" : ""} ${a.data === oggi ? "riga-oggi" : ""} ${conflitti.has(a.appuntamento_id) ? "riga-conflitto" : ""}" data-app="${a.appuntamento_id}">
          <td><span class="grassetto">${U.dataBreve(a.data)}</span> <span class="fioco" style="font-size:12px">${a.data === oggi ? "oggi" : GIORNI[daISO(a.data).getDay()].slice(0, 3)}</span><div class="sotto ${conflitti.has(a.appuntamento_id) ? "ora-conflitto" : ""}" ${conflitti.has(a.appuntamento_id) ? `title="${esc(testoConflitto(conflitti.get(a.appuntamento_id)))}"` : ""}>${conflitti.has(a.appuntamento_id) ? I.errore : ""}${orario(a)}</div></td>
          <td title="${esc(tipo(a.tipo).t)}"><span class="tipo-pill" style="--c:${tipo(a.tipo).c}"><span class="tipo-testo">${esc(tipo(a.tipo).t)}</span></span></td>
          <td class="td-cli" title="${esc(nome(a))}"><span class="grassetto">${esc(nome(a)) || '<span class="fioco">—</span>'}</span>${telefono(a) ? `<div class="sotto">${esc(telefono(a))}</div>` : ""}</td>
          <td class="td-motivo" title="${esc([a.motivo, a.luogo && "Luogo: " + a.luogo, a.note && "Note: " + a.note, a.esito && "Esito: " + a.esito].filter(Boolean).join("\n"))}">${esc(a.motivo)}${a.esito ? `<div class="sotto app-esito-t">Esito: ${esc(a.esito)}</div>` : a.luogo ? `<div class="sotto">${esc(a.luogo)}</div>` : ""}</td>
          <td class="td-note" title="${esc(a.note || "")}">${a.note ? `<div class="note-testo">${esc(a.note)}</div>` : '<span class="fioco">—</span>'}</td>
          <td class="col-prev">${a.preventivo_id ? `<a class="link-prev" data-prev="${a.preventivo_id}">N° ${a.preventivo_id}</a>` : '<span class="fioco">—</span>'}</td>
          <td>${chipStato(a)}</td><td class="az">${azioni(a)}</td></tr>`).join("")}</tbody></table></div>`
        : `<div class="card vuoto"><div class="ic">${I.calendario}</div><h3>${filtriAttivi ? "Nessun appuntamento trovato" : "Ancora nessun appuntamento"}</h3><p>${filtriAttivi ? "Prova a cambiare la ricerca o i filtri." : "Premi “Nuovo appuntamento” per segnare il primo."}</p></div>`;
      const od = $("#ordData");
      if (od) od.onclick = e => { e.stopPropagation(); statoPagina.ordine = statoPagina.ordine === "asc" ? "desc" : "asc"; disegnaTabella(); };
      collegaAzioni($("#tabellaApp"));
    }

    // ------------------------------------------------------------- elementi
    function chipStato(a) {
      if (a.stato === "F") return `<span class="chip W">Fatto</span>`;
      if (a.stato === "A") return `<span class="chip L">Annullato</span>`;
      return a.data < U.oggiISO() ? `<span class="chip C">Da chiudere</span>` : `<span class="chip R">Programmato</span>`;
    }
    function azioni(a) {
      return `${a.stato === "P" ? `<button class="icona-btn verde" data-fatto="${a.appuntamento_id}" title="Segna come fatto">${I.spunta}</button>` : ""}
        <button class="icona-btn" data-mod="${a.appuntamento_id}" title="Apri / modifica">${I.matita}</button>
        <button class="icona-btn rosso" data-del="${a.appuntamento_id}" title="Elimina">${I.cestino}</button>`;
    }
    function riga(a) {
      const t = tipo(a.tipo), tel = telefono(a);
      return `<div class="app-riga compatta ${conflitti.has(a.appuntamento_id) ? "conflitto" : ""} ${a.stato === "A" ? "app-annullato" : ""} ${a.stato === "F" ? "app-fatto" : ""}" data-app="${a.appuntamento_id}" style="--c:${t.c}">
        <div class="app-ora"><b>${a.ora_inizio}</b>${a.ora_fine ? `<span>${a.ora_fine}</span>` : ""}</div>
        <div class="app-corpo">
          <div class="app-tipo">${esc(t.t)}${a.stato !== "P" || a.data < U.oggiISO() ? " " + chipStato(a) : ""}</div>
          <div class="app-motivo">${esc(a.motivo)}</div>
          <div class="app-info">${nome(a) ? `<span>${I.clienti}${esc(nome(a))}</span>` : ""}${tel ? `<span>${I.telefono}${esc(tel)}</span>` : ""}${a.luogo ? `<span>${I.luogo}${esc(a.luogo)}</span>` : ""}${a.preventivo_id ? `<span><a class="link-prev" data-prev="${a.preventivo_id}">${I.preventivi}Preventivo N° ${a.preventivo_id}</a></span>` : ""}</div>
          ${a.esito ? `<div class="app-esito"><b>Esito:</b> ${esc(a.esito)}</div>` : ""}
          ${conflitti.has(a.appuntamento_id) ? `<div class="app-conflitto">${I.errore}<span>${esc(testoConflitto(conflitti.get(a.appuntamento_id)))}</span></div>` : ""}
        </div></div>`;
    }
    function collegaAzioni(el) {
      const trova = id => lista.find(a => a.appuntamento_id === Number(id));
      el.querySelectorAll("[data-app]").forEach(r => r.onclick = e => {
        const b = e.target.closest("button, a");
        const a = trova(r.dataset.app);
        if (!b) return apriScheda(a);
        if (b.dataset.prev) return App.vai("preventivo", { id: Number(b.dataset.prev) });
        if (b.dataset.fatto) return segnaFatto(a, ricarica);
        if (b.dataset.del) return elimina(a, ricarica);
        if (b.dataset.mod) return apriScheda(a);
      });
      el.querySelectorAll("[data-nuovo-il]").forEach(b => b.onclick = e => { e.stopPropagation(); apriScheda(null, { data: b.dataset.nuovoIl }); });
    }
    async function apriScheda(a, pred) { if (await scheda(a, pred)) ricarica(); }

    $("#cercaApp").oninput = e => { statoPagina.cerca = e.target.value; disegnaTabella(); };
    $("#statoApp").onchange = e => { statoPagina.stato = e.target.value; disegnaTabella(); };
    $("#tipoApp").onchange = e => { statoPagina.tipo = e.target.value; disegnaTabella(); };
    $("#periodoApp").onchange = e => { statoPagina.periodo = e.target.value; disegnaTabella(); };
    $("#azzeraApp").onclick = () => {
      Object.assign(statoPagina, { cerca: "", stato: "", tipo: "", periodo: "" });
      ["#cercaApp", "#statoApp", "#tipoApp", "#periodoApp"].forEach(s => $(s).value = "");
      disegnaTabella();
    };
    $("#nuovoApp").onclick = () => apriScheda(null, statoPagina.giorno >= U.oggiISO() ? { data: statoPagina.giorno } : {});
    disegnaTutto();
    if (param && (param.stato === "X" || param.stato === "S")) setTimeout(() => $("#sezTabella").scrollIntoView({ block: "start" }), 50);
    if (param && param.nuovo) apriScheda(null, param.nuovo === true ? {} : param.nuovo);
  }

  // ===================================================================== AZIONI
  async function segnaFatto(a, dopo) {
    const m = modale({ titolo: "Appuntamento fatto", sotto: `${esc(nome(a) || a.motivo)} · ${U.dataBreve(a.data)} alle ${a.ora_inizio}`, classe: "stretta",
      corpo: `<div class="campo"><label>Com'è andata? <span class="fioco">(facoltativo)</span></label><textarea class="in" id="esitoF" rows="3" placeholder="es. prese le misure di 3 finestre, il cliente preferisce il lino">${esc(a.esito || "")}</textarea></div>`,
      piede: `<button class="btn ghost" data-no>Annulla</button><button class="btn pri" data-si>${I.spunta} Segna come fatto</button>` });
    m.piede.querySelector("[data-no]").onclick = () => m.chiudi();
    m.piede.querySelector("[data-si]").onclick = async () => {
      const { error } = await db().from("appuntamento").update({ stato: "F", esito: m.corpo.querySelector("#esitoF").value.trim() || null }).eq("appuntamento_id", a.appuntamento_id);
      if (error) return Diagnosi.tecnico("aggiornare l'appuntamento", error);
      m.chiudi(); avviso("Appuntamento segnato come fatto", "ok"); dopo && dopo();
    };
  }
  async function elimina(a, dopo) {
    if (!await conferma(`Eliminare l'appuntamento del <b>${U.dataBreve(a.data)}</b> alle <b>${a.ora_inizio}</b>${nome(a) ? ` con <b>${esc(nome(a))}</b>` : ""}?<br>${esc(a.motivo)}<br><br>Se invece non si è fatto, puoi aprirlo e segnarlo come <b>Annullato</b>: resta nello storico.`,
      { titolo: "Eliminare l'appuntamento?", pericolo: true, ok: "Elimina" })) return false;
    const { error } = await db().from("appuntamento").delete().eq("appuntamento_id", a.appuntamento_id);
    if (error) { Diagnosi.tecnico("eliminare l'appuntamento", error); return false; }
    avviso("Appuntamento eliminato", "ok"); dopo && dopo();
    return true;
  }

  // ===================================================================== SCHEDA
  // Nuovo (a = null) o modifica. Restituisce true se qualcosa è cambiato.
  async function scheda(a, pred = {}) {
    const [{ data: clienti }, { data: prevs }] = await Promise.all([
      db().from("cliente").select("cliente_id, denominazione, telefono, indirizzo, cap, comune, provincia").order("denominazione"),
      db().from("preventivo").select("preventivo_id, cliente_id, descrizione, stato").order("preventivo_id", { ascending: false })
    ]);
    const cl = clienti || [];
    const nuovo = !a;
    const oggi = U.oggiISO();
    let inizioPred = "09:00";
    if ((pred.data || oggi) === oggi) { const ora = new Date(); const m = Math.ceil((ora.getHours() * 60 + ora.getMinutes() + 1) / 30) * 30; if (m < 22 * 60) inizioPred = daMinuti(m); }
    const v = Object.assign({ data: oggi, ora_inizio: inizioPred, ora_fine: null, cliente_id: null, contatto: "", telefono: "", tipo: "sopralluogo", motivo: "", luogo: "", preventivo_id: null, note: "", stato: "P", esito: "" }, a || {}, pred);
    if (nuovo && !v.ora_fine) v.ora_fine = daMinuti(Math.min(minuti(v.ora_inizio) + 60, 23 * 60 + 59));
    const modoCliente = v.cliente_id ? "archivio" : (v.contatto ? "libero" : (nuovo ? "archivio" : "nessuno"));

    return new Promise(risolvi => {
      let cambiato = false;
      const corpo = `<div class="riga-campi scheda-app">
        <div class="sa-riga3">
          <div class="campo"><label>Data <span class="obbl">*</span></label><input class="in" type="date" id="aData" value="${esc(v.data)}"></div>
          <div class="campo"><label>Dalle <span class="obbl">*</span></label><input class="in" type="time" step="300" id="aInizio" value="${esc(v.ora_inizio)}"></div>
          <div class="campo"><label>Alle</label><input class="in" type="time" step="300" id="aFine" value="${esc(v.ora_fine || "")}"></div>
        </div>
        <div class="campo"><label>Cliente</label>
          <div class="flex" style="gap:8px"><select class="in" id="aCliente">
            <option value="">— scegli dall'archivio —</option>${cl.map(c => `<option value="${esc(c.cliente_id)}" ${c.cliente_id === v.cliente_id ? "selected" : ""}>${esc(c.denominazione)}${c.comune ? " · " + esc(c.comune) : ""}</option>`).join("")}
            <option value="__libero" ${modoCliente === "libero" ? "selected" : ""}>✎ Non è in archivio: scrivo nome e telefono</option>
            <option value="__nessuno" ${modoCliente === "nessuno" ? "selected" : ""}>— Nessun cliente (impegno mio) —</option></select>
            <button class="btn picc" id="aNuovoCli" title="Aggiungi un nuovo cliente all'archivio">${I.piu} Nuovo cliente</button></div>
          <div class="sa-libero" id="aLibero" ${modoCliente === "libero" ? "" : "hidden"}>
            <input class="in" id="aContatto" placeholder="Nome e cognome" value="${esc(v.cliente_id ? "" : v.contatto || "")}">
            <input class="in" id="aTelefono" placeholder="Telefono" value="${esc(v.telefono || "")}"></div>
          <div class="aiuto" id="aCliInfo"></div>
        </div>
        <div class="sa-riga2">
          <div class="campo"><label>Tipo di appuntamento <span class="obbl">*</span></label><select class="in" id="aTipo">${TIPI.map(t => `<option value="${t.v}" ${t.v === v.tipo ? "selected" : ""}>${esc(t.t)}</option>`).join("")}</select></div>
          <div class="campo"><label>Preventivo collegato</label><select class="in" id="aPrev"></select></div>
        </div>
        <div class="campo"><label>Motivo <span class="obbl">*</span></label><input class="in" id="aMotivo" maxlength="200" value="${esc(v.motivo)}" placeholder="es. misure delle finestre del soggiorno e della camera"></div>
        <div class="campo"><label>Luogo</label>
          <div class="flex" style="gap:8px"><input class="in" id="aLuogo" value="${esc(v.luogo || "")}" placeholder="es. Showroom, oppure l'indirizzo del cliente">
            <button class="btn picc" id="aLuogoShow">Showroom</button><button class="btn picc" id="aLuogoCli" title="Usa l'indirizzo del cliente">Dal cliente</button></div></div>
        <div class="campo"><label>Note</label><textarea class="in" id="aNote" rows="3" placeholder="es. portare il campionario lini, citofono 2° piano, chiamare mezz'ora prima">${esc(v.note || "")}</textarea></div>
        ${nuovo ? "" : `<div class="sa-stato"><div class="campo"><label>Stato</label><div class="seg" id="aStato">${Object.entries(STATI).map(([k, t]) => `<button type="button" data-s="${k}" class="${v.stato === k ? "att" : ""}">${t}</button>`).join("")}</div></div>
          <div class="campo" id="aEsitoBox" ${v.stato === "P" ? "hidden" : ""}><label id="aEsitoLab">${v.stato === "A" ? "Perché è stato annullato?" : "Com'è andata?"}</label><textarea class="in" id="aEsito" rows="2">${esc(v.esito || "")}</textarea></div></div>`}
        <div class="sa-avviso" id="aSovrap" hidden></div>
      </div>`;
      const m = modale({
        titolo: nuovo ? "Nuovo appuntamento" : "Appuntamento", sotto: nuovo ? "Segna data, ora, con chi e perché." : `${nomeGiorno(v.data, false)} · ${orario(v)}`, classe: "media", corpo,
        piede: `${nuovo ? `<span class="sx"><span class="obbl az">*</span> campi obbligatori</span>` : `<button class="btn rosso" data-del style="margin-right:auto">${I.cestino} Elimina</button>`}
          <button class="btn ghost" data-no>Annulla</button><button class="btn pri" data-si>${I.spunta} ${nuovo ? "Salva appuntamento" : "Salva"}</button>`,
        onChiudi: () => risolvi(cambiato)
      });
      const $ = s => m.corpo.querySelector(s);
      let stato = v.stato;
      let luogoToccato = !!v.luogo;

      const clienteSel = () => cl.find(c => c.cliente_id === $("#aCliente").value);
      function aggiornaPrev() {
        const cid = $("#aCliente").value;
        const lista = (prevs || []).filter(p => p.cliente_id === cid || p.preventivo_id === Number(v.preventivo_id));
        $("#aPrev").innerHTML = `<option value="">— nessuno —</option>` + lista.map(p => `<option value="${p.preventivo_id}" ${p.preventivo_id === Number(v.preventivo_id) ? "selected" : ""}>N° ${p.preventivo_id} · ${esc(p.descrizione)}</option>`).join("");
        $("#aPrev").disabled = !lista.length;
        if (!lista.length) $("#aPrev").innerHTML = `<option value="">${cid && !cid.startsWith("__") ? "questo cliente non ha preventivi" : "scegli prima un cliente"}</option>`;
      }
      function aggiornaCliente() {
        const val = $("#aCliente").value;
        $("#aLibero").hidden = val !== "__libero";
        const c = clienteSel();
        $("#aCliInfo").innerHTML = c ? esc([c.telefono, indirizzoCliente(c)].filter(Boolean).join(" · ")) : "";
        aggiornaPrev();
        suggerisciLuogo();
      }
      function suggerisciLuogo() {
        if (luogoToccato) return;
        const t = tipo($("#aTipo").value), c = clienteSel();
        $("#aLuogo").value = t.luogo === "showroom" ? "Showroom" : (t.luogo === "cliente" && c ? indirizzoCliente(c) : "");
      }
      function controllaSovrapposizioni() {
        const box = $("#aSovrap");
        box.hidden = true;
        return db().from("appuntamento").select("appuntamento_id, ora_inizio, ora_fine, contatto, motivo, stato, cliente(denominazione)").eq("data", $("#aData").value).then(({ data }) => {
          const i = minuti($("#aInizio").value), f = minuti($("#aFine").value) || (i + 60);
          if (i == null) return [];
          const altri = (data || []).filter(x => x.appuntamento_id !== (a && a.appuntamento_id) && x.stato !== "A").filter(x => {
            const xi = minuti(x.ora_inizio), xf = minuti(x.ora_fine) || xi + 60;
            return i < xf && xi < f;
          });
          if (altri.length) {
            box.hidden = false;
            box.innerHTML = `${I.info} <span>Nello stesso orario hai già: ${altri.map(x => `<b>${x.ora_inizio}${x.ora_fine ? "–" + x.ora_fine : ""}</b> ${esc(nome(x) || x.motivo)}`).join(", ")}</span>`;
          }
          return altri;
        });
      }

      $("#aCliente").onchange = aggiornaCliente;
      $("#aTipo").onchange = suggerisciLuogo;
      $("#aLuogo").oninput = () => { luogoToccato = $("#aLuogo").value.trim() !== ""; };
      $("#aLuogoShow").onclick = () => { $("#aLuogo").value = "Showroom"; luogoToccato = true; };
      $("#aLuogoCli").onclick = () => {
        const c = clienteSel();
        if (!c) return avviso("", "info", { titolo: "Nessun cliente scelto", perche: "L'indirizzo si prende dalla scheda del cliente.", come: "Scegli prima il cliente dall'archivio." });
        if (!indirizzoCliente(c)) return avviso("", "info", { titolo: "Indirizzo mancante", perche: "Nella scheda di questo cliente non c'è l'indirizzo.", come: "Scrivilo nel campo Luogo, oppure completalo nella pagina Clienti." });
        $("#aLuogo").value = indirizzoCliente(c); luogoToccato = true;
      };
      $("#aNuovoCli").onclick = async () => {
        const n = await App.nuovoCliente();
        if (!n) return;
        const { data: c2 } = await db().from("cliente").select("cliente_id, denominazione, telefono, indirizzo, cap, comune, provincia").eq("cliente_id", n.cliente_id);
        if (c2 && c2[0]) { cl.push(c2[0]); cl.sort((x, y) => x.denominazione.localeCompare(y.denominazione, "it")); }
        const sel = $("#aCliente");
        const opt = document.createElement("option"); opt.value = n.cliente_id; opt.textContent = n.denominazione;
        sel.insertBefore(opt, sel.options[1]); sel.value = n.cliente_id; aggiornaCliente();
      };
      // spostando l'inizio, la fine si sposta con la stessa durata
      let durata = (minuti(v.ora_fine) || 0) - (minuti(v.ora_inizio) || 0);
      $("#aInizio").onchange = () => {
        const i = minuti($("#aInizio").value);
        if (i != null && durata > 0) $("#aFine").value = daMinuti(Math.min(i + durata, 23 * 60 + 59));
        controllaSovrapposizioni();
      };
      $("#aFine").onchange = () => { const i = minuti($("#aInizio").value), f = minuti($("#aFine").value); if (i != null && f != null) durata = f - i; controllaSovrapposizioni(); };
      $("#aData").onchange = controllaSovrapposizioni;
      if (!nuovo) m.corpo.querySelectorAll("#aStato button").forEach(b => b.onclick = () => {
        stato = b.dataset.s;
        m.corpo.querySelectorAll("#aStato button").forEach(x => x.classList.toggle("att", x === b));
        $("#aEsitoBox").hidden = stato === "P";
        $("#aEsitoLab").textContent = stato === "A" ? "Perché è stato annullato?" : "Com'è andata?";
      });
      aggiornaCliente();
      if (a && a.luogo) $("#aLuogo").value = a.luogo;
      controllaSovrapposizioni();

      async function salva() {
        const out = {
          data: $("#aData").value, ora_inizio: $("#aInizio").value, ora_fine: $("#aFine").value || null,
          tipo: $("#aTipo").value, motivo: $("#aMotivo").value.trim(), luogo: $("#aLuogo").value.trim() || null,
          preventivo_id: $("#aPrev").value ? Number($("#aPrev").value) : null, note: $("#aNote").value.trim() || null, stato,
          esito: nuovo ? null : ($("#aEsito").value.trim() || null),
        };
        const cv = $("#aCliente").value;
        if (cv === "__libero") { out.cliente_id = null; out.contatto = $("#aContatto").value.trim() || null; out.telefono = $("#aTelefono").value.trim() || null; }
        else if (cv && cv !== "__nessuno") { const c = clienteSel(); out.cliente_id = cv; out.contatto = c ? c.denominazione : null; out.telefono = null; }
        else { out.cliente_id = null; out.contatto = null; out.telefono = null; }
        const mancano = [];
        $("#aData").classList.toggle("errore", !out.data); if (!out.data) mancano.push("Data");
        $("#aInizio").classList.toggle("errore", !out.ora_inizio); if (!out.ora_inizio) mancano.push("Dalle");
        $("#aMotivo").classList.toggle("errore", !out.motivo); if (!out.motivo) mancano.push("Motivo");
        if (cv === "__libero" && !out.contatto) { $("#aContatto").classList.add("errore"); mancano.push("Nome del cliente"); }
        if (mancano.length) return avviso("", "errore", { titolo: mancano.length === 1 ? "Manca un dato obbligatorio" : "Mancano dei dati obbligatori",
          perche: "Senza " + mancano.map(x => "«" + x + "»").join(", ") + " l'appuntamento non può essere salvato.", come: "Compila i campi evidenziati in rosso e premi di nuovo Salva." });
        if (out.ora_fine && minuti(out.ora_fine) <= minuti(out.ora_inizio)) {
          $("#aFine").classList.add("errore");
          return avviso("", "errore", { titolo: "Orario non valido", perche: "L'ora di fine viene prima dell'ora di inizio.", come: "Correggi «Alle», oppure lascialo vuoto." });
        }
        $("#aFine").classList.remove("errore");
        if (out.stato === "P") {
          const altri = await controllaSovrapposizioni();
          if (altri.length && !await conferma(`Nello stesso orario hai già ${altri.length === 1 ? "un appuntamento" : altri.length + " appuntamenti"}:<br>${altri.map(x => `<b>${x.ora_inizio}${x.ora_fine ? "–" + x.ora_fine : ""}</b> ${esc(nome(x) || x.motivo)}`).join("<br>")}<br><br>Salvarlo lo stesso?`,
            { titolo: "Orario già occupato", ok: "Salva lo stesso" })) return;
        }
        const q = nuovo ? db().from("appuntamento").insert(out) : db().from("appuntamento").update(out).eq("appuntamento_id", a.appuntamento_id);
        const { error } = await q;
        if (error) return Diagnosi.tecnico("salvare l'appuntamento", error);
        cambiato = true;
        avviso(nuovo ? `Appuntamento salvato: ${nomeGiorno(out.data, false)} alle ${out.ora_inizio}` : "Appuntamento aggiornato", "ok");
        m.chiudi();
      }
      m.piede.querySelector("[data-no]").onclick = () => m.chiudi();
      m.piede.querySelector("[data-si]").onclick = salva;
      const d = m.piede.querySelector("[data-del]");
      if (d) d.onclick = async () => { if (await elimina(a)) { cambiato = true; m.chiudi(); } };
      m.corpo.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.tagName === "INPUT" && e.target.type !== "date" && e.target.type !== "time") salva(); });
    });
  }

  // ===================================================================== HOME
  // Riquadro "Prossimi appuntamenti" per la Home (solo se ce ne sono)
  async function riquadroHome() {
    const oggi = U.oggiISO();
    const { data } = await db().from("appuntamento").select(SELECT).gte("data", piuGiorni(oggi, -60)).order("data").order("ora_inizio");
    const tutti = data || [];
    const prossimi = tutti.filter(a => a.data >= oggi && a.stato === "P").slice(0, 6);
    const aperti = daChiudere(tutti).length;
    const conf = sovrapposizioni(tutti);
    if (!prossimi.length && !aperti) return "";
    return `<div class="card mt20 home-app"><div class="flex"><h3>Prossimi appuntamenti</h3>
        ${conf.size ? `<span class="chip L" data-vai-app="S" style="cursor:pointer" title="Appuntamenti con orari che si accavallano">${conf.size} sovrapposti</span>` : ""}
        ${aperti ? `<span class="chip C" data-vai-app="X" style="cursor:pointer">${aperti} da chiudere</span>` : ""}<span class="spazio"></span>
        <button class="btn ghost picc" data-vai-app>Apri appuntamenti ${I.avanti}</button></div>
      ${prossimi.length ? `<div class="home-app-griglia mt14">${prossimi.map(a => `<div class="home-app-voce ${conf.has(a.appuntamento_id) ? "conflitto" : ""}" data-vai-app style="--c:${tipo(a.tipo).c}" ${conf.has(a.appuntamento_id) ? `title="${esc(testoConflitto(conf.get(a.appuntamento_id)))}"` : ""}>
          <div class="fioco" style="font-size:12px">${conf.has(a.appuntamento_id) ? `<span class="ora-conflitto">${I.errore}</span>` : ""}${a.data === oggi ? "<b class='az'>Oggi</b>" : a.data === piuGiorni(oggi, 1) ? "<b>Domani</b>" : esc(nomeGiorno(a.data, false))} · ${orario(a)}</div>
          <div class="grassetto" style="margin-top:2px">${esc(nome(a) || a.motivo)}</div><div class="muto" style="font-size:12.5px">${esc(nome(a) ? a.motivo : tipo(a.tipo).t)}</div></div>`).join("")}</div>`
        : `<p class="muto" style="margin:10px 0 0">Nessun appuntamento in programma.</p>`}</div>`;
  }

  window.Appuntamenti = { pagina, scheda, riquadroHome, TIPI };
})();
