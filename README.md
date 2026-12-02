# Rede de cabeamento de custo mínimo em Lagoa Nova

> Projeto final de DCA3702 (Algoritmos e Estrutura de Dados II, UFRN).

**Página interativa** → `https://dka0086.github.io/projeto-rede-de-cabeamento/docs/index.html` **FALTA**
**Vídeo de apresentação (até 15 min)** → `https://youtu.be/LINK-DO-VIDEO` **FALTA**

<!-- Depois de tirar o print do mapa 3D, salve em docs/img/previa.png e remova as marcas de comentário:
![Árvore de cabeamento sobre os prédios de Lagoa Nova](docs/img/previa.png)
-->

## Equipe

| Nome completo | Matrícula | Participação no trabalho |
| --- | --- | --- |
| Getúlio Faria Segundo | 20230071870 | Notebook e Apresentação |
| Petrus César Nascimento Melo | 20260000752 | Apresentação |

## O problema

Uma operadora precisa levar cabeamento de internet a vários prédios de um bairro. O cabo só pode passar pelas ruas, e cada metro tem custo. Este projeto modela as vias de **Lagoa Nova (Natal/RN)** como um grafo e responde a três perguntas.

1. Qual é a rede de menor comprimento que conecta um conjunto de prédios, quando o cabo segue as ruas?
2. Quanto essa rede é mais cara que a rede ideal em linha reta, que não pode ser instalada?
3. Quanto trabalho o A\* economiza em relação ao Dijkstra para chegar à mesma distância?

> **Cenário de planejamento.** Os prédios e as ruas são reais (OpenStreetMap), mas a rede é hipotética: o projeto não afirma que existe uma obra ou demanda real de cabeamento em Lagoa Nova.

## O que a página permite

A página publicada em `docs/` roda inteira no navegador, sem servidor próprio. O Dijkstra é calculado antes, no notebook, e o Kruskal roda no navegador.

| Recurso | O que o visitante faz | Conteúdo da disciplina |
| --- | --- | --- |
| Seleção de prédios | Clica nos pontos do mapa para marcar ou desmarcar, ou usa Todos, Limpar e Sortear | Grafo completo de distâncias |
| Kruskal animado | Executa, pausa ou avança passo a passo, e vê cada ligação aceita (verde) ou descartada por fechar ciclo, com a velocidade ajustável | Kruskal com union-find |
| Custos | Acompanha a soma das ligações, o custo pelos trechos únicos e o número de ligações examinadas | Aproximação da árvore de Steiner |
| Rua x linha reta | Liga a exibição da rede em linha reta e vê a razão entre os custos | Efeito das restrições |

## Resultados

Os números abaixo vêm do `projeto.ipynb` e devem ser copiados da execução final (**Restart & Run All**). Nenhum valor foi preenchido de antemão.

| Medida | Valor | Onde aparece no notebook |
| --- | --- | --- |
| Nós e arestas do grafo de vias | **PREENCHER** | 
| Número de prédios conectados | **PREENCHER** | 
| Custo da rede pelas ruas, somando as ligações | **PREENCHER** m |
| Custo da rede pelas ruas, contando cada trecho uma vez | **PREENCHER** m | 
| Custo da rede em linha reta (ideal, impossível de instalar) | **PREENCHER** m | 
| Razão rede pelas ruas / linha reta | **PREENCHER** x | 
| Nós visitados, em média: Dijkstra e A\* | **PREENCHER** | 
| Ligações examinadas pelo Kruskal | **PREENCHER**, com **PREENCHER** aceitas | 

Depois de preencher, escreva aqui em uma ou duas frases o que os números mostram (por exemplo, quanto a rede pelas ruas é mais cara que a linha reta e quanto o A\* economiza).

<!-- Prints sugeridos, em docs/img/:
![Rede de cabo sobre as ruas](docs/img/rede.png)
![Comparação de nós visitados](docs/img/astar.png)
-->

### Como a rede é calculada

1. Dijkstra parte de cada prédio e mede a distância pelas ruas até todos os outros.
2. Essas distâncias formam um grafo completo, em que cada prédio é um vértice.
3. Kruskal, com union-find, examina as ligações da mais curta para a mais longa e descarta as que fechariam um ciclo.
4. Cada ligação aceita volta a ser um caminho de ruas no mapa.

Os três algoritmos têm papéis diferentes. **Dijkstra** mede distâncias, **Kruskal** escolhe quais pares ligar, e **A\*** entra só na comparação de desempenho, com a distância em linha reta como heurística. Essa heurística é admissível porque a rua nunca é mais curta que a reta.

Ligar um subconjunto de pontos por dentro de uma rede é o problema da árvore de Steiner, que não tem solução exata eficiente. O procedimento acima é a aproximação clássica, e o custo da árvore no grafo de distâncias é no máximo o dobro do ótimo. Como dois caminhos da árvore podem passar pelo mesmo trecho de rua, e o cabo físico existe uma vez só, o notebook calcula também o custo pela **união dos trechos**.

## Estrutura do repositório

```
.
├── README.md                  este arquivo
├── projeto.ipynb              dados, algoritmos, comparações e exportação
├── requirements.txt
└── docs/                      página publicada pelo GitHub Pages
    ├── index.html             página (Leaflet, carregado de CDN)
    ├── app.js                 Kruskal com union-find e animação
    ├── dados.json             gerado pelo notebook (seção 8)
    └── mapa_3d.html           mapa 3D gerado pelo notebook (seção 5b)
```

O notebook baixa o grafo da rede viária e o salva em `grafo_lagoa_nova.graphml`, para repetir a execução sem depender da internet.

## Como reproduzir

```bash
# 1. Instalar as dependências
pip install -r requirements.txt

# 2. Abrir o notebook e executar tudo, na ordem (Kernel > Restart & Run All)
jupyter notebook projeto.ipynb
# gera docs/dados.json e docs/mapa_3d.html

# 3. Abrir a página no computador (a página precisa de um servidor, não abre por duplo clique)
python -m http.server 8000 --directory docs
# depois acesse http://localhost:8000
```

Para usar outra área, troque `LUGAR` (e o ponto de reserva `CENTRO_FALLBACK`) na seção 1 do notebook, apague o `grafo_lagoa_nova.graphml` e execute de novo.

## Como publicar a página

1. Envie o repositório para o GitHub.
2. Abra **Settings → Pages**.
3. Em **Build and deployment**, escolha **Deploy from a branch**, o ramo `main` e a pasta `/docs`.
4. Aguarde cerca de um minuto e acesse o endereço mostrado na mesma tela.
5. Atualize o link da página no topo deste README.

## Dados e licenças

| Item | Origem | Licença |
| --- | --- | --- |
| Ruas e prédios de Lagoa Nova | [OpenStreetMap](https://www.openstreetmap.org/copyright), baixados com a OSMnx pela API Overpass | ODbL |
| Fundo dos mapas | Esri (cinza claro) | Termos de uso da Esri; confirmar na publicação |
| Código deste repositório | Getúlio Faria Segundo | MIT |

A página usa o [Leaflet](https://leafletjs.com) 1.9.4 (licença BSD-2-Clause), carregado do cdnjs. **PREENCHER** com qualquer outra biblioteca que a equipe acrescentar.

## Limitações

- O cenário é hipotético: os prédios são reais, mas não há uma demanda ou obra de cabeamento comprovada.
- Os prédios são sorteados com semente fixa (`SEED = 42`), então a rede depende desse sorteio. A seção 7 mostra como a razão rua / linha reta varia com o número de pontos.
- Prédios sem `height` nem `building:levels` no OpenStreetMap aparecem com 8 m no mapa 3D.
- Cada prédio é ligado ao nó de rua mais próximo do seu centro, e não à porta de entrada.
- O terreno é plano. O relevo não entra no custo, e o custo é só comprimento de cabo (não inclui postes, valas ou travessias).
- A rede calculada é uma aproximação, e não o menor comprimento possível.
- O grafo usa `network_type="all"`: o cabo pode passar por qualquer via, inclusive as que um cabo real talvez não possa usar.

## Declaração de uso de IA

O uso de IA é permitido no projeto, desde que declarado. **Confirmar e completar esta tabela com o que a equipe realmente fez e como revisou cada resultado.**

| Modelo | Etapa | Como foi usado | Como o resultado foi revisado |
| --- | --- | --- | --- |
| Claude (Anthropic), modelo `claude-sonnet-5-5` | Escolha e modelagem do problema | Sugestão de problemas reais e explicação de por que Kruskal, e não Dijkstra ou A\*, resolve a rede mínima | Aplicado no notebook e avaliado pelo grupo |
| Claude (Anthropic), modelo `claude-sonnet-5-5` | Notebook `projeto.ipynb` | Geração do notebook (OSMnx, Dijkstra, Kruskal com union-find, A\*, sensibilidade, mapas folium e pydeck), com ajustes de tamanho e fundo dos mapas | Testado pela equipe no Colab; Kruskal próprio conferido contra o `nx.minimum_spanning_tree` executado corretamente no Colab, com correções a cada erro encontrado |
| Claude (Anthropic), modelo `claude-sonnet-5-5` | Este README | Redação da primeira versão, a partir do README modelo da disciplina |  |
| Claude (Anthropic), modelo `claude-sonnet-5-5` | Página web (`docs/index.html` e `docs/app.js`) | Geração da página com Leaflet e do Kruskal em JavaScript com animação | Testada em navegador com dados sintéticos, comparando custos e contagens com o Python;  |

## Lista de conferência da entrega

- [ ] README com nome completo dos integrantes e a divisão do trabalho
- [ ] Notebook executado do zero, com as saídas visíveis
- [ ] Todos os campos **PREENCHER** deste README resolvidos
- [ ] Link da página web funcionando
- [ ] Link do vídeo de até 15 minutos, com todos os integrantes e a câmera aberta
- [ ] Declaração de uso de IA preenchida
- [ ] Instruções para reproduzir os resultados conferidas em uma máquina limpa
- [ ] Submissão feita com o link deste repositório
