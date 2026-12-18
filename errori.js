/*
 * Diagnosi degli errori: per ogni problema dice COSA non va, PERCHE' e COSA FARE.
 * Non modifica i calcoli: controlla i dati che vengono dati al motore di calcolo
 * originale e spiega i casi in cui il risultato sarebbe zero o non valido.
 */
(function () {
  const f = v => (v === null || v === undefined || isNaN(Number(v))) ? "—" : U.formatItaliano(Number(v)).replace(/,00$/, "");
  const ok = v => typeof v === "number" ? isFinite(v) && v > 0 : Number(String(v).replace(",", ".")) > 0;

  // ---------------------------------------------------------------- articolo
  function articolo(a, tipologia) {
    const p = [];
    if (!a || tipologia === "altro") return p;
    if (!(Number(a.larghezza) > 0)) {
      p.push({
        campo: null, grave: true,
        titolo: "Manca la larghezza del rotolo",
        perche: `L'articolo ${a.codice_articolo} non ha la larghezza (o altezza) del rotolo: senza questo dato non si può sapere quanti pezzi stanno nel tessuto.`,
        come: "Vai in Articoli e listini, apri l'articolo e inserisci la larghezza del rotolo in cm. Se non è un tessuto, aggiungilo come “Altro”."
      });
    }
    return p;
  }

  // ---------------------------------------------------------------- tende
  // d = dati dati al motore (stessa forma di calcoloT), r = risultato (facoltativo)
  function tenda(d, r) {
    const p = [];
    if (!d) return p;
    const tipo = d.Tipo || "";
    if (!(d.Larghezza > 0)) {
      p.push({ campo: "larghezza", titolo: "Larghezza del sistema mancante",
        perche: "Serve la larghezza del binario o del bastone: da lì si calcola quanto tessuto serve in larghezza.",
        come: "Scrivi la larghezza del sistema in centimetri (es. 220)." });
      return p;
    }
    if (!(d.Lunghezza > 0)) {
      p.push({ campo: "altezza", titolo: "Altezza della tenda mancante",
        perche: "Senza l'altezza finita non si sa quanto deve essere lungo ogni telo.",
        come: "Scrivi l'altezza finita della tenda in centimetri." });
      return p;
    }
    // stesso controllo del motore originale (calcoloT): altezza + orli confrontata con il rotolo
    const sup = Number(d.Cucitura_sup) || 0, inf = Number(d.Cucitura_inf) || 0;
    const somma = d.Lunghezza + sup + inf;
    let usata = somma;
    const rv = Number(String(d.RapportoVe).replace(",", "."));
    if (rv > 0 && d.FlagRapportoV === "Si") usata = rv * Math.ceil(somma / rv);
    if (Number(d.Dimensione) > 0 && Number(d.Dimensione) < usata && d.Verso === "Lati") {
      // tessuto a teli: il calcolo tende originale considera sempre il tessuto "in altezza"
      p.push({ campo: ["altezza"], grave: true,
        titolo: "Tessuto a teli: il calcolo tende non lo gestisce",
        perche: `Questo tessuto ha le cimose ai lati (si lavora a teli verticali, rotolo da ${f(d.Dimensione)} cm). Il calcolo delle tende del programma è pensato per tessuti “in altezza” (cimose sopra-sotto), dove l'altezza della tenda (${f(usata)} cm con gli orli) deve stare nel rotolo: per questo dà zero.`,
        come: "Scrivi a mano il tessuto da utilizzare (numero di teli × lunghezza del telo), oppure scegli un tessuto in altezza." });
    } else if (Number(d.Dimensione) > 0 && Number(d.Dimensione) < usata) {
      p.push({ campo: ["altezza", "cucitura_sup", "cucitura_inf"], grave: true,
        titolo: "La tenda è più alta del tessuto",
        perche: `Altezza ${f(d.Lunghezza)} + orlo superiore ${f(sup)} + orlo inferiore ${f(inf)} = ${f(somma)} cm` +
          (usata !== somma ? `, che diventano ${f(usata)} cm per rispettare il rapporto verticale di ${f(rv)} cm` : "") +
          `. Il rotolo di questo tessuto è alto solo ${f(d.Dimensione)} cm, quindi un telo non ci sta.`,
        come: `Riduci altezza o orli di almeno ${f(usata - d.Dimensione)} cm` +
          (usata !== somma ? ", oppure togli il rapporto verticale" : "") +
          `, oppure scegli un tessuto con il rotolo alto almeno ${f(usata)} cm.` });
    }
    if (tipo === "Pannello" && !(d.Vie > 0)) {
      p.push({ campo: "numerovie", titolo: "Numero di vie mancante",
        perche: "La tenda a pannello è divisa in vie (i teli che scorrono sul binario): senza il loro numero non si calcola la larghezza di ogni pannello.",
        come: "Scrivi quante vie ha il binario (es. 2, 3 o 4)." });
    }
    if (tipo === "Onde") {
      if (d.Passo !== "8") {
        p.push({ campo: "passo", grave: true, titolo: `Passo onda ${d.Passo || ""} non calcolabile`,
          perche: "Il calcolo del tessuto per le tende a onde è previsto solo con il passo 8: con passo 3 o 6 il risultato sarebbe zero.",
          come: "Scegli passo 8, oppure scrivi tu il tessuto da utilizzare nel riquadro a destra." });
      } else if (!["150", "175", "200", "225"].includes(String(d.ProfonditaOnda))) {
        p.push({ campo: "profonditaonda", grave: true, titolo: `Profondità onda ${d.ProfonditaOnda || ""} non calcolabile`,
          perche: "Il calcolo prevede solo le profondità 150, 175, 200 e 225: con le altre il tessuto verrebbe conteggiato solo per gli orli.",
          come: "Scegli una profondità tra 150, 175, 200 e 225, oppure scrivi tu il tessuto da utilizzare." });
      }
    }
    if (tipo === "Piega a sigaretta" || tipo === "Piega ribattuta") {
      if (!(d.Spaziotrapieghe > 0)) p.push({ campo: "spaziotrapieghe", grave: true, titolo: "Spazio tra le pieghe mancante",
        perche: "Il numero di pieghe si ottiene dividendo la larghezza per spazio + piega: con spazio zero il calcolo non dà un risultato.",
        come: "Scrivi lo spazio tra una piega e l'altra in cm (di solito 10)." });
      if (!(d.Ampiezzapiega > 0)) p.push({ campo: "ampiezzapiega", grave: true, titolo: "Ampiezza della piega mancante",
        perche: "Ogni piega consuma tessuto: con ampiezza zero il calcolo non dà un risultato.",
        come: "Scrivi l'ampiezza della piega in cm (di solito 3 per la sigaretta, 8 per la ribattuta)." });
    }
    if ((tipo === "Arricciata" || tipo === "Vetrage arricciato") && !(d.RapportoArricciatura > 0)) {
      p.push({ campo: "rapportoarricciatura", grave: true, titolo: "Rapporto di arricciatura mancante",
        perche: "Il rapporto dice quanto tessuto serve rispetto alla larghezza (es. 1,80 = l'80% in più per l'arricciatura): con zero verrebbero contati solo gli orli.",
        come: "Scrivi il rapporto di arricciatura (di solito 1,80; per i vetrage 1,50)." });
    }
    if (r && !p.some(x => x.grave) && !(Number(r.totale) > 0)) {
      p.push({ campo: null, titolo: "Il calcolo ha dato zero",
        perche: "Con questi dati il calcolo originale non trova una soluzione valida.",
        come: "Ricontrolla misure e orli, oppure scrivi tu il tessuto da utilizzare." });
    }
    return p;
  }

  // ---------------------------------------------------------------- cuscini
  function cuscino(d, r, moll, conMollettone) {
    const p = [];
    if (!d) return p;
    if (!(d.Larghezza > 0)) p.push({ campo: "larghezza", titolo: "Larghezza del cuscino mancante", perche: "Serve per calcolare la dimensione dei pezzi da tagliare.", come: "Scrivi la larghezza del cuscino in cm." });
    if (!(d.Lunghezza > 0)) p.push({ campo: "altezza", titolo: "Profondità del cuscino mancante", perche: "Serve per calcolare la dimensione dei pezzi da tagliare.", come: "Scrivi la profondità del cuscino in cm." });
    if (p.length) return p;
    if (r && !(Number(r.totale) > 0)) {
      p.push({ campo: null, grave: true, titolo: "Il calcolo del tessuto ha dato zero",
        perche: "Con queste misure il calcolo originale non riesce a disporre i pezzi sul tessuto.",
        come: "Controlla larghezza, profondità, spessore e cuciture, oppure scrivi tu il tessuto da utilizzare." });
    }
    if (conMollettone && (!moll || typeof moll !== "object" || !(Number(moll.Larghezza) > 0))) {
      p.push({ campo: "flagMollettone", titolo: "Il mollettone non si può calcolare",
        perche: `Il pezzo di mollettone (larghezza ${f(d.Larghezza)}, profondità ${f(d.Lunghezza)}, spessore ${f(d.Spessore)} cm) non entra nella larghezza del rotolo di ${f(d.Dimensione)} cm.`,
        come: "Controlla le misure; se il cuscino è davvero così grande calcola il mollettone a parte e scegli “No”." });
    }
    return p;
  }

  // ---------------------------------------------------------------- notifiche (senza ripetizioni)
  const ultimi = {};
  function mostra(problemi) {
    (problemi || []).forEach(pb => {
      const ora = Date.now();
      if (ultimi[pb.titolo] && ora - ultimi[pb.titolo] < 8000) return;
      ultimi[pb.titolo] = ora;
      UI.avviso("", "errore", { titolo: pb.titolo, perche: pb.perche, come: pb.come });
    });
  }
  function dimentica() { Object.keys(ultimi).forEach(k => delete ultimi[k]); }

  // messaggi del motore originale -> spiegazione con i numeri veri
  function daMotore(testo) {
    const d = window.__ultimoInputTenda;
    const tutti = tenda(d);
    const t = (testo || "").toLowerCase();
    let scelti = [];
    if (t.includes("larghezza")) scelti = tutti.filter(x => x.campo === "larghezza");
    else if (t.includes("lunghezza")) scelti = tutti.filter(x => [].concat(x.campo || []).includes("altezza"));
    else if (t.includes("vie")) scelti = tutti.filter(x => x.campo === "numerovie");
    else if (t.includes("passo")) scelti = tutti.filter(x => x.campo === "passo");
    if (!scelti.length) scelti = [{ titolo: testo.replace(/!$/, ""), perche: "Il calcolo ha segnalato un dato non valido.", come: "Ricontrolla le misure inserite." }];
    mostra(scelti);
  }

  // ---------------------------------------------------------------- errori tecnici
  const CAMPI = {
    denominazione: "Nome / denominazione", codice_articolo: "Codice articolo", larghezza: "Larghezza", cimose: "Cimose",
    prezzo: "Prezzo", descrizione: "Descrizione", quantita: "Quantità", tipologia: "Tipologia", cliente_id: "Cliente",
    data_richiesta: "Data richiesta", stato: "Stato", codice: "Codice", altezza: "Altezza", tipo: "Tipo",
    fornitore_id: "Fornitore", articolo_id: "Articolo", sconto1: "Sconto 1", sconto2: "Sconto 2", rapporto_or: "Rapporto orizzontale", rapporto_ve: "Rapporto verticale"
  };
  function tecnico(azione, errore) {
    const msg = errore && (errore.message || errore.errore || errore) || "";
    try { window.pywebview.api.registra_errore_js(`${azione}: ${msg}`); } catch (e) { /* */ }
    UI.avviso("", "errore", {
      titolo: `Non è stato possibile ${azione}`,
      perche: String(msg) || "Il programma non ha ricevuto risposta.",
      come: "Controlla i dati e riprova. Il lavoro salvato prima non è perso. Se il problema si ripete, chiudi e riapri il programma (i dettagli sono in dati/registro_errori.txt)."
    });
  }
  function documento(errore) {
    const m = String(errore && errore.message || errore || "");
    let perche = "Durante la creazione del documento qualche dato non era nel formato atteso.";
    if (/null|undefined/i.test(m)) perche = "Alcune righe hanno dati mancanti: un articolo non più presente in archivio, una riga senza gruppo (passo 2 · Raggruppa) o misure vuote.";
    UI.avviso("", "errore", { titolo: "Il documento non è stato creato", perche: perche + ` (dettaglio tecnico: ${m})`,
      come: "Controlla le righe ai passi 2 e 3, poi riprova. Gli altri documenti non sono toccati." });
    try { window.pywebview.api.registra_errore_js("Documento: " + (errore && errore.stack || m)); } catch (e) { /* */ }
  }

  window.Diagnosi = { articolo, tenda, cuscino, mostra, daMotore, dimentica, tecnico, documento, CAMPI };
})();
