/* Gera uma página pronta para cada aparelho da vitrine e o sitemap.xml.
   Roda sozinho no GitHub (.github/workflows/aparelhos.yml) algumas vezes por dia.
   Para rodar no computador:  node scripts/gerar-aparelhos.js
   Não usa nenhuma biblioteca: só o Node (versão 20 ou mais nova). */
import { readFile, writeFile, readdir, rm, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import vm from "node:vm";
import { normalizar, fichaAparelho, cartaoMini, metaAparelho, nomeArquivo, esc } from "../aparelho-modelo.js";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pasta = path.join(raiz, "aparelhos");

// lê EMPRESA e SUPABASE de dados.js (o mesmo arquivo que o site usa)
const { EMPRESA, SUPABASE } = vm.runInNewContext(
  `${await readFile(path.join(raiz, "dados.js"), "utf8")}\n;({ EMPRESA, SUPABASE })`);
const site = EMPRESA.site.endsWith("/") ? EMPRESA.site : `${EMPRESA.site}/`;

const r = await fetch(`${SUPABASE.url}/rest/v1/vitrine?select=*&order=origem.asc,criado_em.desc`,
  { headers: { apikey: SUPABASE.chave } });
if (!r.ok) throw new Error(`Não consegui ler a vitrine no banco (HTTP ${r.status}). Nada foi alterado.`);
const aparelhos = (await r.json()).map((a) => normalizar(a, SUPABASE.url));

const modelo = await readFile(path.join(raiz, "aparelho.html"), "utf8");
const trocar = (html, marca, novo) => {
  const re = new RegExp(`<!--${marca}-->[\\s\\S]*?<!--/${marca}-->`);
  if (!re.test(html)) throw new Error(`Marcador <!--${marca}--> não encontrado em aparelho.html`);
  return html.replace(re, () => `<!--${marca}-->${novo}<!--/${marca}-->`);
};
const json = (o) => JSON.stringify(o).replace(/</g, "\\u003c");
const pontos = (a, x) => (x.tipo === a.tipo ? 2 : 0) + (x.marca === a.marca ? 1 : 0);

function pagina(a) {
  const m = metaAparelho(a, site);
  const outros = aparelhos.filter((x) => x.id !== a.id).sort((x, y) => pontos(a, y) - pontos(a, x)).slice(0, 4);
  const meta = `
  <title>${esc(m.titulo)}</title>
  <meta name="description" content="${esc(m.descricao)}">
  <meta name="robots" content="${a.exemplo ? "noindex" : "index, follow"}">
  <link rel="canonical" href="${esc(m.url)}">
  <meta property="og:type" content="product">
  <meta property="og:site_name" content="P&amp;B Ultrassom">
  <meta property="og:locale" content="pt_BR">
  <meta property="og:title" content="${esc(m.titulo)}">
  <meta property="og:description" content="${esc(m.descricao)}">
  <meta property="og:url" content="${esc(m.url)}">
  <meta property="og:image" content="${esc(m.imagem)}">
  <meta name="twitter:card" content="summary_large_image">
  ${m.jsonld.map((j) => `<script type="application/ld+json">${json(j)}</script>`).join("\n  ")}
  `;
  let html = trocar(modelo, "base", `<base href="../">`);
  html = trocar(html, "meta", meta);
  html = trocar(html, "ficha", fichaAparelho(a, EMPRESA));
  html = trocar(html, "outros", outros.map(cartaoMini).join(""));
  return html.replace('data-id=""', `data-id="${a.id}"`);
}

// recria a pasta: aparelho vendido ou retirado some (o link antigo cai na 404, que avisa)
await mkdir(pasta, { recursive: true });
for (const f of await readdir(pasta)) if (f.endsWith(".html")) await rm(path.join(pasta, f));
for (const a of aparelhos) await writeFile(path.join(pasta, nomeArquivo(a)), pagina(a));

const hoje = new Date().toISOString().slice(0, 10);
const urls = [
  `  <url><loc>${site}</loc><lastmod>${hoje}</lastmod></url>`,
  ...["guia-ultrassom-novo-ou-usado.html", "privacidade.html"].map((p) => `  <url><loc>${site}${p}</loc></url>`),
  ...aparelhos.filter((a) => !a.exemplo).map((a) =>
    `  <url><loc>${esc(metaAparelho(a, site).url)}</loc>${a.criado_em ? `<lastmod>${a.criado_em.slice(0, 10)}</lastmod>` : ""}</url>`),
];
await writeFile(path.join(raiz, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`);

console.log(`${aparelhos.length} página(s) de aparelho gerada(s); sitemap com ${urls.length} endereço(s).`);
