/* Componenti comuni dell'interfaccia: icone, notifiche, finestre, conferme */
(function () {
  const P = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const I = {
    home: P('<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9.5 21v-6h5v6"/>'),
    preventivi: P('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h4"/>'),
    clienti: P('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17.5" cy="9" r="2.5"/><path d="M16 14.2A5 5 0 0 1 21.5 19"/>'),
    fornitori: P('<path d="M3 7h11v9H3z"/><path d="M14 10h4l3 3v3h-7"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>'),
    articoli: P('<path d="M4 6c3-2 5 2 8 0s5 2 8 0"/><path d="M4 12c3-2 5 2 8 0s5 2 8 0"/><path d="M4 18c3-2 5 2 8 0s5 2 8 0"/>'),
    impostazioni: P('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
    piu: P('<path d="M12 5v14M5 12h14"/>'),
    cerca: P('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'),
    matita: P('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>'),
    cestino: P('<path d="M4 7h16"/><path d="M10 11v6M14 11v6"/><path d="M6 7l1 13h10l1-13"/><path d="M9 7V4h6v3"/>'),
    chiudi: P('<path d="M6 6l12 12M18 6 6 18"/>'),
    ok: P('<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>'),
    spunta: P('<path d="m5 12 5 5 9-10"/>'),
    errore: P('<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5v.5"/>'),
    info: P('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>'),
    lampadina: P('<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>'),
    avanti: P('<path d="M5 12h14M13 6l6 6-6 6"/>'),
    indietro: P('<path d="M19 12H5M11 6l-6 6 6 6"/>'),
    cuscino: P('<path d="M5 6c4-2 10-2 14 0 1.5 4 1.5 8 0 12-4 2-10 2-14 0-1.5-4-1.5-8 0-12z"/><path d="M9 12h.01M15 12h.01"/>'),
    tenda: P('<path d="M3 4h18"/><path d="M5 4c0 6 1 12 3 16"/><path d="M9 4c0 6 0 12 1 16"/><path d="M19 4c0 6-1 12-3 16"/><path d="M15 4c0 6 0 12-1 16"/>'),
    altro: P('<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><path d="M16.5 13v7M13 16.5h7"/>'),
    gruppi: P('<path d="M3 6h7v5H3zM14 6h7v5h-7zM3 15h7v4H3z"/><path d="M14 15h7v4h-7z"/>'),
    euro: P('<path d="M17 6.5A7 7 0 1 0 17 17.5"/><path d="M4 10h9M4 14h9"/>'),
    documento: P('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="m9 15 2 2 4-4"/>'),
    word: P('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="m8 12 1.5 5 2.5-4 2.5 4 1.5-5"/>'),
    bandiera: P('<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>'),
    dati: P('<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6"/><path d="M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6"/>'),
    esci: P('<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="M10 17l-5-5 5-5M5 12h11"/>'),
    cartella: P('<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>'),
    apri: P('<path d="M14 4h6v6"/><path d="M20 4 10 14"/><path d="M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/>'),
    taglio: P('<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.1 15.9M14.5 14.5 20 20M8.1 8.1 12 12"/>'),
    importa: P('<path d="M12 3v12M7 10l5 5 5-5"/><path d="M5 21h14"/>'),
    lucchetto: P('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'),
    utente: P('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
    calcolo: P('<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 11h2M12 11h2M16 11h0M8 15h2M12 15h2M8 18h2M12 18h4"/>'),
    salva: P('<path d="M5 3h11l3 3v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M7 3v5h8V3M7 21v-7h10v7"/>'),
    stato: P('<path d="M4 12h4l3-8 4 16 3-8h2"/>'),
    statistiche: P('<path d="M4 20V4"/><path d="M4 20h16"/><path d="M8 16v-4M12 16V8M16 16v-6M20 16V6"/>'),
    calendario: P('<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="M8 14h2M14 14h2M8 17h2"/>'),
    telefono: P('<path d="M5 4h3.5l1.5 4-2 1.5a11 11 0 0 0 6.5 6.5l1.5-2 4 1.5V19a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>'),
    luogo: P('<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>'),
    occhio: P('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  };

  // ------------------------------------------------------------ notifiche
  function avviso(testo, tipo, opzioni) {
    tipo = tipo || "ok";
    const o = opzioni || {};
    const box = document.getElementById("notifiche");
    const el = document.createElement("div");
    el.className = "notifica " + tipo;
    const icona = tipo === "errore" ? I.errore : tipo === "info" ? I.info : I.ok;
    el.innerHTML = `<div class="ic">${icona}</div><div class="tx">${o.titolo ? `<b>${U.esc(o.titolo)}</b>` : ""}${U.esc(testo)}
      ${o.perche ? `<div class="perche"><b>Perché:</b> ${U.esc(o.perche)}</div>` : ""}${o.come ? `<div class="come"><b>Cosa fare:</b> ${U.esc(o.come)}</div>` : ""}<div class="azn"></div></div>
      <button class="icona-btn" title="Chiudi">${I.chiudi}</button>`;
    (o.azioni || []).forEach(a => {
      const b = document.createElement("button");
      b.className = "btn picc" + (a.pri ? " pri" : "");
      b.innerHTML = (a.icona ? I[a.icona] : "") + U.esc(a.testo);
      b.onclick = () => { a.fai(); if (!a.resta) chiudi(); };
      el.querySelector(".azn").appendChild(b);
    });
    if (!(o.azioni || []).length) el.querySelector(".azn").remove();
    const chiudi = () => { el.style.opacity = "0"; el.style.transition = "opacity .2s"; setTimeout(() => el.remove(), 200); };
    el.querySelector(".icona-btn").onclick = chiudi;
    box.appendChild(el);
    const durata = o.durata || (tipo === "errore" ? (o.perche ? 14000 : 8000) : (o.azioni ? 12000 : 3800));
    // al massimo 4 notifiche insieme
    const tutte = box.querySelectorAll(".notifica");
    if (tutte.length > 4) tutte[0].remove();
    setTimeout(chiudi, durata);
    return el;
  }

  // ------------------------------------------------------------ finestre
  function modale({ titolo, sotto, corpo, piede, classe, onChiudi, chiudibile = true }) {
    const velo = document.createElement("div");
    velo.className = "velo";
    velo.innerHTML = `<div class="modale ${classe || ""}">
        <div class="mt"><div><h2>${titolo || ""}</h2>${sotto ? `<div class="sotto">${sotto}</div>` : ""}</div>
        ${chiudibile ? `<button class="icona-btn chiudi" title="Chiudi (Esc)">${I.chiudi}</button>` : ""}</div>
        <div class="mc"></div>
        <div class="mp"></div></div>`;
    const m = velo.querySelector(".modale");
    const mc = velo.querySelector(".mc");
    const mp = velo.querySelector(".mp");
    if (typeof corpo === "string") mc.innerHTML = corpo; else if (corpo) mc.appendChild(corpo);
    if (typeof piede === "string") mp.innerHTML = piede; else if (piede) mp.appendChild(piede); else mp.remove();
    const tasti = e => {
      // chiude solo la finestra in primo piano
      const tutte = document.querySelectorAll(".velo");
      if (e.key === "Escape" && chiudibile && tutte[tutte.length - 1] === velo) { e.stopPropagation(); chiudi(); }
    };
    function chiudi() {
      document.removeEventListener("keydown", tasti);
      velo.remove();
      if (onChiudi) onChiudi();
    }
    if (chiudibile) velo.querySelector(".chiudi").onclick = chiudi;
    velo.addEventListener("mousedown", e => { if (e.target === velo && chiudibile) chiudi(); });
    document.addEventListener("keydown", tasti);
    document.body.appendChild(velo);
    const primo = mc.querySelector("input:not([readonly]):not([type=checkbox]), select, textarea");
    if (primo) setTimeout(() => primo.focus(), 60);
    return { velo, modale: m, corpo: mc, piede: mp, chiudi, titolo: velo.querySelector(".mt") };
  }

  function conferma(testo, { titolo = "Sei sicuro?", ok = "Conferma", pericolo = false, sotto } = {}) {
    return new Promise(risolvi => {
      let fatto = false;
      const m = modale({
        titolo, classe: "stretta", sotto,
        corpo: `<p style="margin:0;line-height:1.55;color:var(--muted)">${testo}</p>`,
        piede: `<button class="btn ghost" data-no>Annulla</button><button class="btn ${pericolo ? "rosso" : "pri"}" data-si>${U.esc(ok)}</button>`,
        onChiudi: () => { if (!fatto) risolvi(false); }
      });
      m.piede.querySelector("[data-no]").onclick = () => m.chiudi();
      m.piede.querySelector("[data-si]").onclick = () => { fatto = true; m.chiudi(); risolvi(true); };
      setTimeout(() => m.piede.querySelector("[data-si]").focus(), 50);
    });
  }

  // finestra con campi: campi = [{id, etichetta, valore, tipo:'text'|'num', obbligatorio, aiuto}]
  function chiedi({ titolo, sotto, campi, ok = "Salva", larghezza = "stretta" }) {
    return new Promise(risolvi => {
      let fatto = false;
      const corpo = `<div class="riga-campi">${campi.map(c => `
        <div class="campo"><label>${U.esc(c.etichetta)}${c.obbligatorio ? ' <span class="obbl">*</span>' : ""}</label>
          ${c.opzioni ? `<select class="in" data-k="${c.id}">${c.opzioni.map(o => `<option value="${U.esc(o.v)}" ${String(o.v) === String(c.valore) ? "selected" : ""}>${U.esc(o.t)}</option>`).join("")}</select>`
          : `<input class="in ${c.tipo === "num" ? "num" : ""}" ${c.tipo === "password" ? 'type="password" autocomplete="off"' : ""} data-k="${c.id}" value="${U.esc(c.valore || "")}" placeholder="${U.esc(c.segnaposto || "")}" ${c.maxlength ? `maxlength="${c.maxlength}"` : ""}>`}
          ${c.aiuto ? `<div class="aiuto">${U.esc(c.aiuto)}</div>` : ""}</div>`).join("")}</div>`;
      const m = modale({
        titolo, sotto, classe: larghezza, corpo,
        piede: `<button class="btn ghost" data-no>Annulla</button><button class="btn pri" data-si>${I.spunta}${U.esc(ok)}</button>`,
        onChiudi: () => { if (!fatto) risolvi(null); }
      });
      m.corpo.querySelectorAll("input.num").forEach(el => U.mascheraNumero(el));
      const invia = () => {
        const out = {};
        let mancano = false;
        campi.forEach(c => {
          const el = m.corpo.querySelector(`[data-k="${c.id}"]`);
          out[c.id] = el.value.trim();
          el.classList.toggle("errore", c.obbligatorio && !out[c.id]);
          if (c.obbligatorio && !out[c.id]) mancano = true;
        });
        if (mancano) {
          const nomi = campi.filter(c => c.obbligatorio && !out[c.id]).map(c => "«" + c.etichetta + "»").join(", ");
          avviso("", "errore", { titolo: "Mancano dei dati", perche: "Senza " + nomi + " non si può continuare.", come: "Compila i campi evidenziati in rosso." });
          return;
        }
        fatto = true; m.chiudi(); risolvi(out);
      };
      m.piede.querySelector("[data-no]").onclick = () => m.chiudi();
      m.piede.querySelector("[data-si]").onclick = invia;
      m.corpo.addEventListener("keydown", e => { if (e.key === "Enter") invia(); });
    });
  }

  // tabella semplice (usata per lo schema di taglio del calcolo cuscini)
  function tabellaSemplice(intestazioni, righe) {
    return `<div class="tab-wrap"><table class="tab"><thead><tr>${intestazioni.map(h => `<th>${U.esc(h)}</th>`).join("")}</tr></thead>
      <tbody>${righe.map(r => `<tr>${r.map(v => `<td class="${typeof v === "number" ? "n" : ""}">${U.esc(typeof v === "number" ? U.formatItaliano(v) : v)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  }

  function attesa(testo) {
    const v = document.createElement("div");
    v.className = "velo";
    v.style.zIndex = 55;
    v.innerHTML = `<div style="text-align:center"><div class="spinner"></div><div class="muto mt14">${U.esc(testo || "Attendere...")}</div></div>`;
    document.body.appendChild(v);
    return () => v.remove();
  }

  window.UI = { I, avviso, modale, conferma, chiedi, tabellaSemplice, attesa };
})();
