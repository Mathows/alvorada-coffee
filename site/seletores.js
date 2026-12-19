/* Seleção simples. O campo original continua responsável por valor, validação e FormData. */
(() => {
  const campos = new Map();
  let aberto, indice, busca = "", ultimo = 0, numero = 0;
  const normalizar = t => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const svg = d => '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="' + d + '"/></svg>';
  function fechar() {
    if (!aberto) return;
    const {botao, lista} = aberto;
    aberto = null;
    busca = "";
    botao.setAttribute("aria-expanded", "false");
    botao.removeAttribute("aria-activedescendant");
    if (lista.hidePopover && lista.isConnected) lista.hidePopover();
    lista.hidden = true;
  }
  function posicionar() {
    if (!aberto) return;
    const {botao, lista} = aberto;
    const r = botao.getBoundingClientRect();
    const janela = window.visualViewport;
    const x = janela?.offsetLeft || 0, y = janela?.offsetTop || 0;
    const w = janela?.width || innerWidth, h = janela?.height || innerHeight;
    const visivel = getComputedStyle(botao);
    if (!r.width || r.bottom <= y || r.top >= y+h || visivel.visibility === "hidden" || botao.closest("[inert]")) return fechar();
    const largura = Math.min(w-24, Math.max(r.width, lista.querySelector("img") ? 340 : 224));
    lista.style.width = largura + "px";
    const acima = r.top-y-18, abaixo = y+h-r.bottom-18;
    const subir = abaixo < lista.scrollHeight+2 && acima > abaixo;
    lista.style.maxHeight = Math.max(48, subir ? acima : abaixo) + "px";
    lista.style.left = Math.min(x+w-largura-12, Math.max(x+12, r.left)) + "px";
    lista.style.top = (subir ? r.top-6-lista.offsetHeight : r.bottom+6) + "px";
  }
  function marcar(i) {
    if (!aberto) return;
    const {linhas, botao, lista} = aberto;
    indice = Math.min(linhas.length-1, Math.max(0, i));
    linhas.forEach((li,j) => li.classList.toggle("em-foco", j === indice));
    const linha = linhas[indice];
    botao.setAttribute("aria-activedescendant", linha.id);
    if (linha.offsetTop < lista.scrollTop) lista.scrollTop = linha.offsetTop;
    if (linha.offsetTop + linha.offsetHeight > lista.scrollTop + lista.clientHeight)
      lista.scrollTop = linha.offsetTop + linha.offsetHeight - lista.clientHeight;
  }
  function atualizar(c) {
    const {campo, botao, texto, rotulo} = c;
    const opcao = campo.selectedOptions[0];
    texto.textContent = opcao?.label || "Selecione";
    botao.disabled = campo.matches(":disabled") || !campo.options.length;
    botao.setAttribute("aria-label", rotulo + ", " + texto.textContent);
    botao.setAttribute("aria-required", String(campo.required));
    botao.setAttribute("aria-invalid", campo.getAttribute("aria-invalid") || "false");
    if (campo.hasAttribute("aria-describedby")) botao.setAttribute("aria-describedby", campo.getAttribute("aria-describedby"));
    if (aberto === c) c.linhas.forEach(l => l.setAttribute("aria-selected", l.opcao.selected));
  }
  function escolher(c,i) {
    const op = c.linhas[i]?.opcao;
    if (!op || op.matches(":disabled")) return;
    fechar();
    c.botao.focus({preventScroll:true});
    if (op.selected) return;
    c.campo.selectedIndex = op.index;
    if (c.campo.validity.valid) c.campo.removeAttribute("aria-invalid");
    c.campo.dispatchEvent(new Event("input", {bubbles:true}));
    c.campo.dispatchEvent(new Event("change", {bubbles:true}));
    atualizar(c);
  }
  function abrir(c) {
    fechar();
    const {campo, botao, lista} = c;
    atualizar(c);
    lista.replaceChildren();
    c.linhas = [];
    for (const op of campo.options) {
      if (op.hidden || op.parentElement.hidden && op.parentElement !== campo) continue;
      const linha = document.createElement("div");
      linha.opcao = op;
      linha.id = lista.id + "-" + op.index;
      linha.setAttribute("role", "option");
      linha.setAttribute("aria-selected", op.selected);
      const grupo = op.closest("optgroup")?.label;
      if (op.dataset.foto) {
        const img = new Image();
        img.alt = "";
        img.onerror = () => img.remove();
        img.src = op.dataset.foto;
        linha.append(img);
      }
      const nome = document.createElement("span");
      nome.textContent = op.label;
      const detalhe = [grupo, op.dataset.detalhe].filter(Boolean).join(" · ");
      if (detalhe) {
        const sub = document.createElement("small");
        sub.textContent = detalhe;
        nome.append(sub);
      }
      linha.append(nome);
      linha.insertAdjacentHTML("beforeend", svg("m5 12 4 4L19 6"));
      lista.append(linha);
      if (op.matches(":disabled")) {
        linha.setAttribute("aria-disabled","true");
        continue;
      }
      const i = c.linhas.push(linha)-1;
      linha.onpointermove = e => { if (e.pointerType === "mouse" && i !== indice) marcar(i); };
      linha.onclick = () => escolher(c,i);
    }
    if (!c.linhas.length) return;
    aberto = c;
    botao.focus({preventScroll:true});
    botao.setAttribute("aria-expanded","true");
    lista.hidden = false;
    if (lista.showPopover) lista.showPopover();
    posicionar();
    marcar(c.linhas.findIndex(l => l.opcao.selected));
  }
  function tecla(e,c) {
    if (e.ctrlKey || e.metaKey) return;
    if (e.key === "Tab") { fechar(); return; }
    if (e.key === "Escape") {
      if (aberto) { e.preventDefault(); e.stopPropagation(); fechar(); }
      return;
    }
    if ([" ", "Enter"].includes(e.key)) {
      e.preventDefault();
      if (!e.repeat) aberto === c ? escolher(c,indice) : abrir(c);
      return;
    }
    if (["ArrowDown","ArrowUp","Home","End"].includes(e.key)) {
      e.preventDefault();
      if (aberto !== c) abrir(c);
      marcar(e.key === "Home" ? 0 : e.key === "End" ? c.linhas.length-1 : indice + (e.key === "ArrowDown" ? 1 : -1));
    } else if (e.key.length === 1 && !e.altKey) {
      e.preventDefault();
      if (aberto !== c) abrir(c);
      const agora = performance.now();
      busca = (agora-ultimo > 700 ? "" : busca) + normalizar(e.key);
      ultimo = agora;
      const i = c.linhas.findIndex(l => normalizar(l.opcao.label).startsWith(busca));
      if (i >= 0) marcar(i);
    }
  }
  function criar(campo) {
    const label = campo.labels?.[0];
    const copia = label?.cloneNode(true);
    copia?.querySelectorAll("select,button").forEach(n => n.remove());
    const rotulo = campo.getAttribute("aria-label") || campo.getAttribute("aria-labelledby")?.split(/\s+/).map(id=>document.getElementById(id)?.textContent).join(" ") || copia?.textContent.trim() || campo.name || "Escolha";
    const botao = document.createElement("button"), lista = document.createElement("div");
    lista.id = "opcoes-cine-" + (++numero);
    lista.className = "opcoes-cine";
    lista.hidden = true;
    lista.setAttribute("role","listbox");
    lista.setAttribute("aria-label", rotulo);
    lista.onmousedown = e => e.preventDefault();
    botao.type = "button";
    botao.id = lista.id + "-botao";
    botao.className = "seletor-cine";
    botao.setAttribute("role","combobox");
    botao.setAttribute("aria-expanded","false");
    botao.setAttribute("aria-haspopup","listbox");
    botao.setAttribute("aria-controls",lista.id);
    botao.innerHTML = "<span></span>" + svg("m6 9 6 6 6-6");
    const c = {campo, botao, texto:botao.firstChild, lista, rotulo, linhas:[]};
    botao.onclick = () => aberto === c ? fechar() : abrir(c);
    botao.onkeydown = e => tecla(e,c);
    campo.addEventListener("invalid", e => {
      e.preventDefault();
      campo.setAttribute("aria-invalid","true");
      atualizar(c);
      if (!campo.form || campo === campo.form.querySelector(":invalid")) botao.focus();
    });
    campo.after(botao);
    if (lista.showPopover) {
      lista.setAttribute("popover","manual");
      (campo.closest("label") || botao).after(lista);
    } else (campo.closest("dialog") || document.body).append(lista);
    if (label) label.htmlFor = botao.id;
    campo.hidden = true;
    campos.set(campo,c);
    atualizar(c);
  }
  function sincronizar() {
    for (const [el,c] of campos) {
      if (!el.isConnected) {
        if (aberto === c) fechar();
        c.lista.remove(); c.botao.remove(); campos.delete(el);
      } else atualizar(c);
    }
  }
  window.atualizarSeletores = () => {
    fechar();
    sincronizar();
    for (const el of document.querySelectorAll("select:not([multiple]):not([hidden])")) {
      if (!campos.has(el) && el.size <= 1) criar(el);
    }
  };
  document.addEventListener("pointerdown", e => {
    if (aberto && !aberto.lista.contains(e.target) && !aberto.botao.contains(e.target)) fechar();
  },true);
  document.addEventListener("focusin",e => { if (aberto && e.target !== aberto.botao) fechar(); });
  document.addEventListener("change",sincronizar);
  document.addEventListener("reset",() => { fechar(); requestAnimationFrame(sincronizar); });
  document.addEventListener("close",fechar,true);
  document.addEventListener("cancel",e => { if(aberto) { e.preventDefault(); fechar(); } },true);
  document.addEventListener("scroll",e => { if (aberto && e.target !== aberto.lista) posicionar(); },true);
  window.addEventListener("resize",posicionar);
  window.addEventListener("pageshow",sincronizar);
  window.atualizarSeletores();
})();
