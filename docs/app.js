// Página interativa com duas abas:
//   1. Rede de cabo: Kruskal (com union-find) sobre o grafo de distâncias pelas ruas.
//   2. Duelo Dijkstra x A*: os dois algoritmos rodando no navegador sobre o grafo de ruas.
// Os dados vêm de dados.json, gerado pelo notebook (seção 8):
//   pontos  : [{id, nome, lat, lon, no}]   (no = id do nó de rua do ponto)
//   nos     : {idDoNo: [lat, lon]}         (só os nós usados nos caminhos)
//   trechos : {"u-v": metros}              (cada trecho de rua usado, com u < v)
//   grafo   : {ids, lat, lon, arestas: [[a, b, metros]]}   (a e b são índices em ids)
//   pares   : [{i, j, d, caminho}]         (i < j; d em metros; caminho = lista de ids de nós)
(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const FUNDO = {
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}",
    opcoes: { attribution: "Tiles © Esri · Dados © OpenStreetMap", maxZoom: 16 },
  };
  const cor = (nome) => getComputedStyle(document.documentElement).getPropertyValue(nome).trim();

  // ---------- Kruskal ----------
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

  // ---------- Dijkstra e A* ----------
  // Fila de prioridade (heap binário). Cada item é [f, desempate, nó]; o desempate pelo id do nó
  // deixa a ordem de visita igual à do notebook.
  const compara = (x, y) => x[0] - y[0] || x[1] - y[1];
  class FilaMinima {
    constructor() { this.a = []; }
    get tamanho() { return this.a.length; }
    inserir(f, desempate, no) {
      const a = this.a;
      a.push([f, desempate, no]);
      let i = a.length - 1;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (compara(a[p], a[i]) <= 0) break;
        [a[p], a[i]] = [a[i], a[p]];
        i = p;
      }
    }
    remover() {
      const a = this.a, topo = a[0], ultimo = a.pop();
      if (a.length) {
        a[0] = ultimo;
        let i = 0;
        for (;;) {
          const l = 2 * i + 1, r = l + 1;
          let m = i;
          if (l < a.length && compara(a[l], a[m]) < 0) m = l;
          if (r < a.length && compara(a[r], a[m]) < 0) m = r;
          if (m === i) break;
          [a[m], a[i]] = [a[i], a[m]];
          i = m;
        }
      }
      return topo;
    }
  }

  // peso = 0: Dijkstra (heurística zero). peso = 1: A* clássico, com a linha reta até o destino
  // como heurística (admissível: a rua nunca é mais curta que a reta). peso > 1: A* ponderado,
  // que visita menos nós mas pode devolver uma rota mais longa que a ótima.
  function buscar(g, origem, destino, peso) {
    const h = new Float64Array(g.n);
    if (peso > 0) {
      for (let u = 0; u < g.n; u++) h[u] = peso * haversine(g.lat[u], g.lon[u], g.lat[destino], g.lon[destino]);
    }
    const custo = new Float64Array(g.n).fill(Infinity);
    const pai = new Int32Array(g.n).fill(-1);
    const fechado = new Uint8Array(g.n);
    const ordem = [];
    const fila = new FilaMinima();
    custo[origem] = 0;
    fila.inserir(h[origem], g.ids[origem], origem);
    while (fila.tamanho) {
      const u = fila.remover()[2];
      if (fechado[u]) continue;
      fechado[u] = 1;
      ordem.push(u);
      if (u === destino) break;
      for (const [v, w] of g.adj[u]) {
        const novo = custo[u] + w;
        if (novo < custo[v]) {
          custo[v] = novo;
          pai[v] = u;
          fila.inserir(novo + h[v], g.ids[v], v);
        }
      }
    }
    const achou = fechado[destino] === 1;
    const caminho = [];
    if (achou) for (let u = destino; u !== -1; u = pai[u]) caminho.push(u);
    caminho.reverse();
    return { ordem, dist: achou ? custo[destino] : Infinity, caminho, achou };
  }

  function montarGrafo(gd) {
    const n = gd.ids.length;
    const adj = Array.from({ length: n }, () => []);
    for (const [a, b, w] of gd.arestas) { adj[a].push([b, w]); adj[b].push([a, w]); }
    const idx = new Map(gd.ids.map((id, k) => [id, k]));
    return { n, ids: gd.ids, lat: gd.lat, lon: gd.lon, adj, idx };
  }

  // ---------- estado ----------
  let dados = null;
  let grafo = null;            // grafo de ruas (null se o dados.json for antigo)
  let pontoPorNo = new Map();  // índice do nó de rua -> ponto
  let mapa = null;
  let modo = "kruskal";
  const marcadores = new Map();
  let camadaRede = null, camadaTeste = null, camadaReta = null;
  let camadaVisitados = null, camadaRotaDuelo = null, camadaPinos = null;
  let rendCinza = null, rendVerde = null;
  const selecionados = new Set();
  const paresPorChave = new Map();
  const pontosPorId = new Map();

  const exec = {
    log: [], retaLog: [], pos: 0, timer: null, preparado: false,
    aceitas: 0, soma: 0, trechos: new Set(), uniao: 0, somaReta: 0, total: 0,
  };
  const duelo = { origem: null, destino: null, dj: null, as: null, pos: 0, timer: null, rotaDj: false, rotaAs: false };
  const LOTES = [1, 2, 3, 5, 8, 12, 18, 26, 38, 60]; // nós revelados por quadro, conforme a velocidade

  const fmtM = (m) => Math.round(m).toLocaleString("pt-BR") + " m";
  const fmtPct = (x) => x.toFixed(1).replace(".", ",") + "%";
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

    if (dados.grafo && dados.pontos.every((p) => p.no !== undefined)) {
      grafo = montarGrafo(dados.grafo);
      for (const p of dados.pontos) {
        const k = grafo.idx.get(p.no);
        if (k !== undefined) pontoPorNo.set(k, p);
      }
    } else {
      $("aba-duelo").disabled = true;
      $("aba-duelo").title = "Gere o dados.json de novo com o notebook atualizado (seção 8): ele precisa do grafo de ruas.";
    }

    mapa = L.map("mapa", { zoomControl: true });
    L.tileLayer(FUNDO.url, FUNDO.opcoes).addTo(mapa);

    // nós visitados ficam num painel abaixo das linhas e dos pontos, e não bloqueiam o clique
    const painel = mapa.createPane("visitados");
    painel.style.zIndex = 395;
    painel.style.pointerEvents = "none";
    rendCinza = L.canvas({ pane: "visitados" }).addTo(mapa);
    rendVerde = L.canvas({ pane: "visitados" }).addTo(mapa); // criado depois: desenha por cima do cinza

    camadaReta = L.layerGroup().addTo(mapa);
    camadaRede = L.layerGroup().addTo(mapa);
    camadaTeste = L.layerGroup().addTo(mapa);
    camadaVisitados = L.layerGroup();
    camadaRotaDuelo = L.layerGroup();
    camadaPinos = L.layerGroup();

    const limites = L.latLngBounds(dados.pontos.map((p) => [p.lat, p.lon]));
    mapa.fitBounds(limites.pad(0.15));

    for (const p of dados.pontos) {
      const nome = document.createElement("span");
      nome.textContent = `${p.id}: ${p.nome}`;
      const m = L.circleMarker([p.lat, p.lon], { radius: 8, weight: 2, bubblingMouseEvents: false }).bindTooltip(nome);
      m.on("click", () => {
        if (modo === "kruskal") alternar(p.id);
        else if (grafo && grafo.idx.has(p.no)) escolherNo(grafo.idx.get(p.no));
      });
      m.addTo(mapa);
      marcadores.set(p.id, m);
      selecionados.add(p.id);
    }
    mapa.on("click", (e) => {
      if (modo === "duelo" && grafo) escolherNo(noMaisProximo(e.latlng.lat, e.latlng.lng));
    });
    ligarControles();
    preparar();
  }

  // ---------- abas ----------
  function trocarModo(novo) {
    if (novo === modo) return;
    parar();
    pararDuelo();
    modo = novo;
    $("aba-kruskal").setAttribute("aria-selected", String(novo === "kruskal"));
    $("aba-duelo").setAttribute("aria-selected", String(novo === "duelo"));
    $("painel-kruskal").hidden = novo !== "kruskal";
    $("painel-duelo").hidden = novo !== "duelo";
    if (novo === "duelo") {
      for (const c of [camadaReta, camadaRede, camadaTeste]) mapa.removeLayer(c);
      for (const c of [camadaVisitados, camadaRotaDuelo, camadaPinos]) c.addTo(mapa);
      pintarMarcadores();
      atualizarDuelo();
    } else {
      for (const c of [camadaVisitados, camadaRotaDuelo, camadaPinos]) mapa.removeLayer(c);
      for (const c of [camadaReta, camadaRede, camadaTeste]) c.addTo(mapa);
      preparar();
    }
  }

  // ---------- seleção (Kruskal) ----------
  function pintarMarcadores() {
    if (modo === "duelo") {
      for (const m of marcadores.values()) {
        m.setRadius(5);
        m.setStyle({ color: "#ffffff", weight: 1, fillColor: cor("--g2"), fillOpacity: 0.55 });
      }
      return;
    }
    for (const [id, m] of marcadores) {
      const sel = selecionados.has(id);
      m.setRadius(8);
      m.setStyle({
        color: sel ? cor("--ponto-borda") : cor("--cinza"),
        weight: 2,
        fillColor: sel ? cor("--ponto") : cor("--cinza"),
        fillOpacity: sel ? 0.95 : 0.35,
      });
      if (sel) m.bringToFront();
    }
    $("sel-info").textContent = `${selecionados.size} de ${marcadores.size} marcados.`;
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

  // ---------- execução (Kruskal) ----------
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

  // ---------- interface (Kruskal) ----------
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

  // ---------- duelo Dijkstra x A* ----------
  function noMaisProximo(lat, lon) {
    const c = Math.cos(lat * Math.PI / 180);
    let melhor = 0, menor = Infinity;
    for (let k = 0; k < grafo.n; k++) {
      const dx = (grafo.lon[k] - lon) * c, dy = grafo.lat[k] - lat;
      const d = dx * dx + dy * dy;
      if (d < menor) { menor = d; melhor = k; }
    }
    return melhor;
  }

  const descreverNo = (k) => {
    const p = pontoPorNo.get(k);
    return p ? `${p.id}: ${p.nome}` : "ponto na rua";
  };

  function pararDuelo() {
    if (duelo.timer) { clearInterval(duelo.timer); duelo.timer = null; }
  }

  // apaga a animação e os resultados, mas mantém origem e destino
  function reiniciarDuelo() {
    pararDuelo();
    camadaVisitados.clearLayers();
    camadaRotaDuelo.clearLayers();
    duelo.dj = null; duelo.as = null; duelo.pos = 0; duelo.rotaDj = false; duelo.rotaAs = false;
  }

  function limparDuelo() {
    reiniciarDuelo();
    duelo.origem = null; duelo.destino = null;
    camadaPinos.clearLayers();
    atualizarDuelo();
  }

  function desenharPinos() {
    camadaPinos.clearLayers();
    for (const [k, letra] of [[duelo.origem, "A"], [duelo.destino, "B"]]) {
      if (k === null) continue;
      L.marker([grafo.lat[k], grafo.lon[k]], {
        icon: L.divIcon({ className: "pino-wrap", html: `<div class="pino">${letra}</div>`, iconSize: [26, 26], iconAnchor: [13, 13] }),
        interactive: false, keyboard: false,
      }).addTo(camadaPinos);
    }
  }

  function escolherNo(k) {
    if (duelo.origem === null || duelo.destino !== null) {
      reiniciarDuelo();
      duelo.origem = k; duelo.destino = null;
    } else if (k !== duelo.origem) {
      duelo.destino = k;
    } else {
      return;
    }
    desenharPinos();
    if (duelo.destino !== null) iniciarDuelo();
    atualizarDuelo();
  }

  function sortearPar() {
    const nos = [...pontoPorNo.keys()];
    if (nos.length < 2) return;
    const a = nos[Math.floor(Math.random() * nos.length)];
    let b = a;
    while (b === a) b = nos[Math.floor(Math.random() * nos.length)];
    reiniciarDuelo();
    duelo.origem = a; duelo.destino = b;
    desenharPinos();
    iniciarDuelo();
    atualizarDuelo();
  }

  // roda as duas buscas por inteiro e depois revela os nós visitados aos poucos
  function iniciarDuelo() {
    reiniciarDuelo();
    const peso = Number($("in-peso").value);
    duelo.dj = buscar(grafo, duelo.origem, duelo.destino, 0);
    duelo.as = buscar(grafo, duelo.origem, duelo.destino, peso);
    duelo.pos = 0;
    atualizarMetricasDuelo();
    duelo.timer = setInterval(quadroDuelo, 40);
  }

  function pontoVisitado(k, renderer, corPreench, raio, opac) {
    L.circleMarker([grafo.lat[k], grafo.lon[k]], {
      renderer, radius: raio, stroke: false, fillColor: corPreench, fillOpacity: opac, interactive: false,
    }).addTo(camadaVisitados);
  }

  function desenharRota(qual) {
    const busca = qual === "dj" ? duelo.dj : duelo.as;
    if (!busca.achou) return;
    const coords = busca.caminho.map((k) => [grafo.lat[k], grafo.lon[k]]);
    const estilo = qual === "dj"
      ? { color: cor("--g1"), weight: 9, opacity: 0.3 }
      : { color: cor("--verde"), weight: 4, opacity: 0.95 };
    L.polyline(coords, { ...estilo, interactive: false }).addTo(camadaRotaDuelo);
  }

  function quadroDuelo() {
    const lote = LOTES[Number($("in-vel-duelo").value) - 1];
    const fim = Math.max(duelo.dj.ordem.length, duelo.as.ordem.length);
    const ate = Math.min(duelo.pos + lote, fim);
    for (let k = duelo.pos; k < ate; k++) {
      if (k < duelo.dj.ordem.length) pontoVisitado(duelo.dj.ordem[k], rendCinza, "#8b9690", 4, 0.55);
      if (k < duelo.as.ordem.length) pontoVisitado(duelo.as.ordem[k], rendVerde, cor("--g2"), 2.6, 0.95);
    }
    duelo.pos = ate;
    if (!duelo.rotaAs && duelo.pos >= duelo.as.ordem.length) { duelo.rotaAs = true; desenharRota("as"); }
    if (!duelo.rotaDj && duelo.pos >= duelo.dj.ordem.length) { duelo.rotaDj = true; desenharRota("dj"); }
    atualizarMetricasDuelo();
    if (duelo.pos >= fim) { pararDuelo(); atualizarDuelo(); }
  }

  function atualizarMetricasDuelo() {
    const d = duelo.dj, a = duelo.as;
    if (!d) {
      for (const id of ["d-dj-nos", "d-dj-dist", "d-as-nos", "d-as-dist", "d-econ", "d-rota"]) $(id).textContent = "–";
      return;
    }
    const djFim = duelo.pos >= d.ordem.length, asFim = duelo.pos >= a.ordem.length;
    $("d-dj-nos").textContent = String(Math.min(duelo.pos, d.ordem.length));
    $("d-as-nos").textContent = String(Math.min(duelo.pos, a.ordem.length));
    $("d-dj-dist").textContent = djFim ? (d.achou ? fmtM(d.dist) : "sem rota") : "–";
    $("d-as-dist").textContent = asFim ? (a.achou ? fmtM(a.dist) : "sem rota") : "–";
    if (djFim && asFim && d.achou && a.achou) {
      $("d-econ").textContent = fmtPct(100 * (1 - a.ordem.length / d.ordem.length));
      const dif = a.dist / d.dist - 1;
      $("d-rota").textContent = Math.abs(dif) < 1e-9 ? "igual (a mais curta)" : "+" + fmtPct(100 * dif) + " mais longa";
    } else {
      $("d-econ").textContent = "–";
      $("d-rota").textContent = "–";
    }
  }

  function atualizarDuelo() {
    let texto = "Escolha a origem no mapa.";
    if (duelo.origem !== null && duelo.destino === null) texto = `A: ${descreverNo(duelo.origem)}. Escolha o destino.`;
    if (duelo.origem !== null && duelo.destino !== null) texto = `A: ${descreverNo(duelo.origem)} → B: ${descreverNo(duelo.destino)}`;
    $("d-status").textContent = texto;
    $("btn-d-repetir").disabled = duelo.origem === null || duelo.destino === null;
    atualizarMetricasDuelo();
  }

  // ---------- controles ----------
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

    $("aba-kruskal").onclick = () => trocarModo("kruskal");
    $("aba-duelo").onclick = () => { if (grafo) trocarModo("duelo"); };
    $("btn-d-sortear").onclick = sortearPar;
    $("btn-d-limpar").onclick = limparDuelo;
    $("btn-d-repetir").onclick = () => { if (duelo.origem !== null && duelo.destino !== null) iniciarDuelo(); };
    $("in-peso").oninput = () => {
      $("out-peso").textContent = Number($("in-peso").value).toFixed(1).replace(".", ",");
      if (duelo.origem !== null && duelo.destino !== null) iniciarDuelo();
    };
  }

  iniciar();
})();
