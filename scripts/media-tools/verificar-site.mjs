import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Raiz do repositório, calculada a partir da pasta deste script (scripts/media-tools → ../..)
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const site = process.argv[2] || path.join(ROOT, "alvorada-coffee-web");
const briefPath = process.argv[3] || path.join(ROOT, "brief.json");

const tecErros = [];
const tecAvisos = [];
const iaErros = [];
const iaAvisos = [];
const info = [];

const htmlP = path.join(site, "index.html");
const cfgP = path.join(site, "config.js");
const cssP = path.join(site, "estilo.css");

if (!fs.existsSync(htmlP) || !fs.existsSync(cfgP) || !fs.existsSync(cssP)) {
  console.error(`ERRO: index.html, config.js ou estilo.css ausente em ${site}`);
  process.exit(1);
}

const htmlBruto = fs.readFileSync(htmlP, "utf8");
const cfg = fs.readFileSync(cfgP, "utf8");
const cssBruto = fs.readFileSync(cssP, "utf8");

const html = htmlBruto.replace(/<!--[\s\S]*?-->/g, "");
const css = cssBruto.replace(/\/\*[\s\S]*?\*\//g, "");
const cssInline = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join(" ");
const cssTodo = css + "\n" + cssInline.replace(/\/\*[\s\S]*?\*\//g, "");
const briefTxt = fs.existsSync(briefPath) ? fs.readFileSync(briefPath, "utf8") : "";
const brief = briefTxt ? JSON.parse(briefTxt) : {};

const semAcento = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const decodeEntities = (t) =>
  t
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&copy;/g, "©")
    .replace(/&middot;/g, "·");
const textoVisivel = (trecho) =>
  decodeEntities(
    trecho
      .replace(/<(script|style|head)\b[\s\S]*?<\/\1>/gi, " ")
      .replace(/<[^>]+>/g, " ")
  )
    .replace(/\s+/g, " ")
    .trim();
const palavras = (t) => t.match(/[\p{L}\p{N}_]+(?:[-'][\p{L}\p{N}_]+)*/gu) || [];

const visivel = textoVisivel(html);

// 1. Interactions
const abertura = html.match(/<section\b[^>]*class=["'][^"']*\bcine\b[^"']*["'][^>]*>([\s\S]*?)<\/section>/i);
if (abertura) {
  const trecho = abertura[1];
  const dica = /\b(?:role|deslize|arraste) (?:para|pra) (?:explorar|baixo|continuar|descobrir)|\bscroll (?:down|to explore)\b/.test(
    semAcento(textoVisivel(trecho))
  );
  const legenda = /class=["'][^"']*\b(?:scene|count|nome-cena|contador-cena|cine-legenda)\b[^"']*["']/i.test(trecho);
  if (dica || legenda) {
    tecAvisos.push("INTERACAO-ABERTURA revise dica de rolagem, nome de cena ou contagem na abertura");
  }
  const tags = trecho.match(/<[^>]*\bdata-de=["'][^>]*>/gi) || [];
  let anterior = 0;
  for (const tag of tags) {
    const ini = tag.match(/\bdata-de=["']([^"']+)["']/i);
    const fim = tag.match(/\bdata-ate=["']([^"']+)["']/i);
    const de = ini ? Number(ini[1]) : NaN;
    const ate = fim ? Number(fim[1]) : NaN;
    if (!(Number.isFinite(de) && Number.isFinite(ate) && anterior <= de && de < ate && ate <= 1)) {
      tecAvisos.push(`INTERACAO-FAIXAS intervalo inválido ou sobreposto: ${tag}`);
      break;
    }
    anterior = ate;
  }
}

if (/<script\b[^>]*\bsrc=["'](?:\.\/)?seletores\.js(?:\?[^"']*)?["']/i.test(html)) {
  if (!fs.existsSync(path.join(site, "seletores.js"))) {
    tecAvisos.push("INTERACAO-ARQUIVO index.html referencia seletores.js, mas o arquivo não está no site");
  }
}

// 2. Placeholders
for (const [arq, t] of [["index.html", html], ["config.js", cfg], ["estilo.css", css]]) {
  const sobras = [...new Set(t.match(/\{\{[A-Z0-9_]+\}\}/g) || [])].sort();
  if (sobras.length) tecErros.push(`${arq}: placeholders sem preencher: ${sobras.join(", ")}`);
}

// 3. WhatsApp e email
const numMatch = cfg.match(/numero:\s*"([^"]*)"/);
const num = numMatch ? numMatch[1].replace(/\D/g, "") : "";
if (!(num.length >= 12 && num.length <= 13)) {
  tecErros.push(`config.js: WhatsApp '${num}' precisa ter DDI + DDD + número`);
}
const emailMatch = cfg.match(/email:\s*"([^"]*)"/);
if (!emailMatch || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailMatch[1])) {
  tecErros.push("config.js: e-mail de destino inválido");
}

// 4. Frames
const totalMatch = cfg.match(/total:\s*(\d+)/);
const totalCfg = totalMatch ? parseInt(totalMatch[1], 10) : 0;
for (const tipo of ["desktop", "mobile"]) {
  const pasta = path.join(site, "assets", "frames", tipo);
  const n = fs.existsSync(pasta) ? fs.readdirSync(pasta).filter((f) => f.startsWith("f_")).length : 0;
  if (n === 0) tecErros.push(`frames/${tipo}: nenhum frame encontrado`);
  else if (n !== totalCfg) tecErros.push(`frames/${tipo}: ${n} arquivos, mas config.js diz total=${totalCfg}`);
}
const manifestoP = path.join(site, "assets", "frames", "frames.json");
if (fs.existsSync(manifestoP)) {
  const mf = JSON.parse(fs.readFileSync(manifestoP, "utf8"));
  if (mf.total !== totalCfg) tecAvisos.push(`frames.json (${mf.total}) e config.js (${totalCfg}) discordam`);
}

// 5. Cited assets exist
for (const m of html.matchAll(/(?:src|href|content)="(assets\/[^"]+)"/g)) {
  const p = path.join(site, m[1]);
  if (!fs.existsSync(p)) tecErros.push(`arquivo citado e ausente: ${m[1]}`);
}

// 6. Single h1
const h1Count = (html.match(/<h1\b/gi) || []).length;
if (h1Count !== 1) tecErros.push(`a página precisa de exatamente um <h1> (achados: ${h1Count})`);

// 7. Figure img alt
for (const m of html.matchAll(/<figure\b[^>]*>[\s\S]*?<\/figure>/gi)) {
  for (const img of m[0].match(/<img\b[^>]*>/gi) || []) {
    const alt = img.match(/alt="([^"]*)"/i);
    if (!alt || !alt[1].trim()) {
      const src = img.match(/src="([^"]+)"/i);
      tecAvisos.push(`foto de conteúdo sem descrição (alt): ${src ? src[1] : img.slice(0, 60)}`);
    }
  }
}

// 8. Sizes
function dirSize(d) {
  let s = 0;
  if (!fs.existsSync(d)) return 0;
  for (const ent of fs.readdirSync(d, { withFileTypes: true })) {
    const full = path.join(d, ent.name);
    if (ent.isDirectory()) s += dirSize(full);
    else s += fs.statSync(full).size;
  }
  return s;
}
const pesoMB = dirSize(site) / 1e6;
const mobMB = dirSize(path.join(site, "assets", "frames", "mobile")) / 1e6;
if (mobMB > 12) tecAvisos.push(`frames do celular somam ${mobMB.toFixed(1)} MB (ideal < 12 MB)`);
if (fs.existsSync(path.join(site, "secoes"))) tecAvisos.push("a pasta secoes/ ainda está no site: apague");

// 9. Labrego check
if (/labrego/i.test(htmlBruto + cssBruto + cfg + fs.readFileSync(path.join(site, "app.js"), "utf8"))) {
  iaErros.push("menção a 'Labrego' encontrada nos arquivos do site");
}

// 10. CSS anti-AI checks
if (/backdrop-filter\s*:/i.test(cssTodo)) iaErros.push("painel de vidro (backdrop-filter)");
if (/feTurbulence|fractalNoise/i.test(cssTodo + html)) iaErros.push("grão/ruído de filme");
if (/transition\s*:\s*all\b/i.test(cssTodo)) iaErros.push("'transition: all'");
if (/transition(?:-property)?\s*:[^;]*\b(width|height|top|left|margin[\w-]*)\b/i.test(cssTodo)) {
  iaErros.push("transição animando largura/altura/posição");
}
if (/animation[^;]*\binfinite\b/i.test(cssTodo)) iaErros.push("animação em loop (infinite)");
if (!cssTodo.includes("prefers-reduced-motion")) iaErros.push("falta @media (prefers-reduced-motion: reduce)");
if (!cssTodo.includes(":focus-visible")) iaErros.push("falta estilo de :focus-visible");

const cssSemReduzir = cssTodo.replace(/@media[^{]*prefers-reduced-motion[^{]*\{(?:[^{}]*\{[^{}]*\})*\s*\}/gi, "");
for (const r of cssSemReduzir.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
  const sel = r[1].replace(/@media[^{]*$/g, "").trim();
  const corpo = r[2];
  if (sel.startsWith("@") || sel.startsWith("from") || sel.startsWith("to") || /^\d+%/.test(sel)) continue;
  if (/text-transform\s*:\s*uppercase/i.test(corpo)) {
    const ls = corpo.match(/letter-spacing\s*:\s*([\d.]+)(em|px)/i);
    if (ls && ((ls[2] === "em" && parseFloat(ls[1]) >= 0.05) || (ls[2] === "px" && parseFloat(ls[1]) >= 1))) {
      iaErros.push(`rótulo em MAIÚSCULAS espaçadas em '${sel.slice(0, 50)}'`);
    } else {
      iaAvisos.push(`texto em maiúsculas em '${sel.slice(0, 50)}'`);
    }
  }
  if (/(^|[\s,>])h[123]\b/.test(sel) && /font-weight\s*:\s*(7\d\d|8\d\d|900|bold)/i.test(corpo)) {
    iaAvisos.push(`título em peso 700+ em '${sel.slice(0, 50)}'`);
  }
  if (/opacity\s*:\s*0(?![.\d])/.test(corpo) && !sel.includes(".js") && !/:(hover|focus|active|disabled|not)/.test(sel)) {
    const esc = sel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const bruto = cssBruto.match(new RegExp(esc + "\\s*\\{[^}]*\\}"));
    if (!(bruto && bruto[0].includes("decorativo"))) {
      iaErros.push(`'${sel.slice(0, 50)}' fica invisível sem JavaScript`);
    }
  }
  if (sel.includes("botao") && /border-radius\s*:\s*(999|[3-9]\d)px/i.test(corpo)) {
    iaAvisos.push(`botão em pílula em '${sel.slice(0, 50)}'`);
  }
}

// Colors outside :root
const fora = css.replace(/:root\s*\{[^}]*\}/g, "");
const literais = fora.match(/#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\d[^)]*\)|hsla?\([^)]*\)/g) || [];
if (literais.length) {
  iaAvisos.push(`${literais.length} cor(es) fora dos tokens do :root (ex.: ${literais[0]})`);
}

// Fonts check
const BATIDAS = ["Inter", "Roboto", "Open Sans", "Lato", "Poppins", "Montserrat", "Nunito", "Raleway", "Work Sans", "DM Sans", "Plus Jakarta Sans", "Source Sans"];
const SATURADAS = ["Playfair Display", "Cormorant Garamond", "Cormorant", "Fraunces", "Instrument Serif", "DM Serif Display", "Bebas Neue", "Space Grotesk", "Geist", "Recoleta", "Unbounded"];
const familias = new Set();
for (const m of html.matchAll(/family=([A-Za-z+0-9]+)/g)) familias.add(m[1].replace(/\+/g, " "));
for (const m of cssTodo.matchAll(/font-family\s*:[^;]*?"([^"]+)"/g)) familias.add(m[1]);
for (const m of css.matchAll(/--fonte-[\w-]+\s*:\s*"([^"]+)"/g)) familias.add(m[1]);
const marca = semAcento(JSON.stringify(brief.identidade || {}));
for (const f of [...familias].sort()) {
  if (marca.includes(semAcento(f))) continue;
  if (BATIDAS.includes(f)) iaErros.push(`fonte batida '${f}'`);
  else if (SATURADAS.includes(f)) iaAvisos.push(`fonte saturada '${f}'`);
}

// HTML & Copy anti-AI checks
for (const m of html.matchAll(/<(span|p|div|small|em)\b[^>]*>\s*([^<]{1,40}?)\s*<\/\1>\s*<h[12]\b/gi)) {
  const txt = m[2].trim();
  if (/^[\d\s./·—-]{1,6}$/.test(txt) || (txt.toUpperCase() === txt && /[A-ZÀ-Ú]{3}/.test(txt))) {
    iaErros.push(`rótulo acima do título ('${txt}')`);
  }
}

const emojiMatch = visivel.match(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF\u2B50\u2728]/gu);
if (emojiMatch) iaErros.push(`emoji no texto do site: ${[...new Set(emojiMatch)].join(", ")}`);

const excl = visivel.match(/[^.!?]{0,30}!/g);
if (excl) iaErros.push(`exclamação no texto (${excl.length}x, ex.: '${excl[0].trim()}')`);

const PROIBIDAS = [
  "transforme", "transformar sua", "revolucione", "eleve", "desbloqueie", "potencialize", "impulsione",
  "jornada", "solução completa", "soluções inovadoras", "inovador", "inovadora", "de ponta", "experiência única",
  "experiência inesquecível", "próximo nível", "excelência", "paixão por", "referência em",
  "cuidado em cada detalhe", "feito com amor", "mergulhe", "descubra", "imersivo", "imersiva",
  "parceiro ideal", "mais do que um", "mais do que uma", "não é apenas", "sinta a diferença", "sem complicação",
];
const alvo = ` ${semAcento(visivel)} `;
const achadas = PROIBIDAS.filter((p) => {
  const escaped = semAcento(p).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<![\\p{L}\\p{N}_])${escaped}(?![\\p{L}\\p{N}_])`, "u").test(alvo);
});
if (achadas.length) iaErros.push(`palavras de IA na copy: ${achadas.join(", ")}`);

const GENERICOS = ["saiba mais", "clique aqui", "fale conosco", "confira", "descubra mais", "veja mais"];
for (const m of html.matchAll(/<(?:a|button)\b[^>]*>([\s\S]*?)<\/(?:a|button)>/gi)) {
  const t = semAcento(textoVisivel(m[1]));
  if (GENERICOS.includes(t)) iaAvisos.push(`botão/link genérico '${textoVisivel(m[1])}'`);
}

const h1 = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
if (h1) {
  const n = palavras(textoVisivel(h1[1])).length;
  if (n > 7) iaAvisos.push(`h1 com ${n} palavras (até 7)`);
}
const apoio = html.match(/class="apoio"[^>]*>([\s\S]*?)<\/p>/i);
if (apoio && palavras(textoVisivel(apoio[1])).length > 16) {
  iaAvisos.push(`frase de apoio da abertura com ${palavras(textoVisivel(apoio[1])).length} palavras (até 16)`);
}
const primeiro = html.match(/class="momento[^"]*momento--primeiro[^"]*"([\s\S]*?)(?=<div class="momento|<\/div>\s*<\/section>)/i);
if (primeiro && !primeiro[1].includes("botao")) {
  iaAvisos.push("o primeiro momento da abertura não tem a ação principal");
}

for (const tag of ["h1", "h2", "h3", "summary", "button"]) {
  for (const m of html.matchAll(new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)<\\/${tag}>`, "gi"))) {
    const tt = textoVisivel(m[1]);
    if (tt.endsWith(".") && !tt.endsWith("...")) {
      iaAvisos.push(`ponto final em <${tag}> '${tt.slice(0, 40)}'`);
    }
  }
}

const linksMenu = html.match(/<nav class="menu"[\s\S]*?<\/nav>/i);
if (linksMenu && (linksMenu[0].match(/<a\b/gi) || []).length > 4) {
  iaAvisos.push("menu com mais de 4 links");
}

// Sections sequence
const blocos = [...html.matchAll(/<(?:section|figure)\b[^>]*data-secao="([\w-]+)"/gi)].map((m) => ({
  start: m.index,
  tipo: m[1],
}));
const seq = blocos.map((b) => b.tipo);
const FOTO = new Set(["foto", "dupla"]);
for (let i = 0; i < seq.length - 1; i++) {
  if (FOTO.has(seq[i]) && FOTO.has(seq[i + 1])) {
    iaErros.push(`duas seções com foto seguidas (${seq[i]} -> ${seq[i + 1]})`);
  } else if (seq[i] === seq[i + 1]) {
    iaAvisos.push(`mesma composição duas vezes seguidas (${seq[i]})`);
  }
}
if ((html.match(/foto--fundida/g) || []).length > 1) iaErros.push("mais de uma imagem fundida ao fundo");
if (seq.length && (seq.length < 4 || seq.length > 7)) iaAvisos.push(`${seq.length} seções abaixo da abertura (ideal: 4 a 7)`);
const photoCount = seq.filter((t) => FOTO.has(t)).length;
if (photoCount > Math.max(2, Math.floor(seq.length / 2))) iaAvisos.push(`imagem em seções demais (${photoCount}/${seq.length})`);

const fimMain = html.indexOf("</main>");
blocos.forEach((b, k) => {
  const fim = k + 1 < blocos.length ? blocos[k + 1].start : fimMain > b.start ? fimMain : html.length;
  const n = palavras(textoVisivel(html.slice(b.start, fim))).length;
  if (n > 130 && b.tipo !== "visita") iaAvisos.push(`seção '${b.tipo}' com ${n} palavras (cerca de 80 por tela)`);
});

const totalPalavras = palavras(visivel).length;
if (totalPalavras > 600) iaAvisos.push(`${totalPalavras} palavras visíveis na página (até uns 500)`);
else if (totalPalavras > 500) info.push(`Palavras visíveis: ${totalPalavras} (limite rígido de aviso: 600; meta ~500)`);

// Testimonials & Numbers vs Brief
if (seq.includes("depoimentos")) {
  const reais = brief?.copy?.depoimentos_reais;
  if (briefTxt && (!reais || !reais.length)) {
    iaErros.push("seção de depoimentos sem depoimento real no brief");
  }
}
if (briefTxt) {
  const digitosBrief = new Set(briefTxt.replace(/\./g, "").replace(/,/g, "").match(/\d+/g) || []);
  const alegacoes = [
    ...(visivel.match(/(?:\+\s?)?\d[\d.,]*\s?(?:%|anos|clientes|projetos|obras|alunos|pacientes|pedidos|entregas|cidades|estados|toneladas|caminhões|unidades|mil|avaliações|estrelas)\b/gi) || []),
    ...(visivel.match(/R\$\s?\d[\d.,]*/g) || []),
  ];
  for (const a of alegacoes) {
    const nums = a.replace(/\./g, "").replace(/,/g, "").match(/\d+/g) || [];
    if (nums.length && !nums.some((n) => digitosBrief.has(n))) {
      iaErros.push(`'${a.trim()}' não está no brief`);
    }
  }
}

const amostras = html.match(/<(\w+)[^>]*data-amostra[^>]*>/gi) || [];
if (amostras.length) info.push(`${amostras.length} trecho(s) marcados como amostra (data-amostra)`);

const uniq = (arr) => [...new Set(arr)];
console.log("── Técnico ─────────────────────────────");
uniq(tecErros).forEach((e) => console.log(`ERRO:  ${e}`));
uniq(tecAvisos).forEach((a) => console.log(`AVISO: ${a}`));
if (!tecErros.length && !tecAvisos.length) console.log("ok");

console.log("── Cara de IA ──────────────────────────");
uniq(iaErros).forEach((e) => console.log(`ERRO:  ${e}`));
uniq(iaAvisos).forEach((a) => console.log(`AVISO: ${a}`));
if (!iaErros.length && !iaAvisos.length) console.log("ok");

info.forEach((i) => console.log(`INFO:  ${i}`));
console.log(`\nSeções: ${["abertura", ...seq, "rodapé"].join(" -> ")}`);
console.log(`Palavras visíveis: ${totalPalavras} | peso total: ${pesoMB.toFixed(2)} MB | frames celular: ${mobMB.toFixed(2)} MB`);

if (tecErros.length || iaErros.length) {
  console.log(`\n${uniq(tecErros).length + uniq(iaErros).length} erro(s). Corrija antes de entregar.`);
  process.exit(1);
}
console.log(`\nVerificação concluída: 0 erro(s), ${uniq(tecAvisos).length + uniq(iaAvisos).length} aviso(s).`);
