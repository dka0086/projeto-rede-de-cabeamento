// Página interativa: Kruskal (com union-find) sobre o grafo de distâncias pelas ruas.
// Os dados vêm de dados.json, gerado pelo notebook (seção 8):
//   pontos  : [{id, nome, lat, lon}]
//   nos     : {idDoNo: [lat, lon]}
//   trechos : {"u-v": metros}   (cada trecho de rua usado, com u < v)
//   pares   : [{i, j, d, caminho}] (i < j; d em metros; caminho = lista de ids de nós)
(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const FUNDO = {
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}",
    opcoes: { attribution: "Tiles © Esri · Dados © OpenStreetMap", maxZoom: 16 },
  };
  const cor = (nome) => getComputedStyle(document.documentElement).getPropertyValue(nome).trim();

  // ---------- algoritmos ----------
  class UnionFind {
    constructor(elementos) {
      this.pai = new Map();
      this.tam = new Map();
      for (const x of elementos) { this.pai.set(x, x); this.tam.set(x, 1); }
    }
    find(x) {
      while (this.pai.get(x) !== x) {
        this.pai.set(x, this.pai.get(this.pai.get(x))); // compressão de caminho
        x = this.pai.get(x);
      }
      return x;
    }
    union(a, b) {
      let ra = this.find(a), rb = this.find(b);
      if (ra === rb) return false; // já conectados: a aresta fecharia um ciclo
      if (this.tam.get(ra) < this.tam.get(rb)) [ra, rb] = [rb, ra];
      this.pai.set(rb, ra);
      this.tam.set(ra, this.tam.get(ra) + this.tam.get(rb));
      return true;
    }
  }

  // arestas: [{a, b, w}]. Devolve o registro de decisões, na ordem em que foram examinadas.
  function kruskal(ids, arestas) {
    const uf = new UnionFind(ids);
    const ordenadas = [...arestas].sort((x, y) => x.w - y.w || x.a - y.a || x.b - y.b);
    const log = [];
    let aceitas = 0;
    for (const e of ordenadas) {
      const ok = uf.union(e.a, e.b);
      log.push({ a: e.a, b: e.b, w: e.w, ok });
      if (ok && ++aceitas === ids.length - 1) break;
    }
    return log;
  }

  function haversine(lat1, lon1, lat2, lon2) {
    const R = 6371008.8, rad = Math.PI / 180;
    const dLat = (lat2 - lat1) * rad, dLon = (lon2 - lon1) * rad;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }

  // ---------- estado ----------
  let dados = null;
  let mapa = null;
  let marcadores = new Map();
  let camadaRede = null, camadaTeste = null, camadaReta = null;
  const selecionados = new Set();
  let paresPorChave = new Map();
  let pontosPorId = new Map();

  const exec = {
    log: [], retaLog: [], pos: 0, timer: null, preparado: false,
    aceitas: 0, soma: 0, trechos: new Set(), uniao: 0, somaReta: 0, total: 0,
  };

  const fmtM = (m) => Math.round(m).toLocaleString("pt-BR") + " m";
  const chavePar = (a, b) => `${Math.min(a, b)}-${Math.max(a, b)}`;

  // ---------- inicialização ----------
  function mostrarErro(msg) {
    const el = $("erro");
    el.textContent = msg;
    el.style.display = "block";
  }

  async function iniciar() {
    // procura o arquivo em data/ e na raiz de docs/; "no-cache" evita mostrar um dados.json antigo guardado pelo navegador
    let ultimoErro = "arquivo não encontrado";
    for (const url of ["data/dados.json", "dados.json"]) {
      try {
        const resp = await fetch(url, { cache: "no-cache" });
        if (!resp.ok) { ultimoErro = `${url}: HTTP ${resp.status}`; continue; }
        dados = await resp.json();
        break;
      } catch (e) {
        ultimoErro = `${url}: ${e.message}`;
      }
    }
    if (!dados) {
      mostrarErro("Não consegui carregar dados.json (" + ultimoErro + "). " +
        "Ele deve ficar em docs/data/ ou em docs/. Abra a página por um servidor (python -m http.server 8000 --directory docs), e não por duplo clique.");
      return;
    }
    for (const p of dados.pontos) pontosPorId.set(p.id, p);
    for (const par of dados.pares) paresPorChave.set(`${par.i}-${par.j}`, par);

    mapa = L.map("mapa", { zoomControl: true });
    L.tileLayer(FUNDO.url, FUNDO.opcoes).addTo(mapa);
    camadaReta = L.layerGroup().addTo(mapa);
    camadaRede = L.layerGroup().addTo(mapa);
    camadaTeste = L.layerGroup().addTo(mapa);

    const limites = L.latLngBounds(dados.pontos.map((p) => [p.lat, p.lon]));
    mapa.fitBounds(limites.pad(0.15));

    for (const p of dados.pontos) {
      const nome = document.createElement("span");
      nome.textContent = `${p.id}: ${p.nome}`;
      const m = L.circleMarker([p.lat, p.lon], { radius: 8, weight: 2 }).bindTooltip(nome);
      m.on("click", () => alternar(p.id));
      m.addTo(mapa);
      marcadores.set(p.id, m);
      selecionados.add(p.id);
    }
    ligarControles();
    preparar();
  }

  // ---------- seleção ----------
  function pintarMarcadores() {
    for (const [id, m] of marcadores) {
      const sel = selecionados.has(id);
      m.setStyle({
        color: sel ? cor("--ponto-borda") : cor("--cinza"),
        fillColor: sel ? cor("--ponto") : cor("--cinza"),
        fillOpacity: sel ? 0.95 : 0.35,
      });
      if (sel) m.bringToFront();
    }
    const n = selecionados.size;
    $("sel-info").textContent = `${n} de ${marcadores.size} marcados.`;
  }

  function alternar(id) {
    if (selecionados.has(id)) selecionados.delete(id); else selecionados.add(id);
    preparar();
  }

  function definirSelecao(ids) {
    selecionados.clear();
    for (const id of ids) selecionados.add(id);
    preparar();
  }

  // ---------- execução ----------
  function parar() {
    if (exec.timer) { clearInterval(exec.timer); exec.timer = null; }
    $("btn-rodar").textContent = "Executar";
  }

  // Calcula tudo para a seleção atual e zera a animação.
  function preparar() {
    parar();
    camadaRede.clearLayers();
    camadaTeste.clearLayers();
    camadaReta.clearLayers();
    $("log").replaceChildren();
    pintarMarcadores();

    const ids = [...selecionados].sort((a, b) => a - b);
    exec.preparado = ids.length >= 2;
    exec.log = []; exec.retaLog = []; exec.pos = 0;
    exec.aceitas = 0; exec.soma = 0; exec.trechos = new Set(); exec.uniao = 0; exec.somaReta = 0;
    exec.total = Math.max(ids.length - 1, 0);

    if (exec.preparado) {
      const arestas = [], arestasReta = [];
      for (let x = 0; x < ids.length; x++) {
        for (let y = x + 1; y < ids.length; y++) {
          const a = ids[x], b = ids[y];
          arestas.push({ a, b, w: paresPorChave.get(`${a}-${b}`).d });
          const pa = pontosPorId.get(a), pb = pontosPorId.get(b);
          arestasReta.push({ a, b, w: haversine(pa.lat, pa.lon, pb.lat, pb.lon) });
        }
      }
      exec.log = kruskal(ids, arestas);
      exec.retaLog = kruskal(ids, arestasReta);
      exec.somaReta = exec.retaLog.filter((e) => e.ok).reduce((s, e) => s + e.w, 0);
      desenharReta();
    }
    atualizarMetricas();
    atualizarBotoes();
  }

  function desenharReta() {
    camadaReta.clearLayers();
    if (!$("in-reta").checked) return;
    for (const e of exec.retaLog) {
      if (!e.ok) continue;
      const pa = pontosPorId.get(e.a), pb = pontosPorId.get(e.b);
      L.polyline([[pa.lat, pa.lon], [pb.lat, pb.lon]],
        { color: cor("--laranja"), weight: 2, dashArray: "6 6", opacity: 0.9 }).addTo(camadaReta);
    }
  }

  function coordsCaminho(par) {
    return par.caminho.map((no) => dados.nos[String(no)]);
  }

  // comprimento de um trecho de rua; usa dados.trechos e, se faltar, a distância em linha reta entre os nós
  function comprimentoTrecho(u, v) {
    const k = chavePar(u, v);
    if (dados.trechos && dados.trechos[k] !== undefined) return dados.trechos[k];
    const pu = dados.nos[String(u)], pv = dados.nos[String(v)];
    return haversine(pu[0], pu[1], pv[0], pv[1]);
  }

  function passo() {
    if (!exec.preparado || exec.pos >= exec.log.length) return false;
    const e = exec.log[exec.pos++];
    const par = paresPorChave.get(chavePar(e.a, e.b));
    const coords = coordsCaminho(par);

    camadaTeste.clearLayers();
    L.polyline(coords, {
      color: e.ok ? cor("--verde-vivo") : cor("--vermelho"),
      weight: e.ok ? 6 : 4, opacity: 0.95, dashArray: e.ok ? null : "2 8",
    }).addTo(camadaTeste);

    if (e.ok) {
      exec.aceitas++;
      exec.soma += e.w;
      for (let k = 0; k + 1 < par.caminho.length; k++) {
        const u = par.caminho[k], v = par.caminho[k + 1];
        const chave = chavePar(u, v);
        if (!exec.trechos.has(chave)) { exec.trechos.add(chave); exec.uniao += comprimentoTrecho(u, v); }
      }
      L.polyline(coords, { color: cor("--verde"), weight: 4, opacity: 0.85 }).addTo(camadaRede);
    }

    const li = document.createElement("li");
    const n = document.createElement("span"); n.className = "n"; n.textContent = "#" + exec.pos;
    const p = document.createElement("span"); p.className = "par"; p.textContent = `${e.a} – ${e.b} · ${fmtM(e.w)}`;
    const s = document.createElement("span"); s.className = e.ok ? "ok" : "no"; s.textContent = e.ok ? "aceita" : "ciclo";
    li.append(n, p, s);
    $("log").append(li);
    $("log").scrollTop = $("log").scrollHeight;

    const fim = exec.pos >= exec.log.length;
    if (fim) { parar(); camadaTeste.clearLayers(); }
    atualizarMetricas();
    atualizarBotoes();
    return !fim;
  }

  function alternarExecucao() {
    if (exec.timer) { parar(); atualizarBotoes(); return; }
    if (!exec.preparado) return;
    if (exec.pos >= exec.log.length) preparar();
    const atraso = 1000 / (Number($("in-vel").value) ** 1.6);
    $("btn-rodar").textContent = "Pausar";
    exec.timer = setInterval(() => { if (!passo()) parar(); }, Math.max(atraso, 15));
    atualizarBotoes();
  }

  // ---------- interface ----------
  function atualizarMetricas() {
    const fim = exec.preparado && exec.pos >= exec.log.length;
    $("m-aceitas").textContent = `${exec.aceitas} de ${exec.total}`;
    $("m-exam").textContent = `${exec.pos}`;
    $("m-soma").textContent = exec.pos ? fmtM(exec.soma) : "–";
    $("m-uniao").textContent = exec.pos ? fmtM(exec.uniao) : "–";
    $("m-reta").textContent = exec.preparado ? fmtM(exec.somaReta) : "–";
    $("m-razao").textContent = fim && exec.somaReta > 0 ? (exec.uniao / exec.somaReta).toFixed(2).replace(".", ",") + "×" : "–";
  }

  function atualizarBotoes() {
    const fim = exec.preparado && exec.pos >= exec.log.length;
    $("btn-rodar").disabled = !exec.preparado;
    $("btn-passo").disabled = !exec.preparado || fim || !!exec.timer;
    $("btn-reiniciar").disabled = !exec.preparado || (exec.pos === 0 && !exec.timer);
    if (!exec.preparado) $("sel-info").textContent += " Marque ao menos 2.";
  }

  function ligarControles() {
    $("btn-todos").onclick = () => definirSelecao(dados.pontos.map((p) => p.id));
    $("btn-limpar").onclick = () => definirSelecao([]);
    $("btn-sortear").onclick = () => {
      const n = Math.max(2, Math.min(dados.pontos.length, Number($("in-n").value) || 2));
      const ids = dados.pontos.map((p) => p.id);
      for (let i = ids.length - 1; i > 0; i--) { // embaralha (Fisher-Yates)
        const j = Math.floor(Math.random() * (i + 1));
        [ids[i], ids[j]] = [ids[j], ids[i]];
      }
      definirSelecao(ids.slice(0, n));
    };
    $("btn-rodar").onclick = alternarExecucao;
    $("btn-passo").onclick = () => passo();
    $("btn-reiniciar").onclick = () => preparar();
    $("in-reta").onchange = desenharReta;
    $("in-vel").oninput = () => { if (exec.timer) { parar(); alternarExecucao(); } };
    $("in-n").max = dados.pontos.length;
  }

  iniciar();
})();
