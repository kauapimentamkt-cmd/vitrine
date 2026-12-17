/* Vitrinê — catálogo público da loja */
(function () {
  'use strict';
  const C = window.VITRINE_CONFIG;
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (c) => 'R$ ' + (c / 100).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const norm = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const urlImg = (u) => (!u ? '' : /^(https?:|data:|assets\/)/.test(u) ? u : C.supabaseUrl + '/storage/v1/object/public/' + C.bucket + '/' + u);
  const guarda = {
    ler(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    gravar(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sem armazenamento */ } }
  };

  const slug = (new URLSearchParams(location.search).get('loja') || C.lojaPadrao || '').toLowerCase().trim();
  const est = { loja: null, cats: [], prods: [], cat: 'Tudo', sacola: [], favs: [], peca: null, tam: null };
  const chaveSacola = 'vitrine:sacola:' + slug, chaveFav = 'vitrine:favs:' + slug;

  async function api(caminho) {
    const r = await fetch(C.supabaseUrl + '/rest/v1/' + caminho, { headers: { apikey: C.supabaseKey } });
    if (!r.ok) throw new Error('Falha ao carregar (' + r.status + ')');
    return r.json();
  }

  function whats() {
    let n = (est.loja.whatsapp || '').replace(/\D/g, '');
    if (n && n.length <= 11) n = '55' + n;
    return n;
  }
  // Sem número cadastrado, o WhatsApp abre para a pessoa escolher o contato.
  function linkWhats(texto) { return 'https://wa.me/' + whats() + (texto ? '?text=' + encodeURIComponent(texto) : ''); }
  function avisar(t) {
    const a = $('#aviso'); a.textContent = t; a.hidden = false;
    clearTimeout(avisar.t); avisar.t = setTimeout(() => { a.hidden = true; }, 2400);
  }
  function catNome(p) { const c = est.cats.find((x) => x.id === p.categoria_id); return c ? c.nome : ''; }

  // ---------- carregar
  async function iniciar() {
    try {
      if (!/^[a-z0-9-]{3,40}$/.test(slug)) throw new Error('slug');
      const lojas = await api('lojas?slug=eq.' + encodeURIComponent(slug) + '&select=*');
      if (!lojas.length) return indisponivel();
      est.loja = lojas[0];
      const [cats, prods] = await Promise.all([
        api('categorias?loja_id=eq.' + est.loja.id + '&select=*&order=ordem.asc,nome.asc'),
        api('produtos?loja_id=eq.' + est.loja.id + '&ativo=eq.true&select=*&order=ordem.asc,created_at.desc')
      ]);
      est.cats = cats; est.prods = prods;
      est.sacola = guarda.ler(chaveSacola, []).filter((i) => prods.some((p) => p.id === i.id));
      est.favs = guarda.ler(chaveFav, []);
      montar();
    } catch (e) {
      indisponivel('Não foi possível abrir o catálogo agora', 'Verifique sua conexão e tente novamente em instantes.');
    } finally { $('#carregando').hidden = true; }
  }
  function indisponivel(t, x) {
    if (t) $('#indisp-titulo').textContent = t;
    if (x) $('#indisp-texto').textContent = x;
    $('#indisponivel').hidden = false; $('#carregando').hidden = true;
  }

  // ---------- montar página
  function montar() {
    const L = est.loja;
    document.title = L.nome + ' — Catálogo';
    $('#faixa').textContent = L.faixa_topo || '';
    $('#faixa').hidden = !L.faixa_topo;
    $('#marca').innerHTML = L.logo_url ? '<img src="' + esc(urlImg(L.logo_url)) + '" alt="' + esc(L.nome) + '">' : esc(L.nome);
    $('#hero-etiqueta').textContent = L.hero_etiqueta || '';
    $('#hero-titulo').textContent = L.hero_titulo || L.nome;
    const hi = $('#hero-img');
    const capa = L.hero_imagem || L.hero_imagem_celular;
    if (capa) { hi.src = urlImg(capa); hi.alt = L.hero_titulo || L.nome; } else { hi.hidden = true; $('#topo').classList.add('sem-img'); }
    if (L.hero_imagem_celular) { $('#hero-cel').srcset = urlImg(L.hero_imagem_celular); $('#topo').classList.add('cel'); } else $('#hero-cel').remove();
    $('#topo').style.setProperty('--foco', (L.hero_foco == null ? 50 : L.hero_foco) + '%');
    const li = $('#loja-img');
    if (L.loja_imagem) { li.src = urlImg(L.loja_imagem); li.alt = 'Loja ' + L.nome; } else li.hidden = true;
    const real = (t) => t && !/^\s*\[/.test(t) ? t : '';
    const end = [real(L.endereco), real(L.cidade)].filter(Boolean).join(' — ');
    const mapa = end ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(L.nome + ' ' + end) : '';
    const temWhats = !!whats();
    $('#visita-titulo').textContent = 'Visite nossa loja';
    $('#visita-foto').hidden = !L.loja_imagem;
    $('#v-end').textContent = end; $('#v-end-l').hidden = !end;
    $('#v-hor').textContent = real(L.horario); $('#v-hor-l').hidden = !real(L.horario);
    $('#v-whats').textContent = temWhats ? formatarFone(L.whatsapp) : ''; $('#v-whats-l').hidden = !temWhats;
    ['#lnk-whats', '#btn-whats-faixa', '#menu-whats'].forEach((s) => { const a = $(s); a.href = linkWhats('Olá! Vim pelo catálogo da ' + L.nome + '.'); a.hidden = !temWhats && s !== '#btn-whats-faixa'; });
    $('#btn-mapa').href = mapa; $('#btn-mapa').hidden = !mapa;
    if (!mapa) $('.acoes', $('#sobre')).style.gridTemplateColumns = '1fr';
    $('#rod-marca').textContent = L.nome;
    $('#rod-desc').textContent = L.descricao || '';
    const rw = $('#rod-whats');
    if (temWhats) { rw.textContent = 'WhatsApp ' + formatarFone(L.whatsapp); rw.href = linkWhats(''); } else $('#rod-whats-li').hidden = true;
    $('#rod-horario').textContent = real(L.horario); $('#rod-horario').hidden = !real(L.horario);
    $('#rod-end').textContent = end; $('#rod-end').hidden = !end;
    if (mapa) $('#rod-mapa').href = mapa; else $('#rod-mapa-li').hidden = true;
    $('#rod-loja').hidden = !end;
    $('#rod-atend').hidden = !temWhats && !real(L.horario);
    const ins = $('#rod-insta');
    if (L.instagram) { const u = L.instagram.replace(/^@/, ''); ins.textContent = '@' + u; ins.href = 'https://instagram.com/' + encodeURIComponent(u); } else $('#rod-siga').hidden = true;
    const abrirRodape = () => { const d = matchMedia('(min-width: 761px)').matches; $$('.rod-col').forEach((x) => { x.open = d; }); };
    abrirRodape(); matchMedia('(min-width: 761px)').addEventListener('change', abrirRodape);
    $('#rod-copy').textContent = '© ' + new Date().getFullYear() + ' ' + L.nome;
    instalavel(L);
    montarCats(); montarAbas(); montarGrade(); montarMenu(); atualizarSacola();
    $('#app').hidden = false;
  }
  // Ao adicionar à tela inicial, abre direto o catálogo desta loja.
  function instalavel(L) {
    $('#app-titulo').content = L.nome;
    try {
      const base = new URL('./', location.href).href;
      const m = { name: L.nome + ' — Catálogo', short_name: L.nome.slice(0, 12), start_url: base + '?loja=' + L.slug, scope: base, display: 'standalone', background_color: '#FFFFFF', theme_color: '#FFFFFF',
        icons: [{ src: base + 'assets/img/icone-192.png', sizes: '192x192', type: 'image/png' }, { src: base + 'assets/img/icone-512.png', sizes: '512x512', type: 'image/png' }] };
      $('#manifesto').href = URL.createObjectURL(new Blob([JSON.stringify(m)], { type: 'application/manifest+json' }));
    } catch (e) { /* mantém o manifesto padrão */ }
  }
  function formatarFone(n) {
    const d = String(n || '').replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '');
    return d.length === 11 ? '(' + d.slice(0, 2) + ') ' + d.slice(2, 7) + '-' + d.slice(7) : d.length === 10 ? '(' + d.slice(0, 2) + ') ' + d.slice(2, 6) + '-' + d.slice(6) : n;
  }

  function contagem(c) { return filtrar(c).length; }
  function filtrar(c) {
    if (c === 'Tudo') return est.prods;
    if (c === 'Favoritos') return est.prods.filter((p) => est.favs.includes(p.id));
    const cat = est.cats.find((x) => x.nome === c);
    return cat ? est.prods.filter((p) => p.categoria_id === cat.id) : [];
  }
  const catsComPecas = () => est.cats.filter((c) => est.prods.some((p) => p.categoria_id === c.id));

  function montarCats() {
    const cs = catsComPecas();
    $('#categorias').hidden = cs.length < 2;
    $('#lista-cats').innerHTML = cs.map((c) => {
      const img = c.imagem || (filtrar(c.nome)[0] || {}).imagens?.[0];
      return '<button class="cat' + (img ? '' : ' sem-foto') + '" data-cat="' + esc(c.nome) + '">' + (img ? '<img src="' + esc(urlImg(img)) + '" alt="" loading="lazy">' : '') + '<span>' + esc(c.nome) + '</span></button>';
    }).join('');
  }
  function montarAbas() {
    const nomes = ['Tudo'].concat(catsComPecas().map((c) => c.nome));
    $('#abas').innerHTML = nomes.map((n) => '<button class="aba" role="tab" data-cat="' + esc(n) + '" aria-selected="' + (n === est.cat) + '">' + esc(n) + '</button>').join('');
  }
  function cardHTML(p, i) {
    const img = p.imagens && p.imagens[0];
    const fav = est.favs.includes(p.id);
    return '<article class="card" style="animation-delay:' + Math.min(i * 40, 400) + 'ms">' +
      '<button class="card-foto" data-peca="' + p.id + '" aria-label="Ver ' + esc(p.nome) + '">' +
      (img ? '<img src="' + esc(urlImg(img)) + '" alt="" loading="lazy">' : '') +
      (p.esgotado ? '<span class="selo">Esgotado</span>' : p.preco_antigo_centavos > p.preco_centavos ? '<span class="selo">Oferta</span>' : '') +
      '<span class="rapido">Ver a peça</span></button>' +
      '<button class="fav' + (fav ? ' on' : '') + '" data-fav="' + p.id + '" aria-label="' + (fav ? 'Remover dos favoritos' : 'Favoritar') + ' ' + esc(p.nome) + '" aria-pressed="' + fav + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg></button>' +
      '<div class="card-info"><p class="card-cat">' + esc(catNome(p)) + '</p><p class="card-nome">' + esc(p.nome) + '</p>' +
      '<p class="card-preco">' + (p.preco_antigo_centavos > p.preco_centavos ? '<s>' + fmt(p.preco_antigo_centavos) + '</s>' : '') + fmt(p.preco_centavos) + '</p></div></article>';
  }
  function montarGrade() {
    const lista = filtrar(est.cat);
    $('#titulo-grade').textContent = est.cat === 'Tudo' ? 'Novidades' : est.cat;
    $('#grade').innerHTML = lista.map(cardHTML).join('');
    const v = $('#grade-vazia');
    v.hidden = lista.length > 0;
    v.textContent = est.cat === 'Favoritos' ? 'Você ainda não favoritou nenhuma peça. Toque no coração para salvar.' : 'Nenhuma peça por aqui ainda.';
    $$('.aba').forEach((b) => b.setAttribute('aria-selected', b.dataset.cat === est.cat));
  }
  function escolherCat(c, rolar) {
    est.cat = c; montarGrade();
    if (rolar) $('#novidades').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  function montarMenu() {
    const itens = [['Novidades', 'Tudo']].concat(catsComPecas().map((c) => [c.nome, c.nome]), [['Favoritos', 'Favoritos']]);
    $('#menu-cats').innerHTML = itens.map(([l, c]) => { const n = contagem(c); return '<button class="menu-cat" data-menu-cat="' + esc(c) + '"><span>' + esc(l) + '</span><span>' + n + (n === 1 ? ' peça' : ' peças') + '</span></button>'; }).join('');
  }

  // ---------- painéis
  let aberto = null;
  let rolagem = 0;
  function travar() { if (document.body.classList.contains('travado')) return; rolagem = window.scrollY; document.body.style.top = -rolagem + 'px'; document.body.classList.add('travado'); }
  function destravar() { if (!document.body.classList.contains('travado')) return; document.body.classList.remove('travado'); document.body.style.top = ''; window.scrollTo(0, rolagem); }
  function abrir(id) {
    const jaTravado = !!aberto;
    if (aberto) { $('#' + aberto).hidden = true; $('#veu').hidden = true; aberto = null; }
    aberto = id; $('#' + id).hidden = false;
    if (id !== 'busca') $('#veu').hidden = false;
    if (!jaTravado) travar();
    if (id === 'busca') setTimeout(() => $('#campo-busca').focus(), 50);
  }
  function fechar(silencioso) {
    if (!aberto) return;
    $('#' + aberto).hidden = true; $('#veu').hidden = true; aberto = null;
    destravar();
  }

  // ---------- peça
  function abrirPeca(id) {
    const p = est.prods.find((x) => x.id === id); if (!p) return;
    est.peca = p; est.tam = p.tamanhos && p.tamanhos.length === 1 ? p.tamanhos[0] : null;
    const fotos = (p.imagens || []).map((u) => '<img src="' + esc(urlImg(u)) + '" alt="' + esc(p.nome) + '">').join('');
    $('#peca-corpo').innerHTML =
      '<div class="peca-fotos"><div class="peca-trilho" id="trilho">' + fotos + '</div>' +
      ((p.imagens || []).length > 1 ? '<div class="pontos">' + p.imagens.map((_, i) => '<span' + (i ? '' : ' class="on"') + '></span>').join('') + '</div>' : '') + '</div>' +
      '<div class="peca-info"><p class="card-cat">' + esc(catNome(p)) + '</p><h3>' + esc(p.nome) + '</h3>' +
      '<p class="peca-preco">' + (p.preco_antigo_centavos > p.preco_centavos ? '<s class="cinza">' + fmt(p.preco_antigo_centavos) + '</s> ' : '') + fmt(p.preco_centavos) + '</p>' +
      (p.esgotado ? '<span class="esgotado">Esgotado no momento</span>' : '') +
      (p.tamanhos && p.tamanhos.length ? '<p class="mini">Tamanho</p><div class="tams">' + p.tamanhos.map((t) => '<button class="tam' + (t === est.tam ? ' on' : '') + '" data-tam="' + esc(t) + '">' + esc(t) + '</button>').join('') + '</div>' : '') +
      (p.descricao ? '<p class="peca-desc">' + esc(p.descricao) + '</p>' : '') +
      '</div><div class="peca-info peca-acoes">' + (p.esgotado ? '' : '<button class="btn" id="add">Adicionar à sacola</button>') +
      (true ? '<a class="btn-out" id="pedir-um" target="_blank" rel="noopener" href="#">' + (p.esgotado ? 'Avise-me quando chegar' : 'Pedir esta peça no WhatsApp') + '</a>' : '') + '</div>';
    atualizarPedirUm();
    const tr = $('#trilho');
    if (tr) tr.addEventListener('scroll', () => { const i = Math.round(tr.scrollLeft / tr.clientWidth); $$('.pontos span').forEach((s, j) => s.classList.toggle('on', i === j)); }, { passive: true });
    abrir('peca');
  }
  function atualizarPedirUm() {
    const a = $('#pedir-um'); if (!a) return; const p = est.peca;
    const t = p.esgotado ? 'Olá! Tenho interesse na peça "' + p.nome + '". Pode me avisar quando chegar?' : 'Olá! Quero a peça "' + p.nome + '"' + (est.tam ? ' (tamanho ' + est.tam + ')' : '') + ' — ' + fmt(p.preco_centavos) + '.';
    a.href = linkWhats(t);
  }
  function adicionar() {
    const p = est.peca;
    if (p.tamanhos && p.tamanhos.length && !est.tam) { avisar('Escolha um tamanho'); return; }
    const ex = est.sacola.find((i) => i.id === p.id && i.tam === est.tam);
    if (ex) ex.qtd += 1; else est.sacola.push({ id: p.id, tam: est.tam, qtd: 1 });
    guarda.gravar(chaveSacola, est.sacola); atualizarSacola(); abrir('sacola');
  }

  // ---------- sacola
  function atualizarSacola() {
    const n = est.sacola.reduce((t, i) => t + i.qtd, 0);
    $$('.n-sacola').forEach((e) => { e.textContent = n; });
    const b = $('#bolinha'); b.textContent = n; b.hidden = !n;
    const itens = est.sacola.map((i) => ({ ...i, p: est.prods.find((p) => p.id === i.id) })).filter((i) => i.p);
    if (!itens.length) {
      $('#sacola-itens').innerHTML = '<div class="sacola-vazia"><p>Sua sacola está vazia</p><p class="cinza">Escolha uma peça para começar.</p></div>';
      $('#sacola-pe').hidden = true; return;
    }
    $('#sacola-itens').innerHTML = itens.map((i, k) => '<div class="item"><div class="item-foto">' + (i.p.imagens[0] ? '<img src="' + esc(urlImg(i.p.imagens[0])) + '" alt="">' : '') + '</div><div class="item-info"><p>' + esc(i.p.nome) + '</p>' + (i.tam ? '<p class="cinza">Tamanho ' + esc(i.tam) + '</p>' : '') + '<p>' + fmt(i.p.preco_centavos * i.qtd) + '</p>' +
      '<div class="qtd"><button data-menos="' + k + '" aria-label="Diminuir quantidade">−</button><span>' + i.qtd + '</span><button data-mais="' + k + '" aria-label="Aumentar quantidade">+</button><button class="remover" data-remover="' + k + '">Remover</button></div></div></div>').join('');
    const total = itens.reduce((t, i) => t + i.p.preco_centavos * i.qtd, 0);
    $('#total').textContent = fmt(total);
    const msg = 'Olá! Quero fazer este pedido pelo catálogo da ' + est.loja.nome + ':\n\n' + itens.map((i) => '• ' + i.qtd + 'x ' + i.p.nome + (i.tam ? ' (' + i.tam + ')' : '') + ' — ' + fmt(i.p.preco_centavos * i.qtd)).join('\n') + '\n\nTotal: ' + fmt(total);
    const f = $('#btn-finalizar'); f.href = linkWhats(msg);
    $('#sacola-pe').hidden = false;
  }
  function mexerSacola(k, d) {
    const i = est.sacola[k]; if (!i) return;
    i.qtd += d; if (i.qtd <= 0 || d === 0) est.sacola.splice(k, 1);
    guarda.gravar(chaveSacola, est.sacola); atualizarSacola();
  }

  // ---------- busca
  function buscar(q) {
    const qn = norm(q.trim());
    $('#busca-sug').hidden = !!qn; $('#busca-info').hidden = !qn;
    if (!qn) { $('#busca-res').innerHTML = ''; return; }
    const r = est.prods.filter((p) => norm(p.nome + ' ' + catNome(p) + ' ' + (p.descricao || '')).includes(qn));
    $('#busca-info').textContent = r.length ? r.length + (r.length === 1 ? ' peça encontrada' : ' peças encontradas') : 'Nenhuma peça encontrada. Tente outra palavra.';
    $('#busca-res').innerHTML = r.map(cardHTML).join('');
  }
  function sugestoes() {
    const pal = {}; est.prods.forEach((p) => { const w = p.nome.split(' ')[0]; pal[w] = (pal[w] || 0) + 1; });
    const lista = Object.keys(pal).sort((a, b) => pal[b] - pal[a]).slice(0, 8);
    $('#chips').innerHTML = lista.map((w) => '<button class="chip" data-chip="' + esc(w) + '">' + esc(w) + '</button>').join('');
  }

  // ---------- eventos
  document.addEventListener('click', (e) => {
    const t = e.target.closest('button, a'); if (!t) { if (e.target.id === 'busca') fechar(); return; }
    if (t.id === 'btn-menu') return abrir('menu');
    if (t.id === 'btn-busca-d' || t.id === 'btn-busca-m') { sugestoes(); buscar($('#campo-busca').value); return abrir('busca'); }
    if (t.id === 'btn-sacola' || t.dataset.abrir === 'sacola') return abrir('sacola');
    if (t.hasAttribute('data-fechar')) return fechar();
    if (t.dataset.cat) return escolherCat(t.dataset.cat, t.classList.contains('cat') || t.classList.contains('lnk-mini'));
    if (t.dataset.menuCat) { fechar(); return escolherCat(t.dataset.menuCat, true); }
    if (t.dataset.peca) return abrirPeca(t.dataset.peca);
    if (t.dataset.fav) {
      const id = t.dataset.fav, i = est.favs.indexOf(id);
      if (i >= 0) est.favs.splice(i, 1); else est.favs.push(id);
      guarda.gravar(chaveFav, est.favs);
      $$('[data-fav="' + id + '"]').forEach((b) => { const on = est.favs.includes(id); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
      montarMenu(); if (est.cat === 'Favoritos') montarGrade();
      return;
    }
    if (t.dataset.tam) { est.tam = t.dataset.tam; $$('.tam').forEach((b) => b.classList.toggle('on', b.dataset.tam === est.tam)); atualizarPedirUm(); return; }
    if (t.id === 'add') return adicionar();
    if (t.dataset.mais) return mexerSacola(+t.dataset.mais, 1);
    if (t.dataset.menos) return mexerSacola(+t.dataset.menos, -1);
    if (t.dataset.remover) return mexerSacola(+t.dataset.remover, 0);
    if (t.dataset.chip) { $('#campo-busca').value = t.dataset.chip; return buscar(t.dataset.chip); }
  });
  $('#veu').addEventListener('click', () => fechar());
  $('#campo-busca').addEventListener('input', (e) => buscar(e.target.value));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && aberto) fechar(); });

  iniciar();
})();
