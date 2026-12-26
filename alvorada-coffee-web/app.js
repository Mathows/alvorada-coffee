(() => {
  const S = window.SITE || {};
  const mqReduzir = matchMedia("(prefers-reduced-motion: reduce)");
  const reduzir = mqReduzir.matches;
  document.documentElement.classList.toggle("estatico", reduzir);
  const celular = matchMedia("(max-width: 760px)").matches;

  /* ── Pôster estático e vídeo do rodapé sob demanda ────────────────────── */
  const poster = document.querySelector(".cine-poster");
  const posterInicial = poster ? poster.getAttribute("src") : "";
  const videoRodape = document.querySelector(".rodape-crema video");
  let videoCarregado = false;
  const carregarVideoRodape = () => {
    if (!videoRodape || videoCarregado || mqReduzir.matches) return;
    if (videoRodape.dataset.src && !videoRodape.getAttribute("src")) {
      videoRodape.src = videoRodape.dataset.src;
      videoRodape.load();
    }
    videoCarregado = true;
    videoRodape.play().catch(() => {});
  };
  const sincronizarPoster = () => {
    if (poster) {
      poster.setAttribute("src", mqReduzir.matches ? "assets/img/crema-final.webp" : posterInicial);
    }
    if (videoRodape) {
      if (mqReduzir.matches) {
        videoRodape.pause();
      } else if (videoCarregado) {
        videoRodape.play().catch(() => {});
      }
    }
  };
  if (videoRodape) {
    if ("IntersectionObserver" in window) {
      const ioVideo = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          carregarVideoRodape();
          ioVideo.disconnect();
        }
      }, { rootMargin: "450px 0px" });
      ioVideo.observe(videoRodape);
    } else {
      carregarVideoRodape();
    }
  }
  sincronizarPoster();

  /* ── Rolagem que toca o filme ─────────────────────────────────────────── */
  const cine = document.querySelector(".cine");
  const canvas = cine && cine.querySelector(".cine-canvas");
  if (cine && canvas && S.frames && S.frames.total) {
    const ctx = canvas.getContext("2d");
    const total = S.frames.total;
    const padrao = celular ? S.frames.mobile : S.frames.desktop;
    const src = (i) => padrao.replace("{n}", String(i + 1).padStart(4, "0"));
    const quadros = new Array(total);
    const barra = cine.querySelector(".cine-progresso");
    const momentos = [...cine.querySelectorAll(".momento")];
    let alvo = 0, atual = 0, desenhado = -1;

    const carregar = (i) => {
      if (quadros[i]) return quadros[i];
      const img = new Image();
      img.decoding = "async";
      img.src = src(i);
      img.onload = () => { if (Math.round(atual) === i || desenhado === -1) desenhar(i, true); };
      return (quadros[i] = img);
    };

    let iniciouPreCarga = false;
    carregar(0);
    function preCarregar() {
      if (iniciouPreCarga) return;
      iniciouPreCarga = true;
      const fila = [], vistos = new Set([0]);
      for (const passo of [16, 8, 4, 2, 1]) for (let i = 0; i < total; i += passo) if (!vistos.has(i)) { vistos.add(i); fila.push(i); }
      let k = 0;
      const lote = () => { for (let n = 0; n < 6 && k < fila.length; n++) carregar(fila[k++]); if (k < fila.length) setTimeout(lote, 40); };
      lote();
    }
    const eventosInicio = ["scroll", "wheel", "touchstart", "pointerdown", "keydown"];
    const dispararPreCarga = () => {
      eventosInicio.forEach((ev) => removeEventListener(ev, dispararPreCarga));
      preCarregar();
    };
    if (scrollY > 0) {
      preCarregar();
    } else {
      eventosInicio.forEach((ev) => addEventListener(ev, dispararPreCarga, { passive: true }));
    }

    const pronto = (i) => quadros[i] && quadros[i].complete && quadros[i].naturalWidth;
    const maisProximo = (i) => {
      for (let d = 0; d < total; d++) {
        if (pronto(i - d)) return i - d;
        if (pronto(i + d)) return i + d;
      }
      return -1;
    };

    const ajustar = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
      desenhado = -1;
      desenhar(Math.round(atual), true);
    };

    function desenhar(i, forcar) {
      const j = maisProximo(i);
      if (j < 0 || (j === desenhado && !forcar)) return;
      const img = quadros[j];
      const cw = canvas.width, ch = canvas.height;
      const escala = Math.max(cw / img.naturalWidth, ch / img.naturalHeight);
      const w = img.naturalWidth * escala, h = img.naturalHeight * escala;
      ctx.drawImage(img, (cw - w) / 2, (ch - h) / 2, w, h);
      desenhado = j;
      canvas.classList.add("pronto");
      atualizarMomentos();
    }

    let cursoCache = 1;
    const recalcularCurso = () => {
      cursoCache = Math.max(1, cine.offsetHeight - canvas.clientHeight);
    };
    const progresso = () => {
      const r = cine.getBoundingClientRect();
      return Math.min(1, Math.max(0, -r.top / cursoCache));
    };

    let ladoAtual = "";
    const faixas = momentos.map((m) => ({
      m, de: Number(m.dataset.de || 0), ate: Number(m.dataset.ate || 1), linhas: [...m.children],
    }));
    const suavizar = (valor) => {
      const x = Math.max(0, Math.min(1, valor));
      return x * x * (3 - 2 * x);
    };
    let ultimoProgresso = -1;
    function atualizarMomentos() {
      if (desenhado < 0 || mqReduzir.matches) return;
      const posicao = desenhado === Math.round(atual) ? atual : desenhado;
      const p = posicao / Math.max(1, total - 1);
      if (ultimoProgresso === p) return;
      ultimoProgresso = p;
      if (barra) barra.style.setProperty("--andamento", p);
      let lado = "esquerda";
      for (const { m, de, ate, linhas } of faixas) {
        const ativo = p >= de && (p < ate || ate === 1);
        m.classList.toggle("ativo", ativo);
        if (!ativo) continue;
        lado = m.dataset.lado || lado;
        const margem = Math.min(0.042, (ate - de) / 4);
        linhas.forEach((linha, i) => {
          const atraso = 0.32 * i / Math.max(1, linhas.length - 1);
          const entrada = de === 0 ? 1 : suavizar(((p - de) / margem - atraso) / 0.68);
          const saida = ate === 1 ? 0 : suavizar(((p - ate + margem) / margem - atraso) / 0.68);
          const leitura = entrada * (1 - saida);
          const estilo = linha.style;
          estilo.setProperty("--leitura", leitura);
          estilo.setProperty("--subida", (1 - entrada - saida) * 0.85 + "em");
          estilo.setProperty("--visivel", leitura > 0.02 ? "visible" : "hidden");
          if (linha.classList.contains("destaque")) {
            estilo.setProperty("--recorte-topo", (saida * 110 - 5) + "%");
            estilo.setProperty("--recorte-base", ((1 - entrada) * 110 - 5) + "%");
          }
        });
      }
      if (lado !== ladoAtual) { cine.dataset.lado = lado; ladoAtual = lado; }
    }

    let raf = 0;
    const quadro = () => {
      raf = 0;
      alvo = progresso() * (total - 1);
      if (iniciouPreCarga) carregar(Math.round(alvo));
      atual += (alvo - atual) * 0.18;
      if (Math.abs(alvo - atual) < 0.05) atual = alvo;
      desenhar(Math.round(atual));
      atualizarMomentos();
      if (Math.abs(alvo - atual) >= 0.05) {
        raf = requestAnimationFrame(quadro);
      }
    };
    const agendarQuadro = () => {
      if (!raf && !mqReduzir.matches) raf = requestAnimationFrame(quadro);
    };

    const aoRedimensionar = () => {
      if (mqReduzir.matches) return;
      recalcularCurso();
      ajustar();
      agendarQuadro();
    };
    addEventListener("resize", aoRedimensionar, { passive: true });
    addEventListener("scroll", agendarQuadro, { passive: true });
    function iniciar() {
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      document.documentElement.classList.toggle("estatico", mqReduzir.matches);
      sincronizarPoster();
      if (mqReduzir.matches) return;
      recalcularCurso();
      ajustar();
      if (scrollY > 0) preCarregar();
      agendarQuadro();
    }
    mqReduzir.addEventListener("change", iniciar);
    iniciar();
  }

  /* ── Filtro de categorias do cardápio ─────────────────────────────────── */
  const filtros = [...document.querySelectorAll(".filtro-btn")];
  const blocos = [...document.querySelectorAll(".lista-bloco[data-categoria]")];
  if (filtros.length && blocos.length) {
    filtros.forEach((btn) => {
      btn.addEventListener("click", () => {
        const alvo = btn.dataset.filtro;
        filtros.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
        blocos.forEach((bloco) => {
          bloco.hidden = alvo !== "todos" && bloco.dataset.categoria !== alvo;
        });
      });
    });
  }

  /* ── Topo, menu do celular, WhatsApp flutuante ────────────────────────── */
  const topo = document.querySelector(".topo");
  const whats = document.querySelector(".whats");
  const formEl = document.querySelector(".form");
  let formNaTela = false;
  const aoRolar = () => {
    topo && topo.classList.toggle("rolou", scrollY > 40);
    whats && whats.classList.toggle("visivel", scrollY > innerHeight * 0.6 && !formNaTela);
  };
  if (formEl) new IntersectionObserver(([e]) => { formNaTela = e.isIntersecting; aoRolar(); }).observe(formEl);
  addEventListener("scroll", aoRolar, { passive: true });
  aoRolar();

  const menu = document.querySelector(".menu");
  const menuBotao = document.querySelector(".menu-botao");
  if (menu && menuBotao) {
    const fechar = () => { menu.classList.remove("aberto"); menuBotao.setAttribute("aria-expanded", "false"); menuBotao.textContent = "Menu"; };
    menuBotao.addEventListener("click", () => {
      const abrir = !menu.classList.contains("aberto");
      menu.classList.toggle("aberto", abrir);
      menuBotao.setAttribute("aria-expanded", String(abrir));
      menuBotao.textContent = abrir ? "Fechar" : "Menu";
      if (abrir) topo.classList.add("rolou");
    });
    menu.querySelectorAll("a").forEach((a) => a.addEventListener("click", fechar));
    addEventListener("keydown", (e) => { if (e.key === "Escape") fechar(); });
  }

  /* ── Entrada discreta das seções (uma vez) ────────────────────────────── */
  const alvos = document.querySelectorAll("[data-revelar]");
  if (reduzir || !("IntersectionObserver" in window)) alvos.forEach((el) => el.classList.add("visto"));
  else {
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add("visto"); io.unobserve(e.target); }
    }), { rootMargin: "0px 0px -12% 0px" });
    alvos.forEach((el) => io.observe(el));
  }
  document.querySelectorAll("[data-ano]").forEach((el) => (el.textContent = new Date().getFullYear()));

  /* ── Links de WhatsApp (modo real ou demonstração de portfólio) ───────── */
  const avisoDemo = document.querySelector(".aviso-demo");
  let demoTimer = 0;
  const mostrarAvisoDemo = (txt) => {
    if (!avisoDemo) return;
    avisoDemo.textContent = txt;
    avisoDemo.hidden = false;
    clearTimeout(demoTimer);
    demoTimer = setTimeout(() => { avisoDemo.hidden = true; }, 4500);
  };
  if (S.whatsapp) {
    const num = String(S.whatsapp.numero || "").replace(/\D/g, "");
    const real = num.length >= 12 && num.length <= 13;
    const url = real ? `https://wa.me/${num}?text=${encodeURIComponent(S.whatsapp.mensagem || "")}` : "";
    document.querySelectorAll("[data-whats]").forEach((a) => {
      if (real) {
        a.href = url;
        a.target = "_blank";
        a.rel = "noopener";
      } else {
        a.href = "#visita";
        a.removeAttribute("target");
        a.removeAttribute("rel");
        a.dataset.demo = "true";
        a.addEventListener("click", (ev) => {
          ev.preventDefault();
          mostrarAvisoDemo("Projeto conceitual de portfólio — botão de WhatsApp em modo demonstração.");
        });
      }
    });
  }

  /* ── Formulário → API de reservas (ou e-mail, se a API não estiver configurada) ── */
  if (formEl && S.contato) {
    const status = formEl.querySelector(".form-status");
    const botao = formEl.querySelector("button[type=submit]");
    const avisar = (txt, tipo) => { status.textContent = txt; status.className = `form-status campo--inteiro ${tipo || ""}`; };
    const apiUrl = String((S.api && S.api.url) || "").replace(/\/+$/, "");

    // Datas aceitas: de hoje até 60 dias. A API confere de novo (o navegador nunca é a última palavra).
    const campoData = formEl.elements.data;
    if (campoData) {
      const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
      const hoje = new Date();
      campoData.min = iso(hoje);
      campoData.max = iso(new Date(hoje.getTime() + 60 * 86400000));
    }

    const campoValido = (c) => {
      if (c.tagName === "SELECT" || ["number", "date", "time"].includes(c.type)) return c.value !== "" && c.validity.valid;
      if (c.type === "email") return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.value);
      return c.value.trim().length > 1;
    };

    // Erros da API chegam como ProblemDetails: "detail" (regra de negócio) ou "errors" (campos).
    const mensagemDeErro = async (r) => {
      if (r.status === 429) return "Muitas tentativas seguidas. Tente de novo em alguns minutos.";
      const j = await r.json().catch(() => null);
      if (j && j.errors) return Object.values(j.errors).flat()[0];
      return (j && j.detail) || S.contato.falha || "Não foi possível enviar agora";
    };

    const enviarParaApi = async (d) => {
      const r = await fetch(`${apiUrl}/api/reservas`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          nome: d.nome,
          telefone: d.telefone,
          email: d.email,
          quantidadePessoas: Number(d.pessoas),
          // Horário de São Paulo. O Brasil não tem horário de verão desde 2019: o fuso é sempre -03:00.
          dataHora: `${d.data}T${d.hora}:00-03:00`,
          observacao: d.observacao || null,
        }),
      });
      if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status}`), { mensagem: await mensagemDeErro(r) });
    };

    const enviarPorEmail = async (d) => {
      const assunto = S.contato.assunto || `Novo contato pelo site ${S.nome || ""}`;
      let url, corpo;
      if (S.contato.web3formsChave) {
        url = "https://api.web3forms.com/submit";
        corpo = { access_key: S.contato.web3formsChave, subject: assunto, from_name: S.nome, ...d };
      } else {
        url = `https://formsubmit.co/ajax/${encodeURIComponent(S.contato.email)}`;
        corpo = { _subject: assunto, _template: "table", _captcha: "false", ...d };
      }
      const r = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(corpo),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || j.success === false || j.success === "false") throw new Error(j.message || r.status);
    };

    formEl.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      if (formEl.elements._honey.value) return;
      let valido = true;
      formEl.querySelectorAll("[required]").forEach((c) => {
        if (c.matches(":disabled")) return;
        const ok = campoValido(c);
        c.closest(".campo").classList.toggle("erro", !ok);
        c.setAttribute("aria-invalid", String(!ok));
        if (c.nextElementSibling?.matches(".seletor-cine")) c.nextElementSibling.setAttribute("aria-invalid", String(!ok));
        if (!ok) valido = false;
      });
      if (!valido) return avisar("Confira os campos destacados", "falha");

      const dados = Object.fromEntries(new FormData(formEl));
      delete dados._honey;

      botao.disabled = true;
      avisar("Enviando");
      try {
        await (apiUrl ? enviarParaApi(dados) : enviarPorEmail(dados));
        formEl.reset();
        if (window.atualizarSeletores) window.atualizarSeletores();
        avisar(S.contato.sucesso || "Recebemos sua reserva", "ok");
      } catch (e) {
        console.warn("Falha no envio do formulário:", e);
        avisar(e.mensagem || S.contato.falha || "Não foi possível enviar agora", "falha");
      } finally {
        botao.disabled = false;
      }
    });
  }
})();
