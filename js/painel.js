/* Vitrinê — painel do lojista */
(function () {
  'use strict';
  const C = window.VITRINE_CONFIG;
  const sb = window.supabase.createClient(C.supabaseUrl, C.supabaseKey);
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (c) => 'R$ ' + (c / 100).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const urlImg = (u) => (!u ? '' : /^(https?:|data:|blob:)/.test(u) ? u : new URL(u, location.href).href);
  const centavos = (v) => { const s = String(v || '').replace(/[^\d,.]/g, ''); if (!s) return null; const n = s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s; const f = parseFloat(n); return isFinite(f) ? Math.round(f * 100) : null; };
  const paraReais = (c) => (c == null ? '' : (c / 100).toFixed(2).replace('.', ','));
  const soDigitos = (t) => String(t || '').replace(/\D/g, '');
  const slugar = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  const baseCatalogo = new URL('./', location.href).href;
  const linkCatalogo = (slug) => baseCatalogo + '?loja=' + encodeURIComponent(slug);

  const est = { user: null, loja: null, cats: [], prods: [], modo: 'entrar', edit: null, fotos: [] };

  function telas(id) { ['tela-auth', 'tela-senha', 'tela-loja-nova', 'tela-painel'].forEach((t) => { $('#' + t).hidden = t !== id; }); $('#carregando').hidden = true; }
  function avisar(t) { const a = $('#aviso'); a.textContent = t; a.hidden = false; clearTimeout(avisar.t); avisar.t = setTimeout(() => { a.hidden = true; }, 2600); }
  function erro(el, msg) { el.textContent = msg || ''; el.hidden = !msg; }
  function traduzir(e) {
    const m = (e && (e.message || e.error_description)) || String(e);
    if (/Invalid login/i.test(m)) return 'E-mail ou senha incorretos.';
    if (/Email not confirmed/i.test(m)) return 'Confirme seu e-mail antes de entrar (veja sua caixa de entrada).';
    if (/already registered|already been registered/i.test(m)) return 'Esse e-mail já tem conta. Use "Entrar".';
    if (/Password should be/i.test(m)) return 'A senha precisa ter pelo menos 6 caracteres.';
    if (/lojas_slug_key|duplicate key.*slug/i.test(m)) return 'Esse endereço de catálogo já está em uso. Escolha outro.';
    if (/lojas_owner_id_key/i.test(m)) return 'Sua conta já tem uma loja.';
    if (/whatsapp_check/i.test(m)) return 'WhatsApp inválido. Use DDD + número (ex.: 24 99999-9999).';
    if (/slug_check/i.test(m)) return 'Endereço inválido: use só letras minúsculas, números e hífen (3 a 40).';
    if (/rate limit/i.test(m)) return 'Muitas tentativas. Aguarde um pouco e tente de novo.';
    return 'Algo deu errado: ' + m;
  }
  function normWhats(t) { let d = soDigitos(t); if (d.length === 10 || d.length === 11) d = '55' + d; return d || null; }

  // ---------- sessão
  async function iniciar() {
    sb.auth.onAuthStateChange((ev, sessao) => {
      if (ev === 'PASSWORD_RECOVERY') { telas('tela-senha'); return; }
      if (ev === 'SIGNED_OUT') { est.user = null; est.loja = null; telas('tela-auth'); }
    });
    const { data } = await sb.auth.getSession();
    if (/type=recovery/.test(location.hash)) return telas('tela-senha');
    if (data.session) { est.user = data.session.user; await carregarLoja(); } else telas('tela-auth');
  }
  async function carregarLoja() {
    const { data, error } = await sb.from('lojas').select('*').eq('owner_id', est.user.id).maybeSingle();
    if (error) { avisar(traduzir(error)); return telas('tela-auth'); }
    if (!data) { prepararNova(); return telas('tela-loja-nova'); }
    est.loja = data;
    await Promise.all([carregarCats(), carregarProds()]);
    montarPainel(); telas('tela-painel');
  }
  async function carregarCats() { const { data } = await sb.from('categorias').select('*').eq('loja_id', est.loja.id).order('ordem').order('nome'); est.cats = data || []; }
  async function carregarProds() { const { data } = await sb.from('produtos').select('*').eq('loja_id', est.loja.id).order('ordem').order('created_at', { ascending: false }); est.prods = data || []; }

  // ---------- auth
  function modoAuth(m) {
    est.modo = m;
    $$('.auth-aba').forEach((b) => { const on = b.dataset.modo === m; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
    $('#auth-btn').textContent = m === 'entrar' ? 'Entrar' : 'Criar conta grátis';
    $('#aviso-teste').hidden = m !== 'criar';
    $('#auth-senha').autocomplete = m === 'entrar' ? 'current-password' : 'new-password';
    erro($('#auth-erro')); erro($('#auth-ok'));
  }
  $$('.auth-aba').forEach((b) => b.addEventListener('click', () => modoAuth(b.dataset.modo)));
  $('#form-auth').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = $('#auth-email').value.trim(), senha = $('#auth-senha').value, btn = $('#auth-btn');
    erro($('#auth-erro')); erro($('#auth-ok'));
    if (!/^\S+@\S+\.\S+$/.test(email)) return erro($('#auth-erro'), 'Digite um e-mail válido.');
    if (senha.length < 6) return erro($('#auth-erro'), 'A senha precisa ter pelo menos 6 caracteres.');
    btn.disabled = true;
    try {
      if (est.modo === 'entrar') {
        const { data, error } = await sb.auth.signInWithPassword({ email, password: senha });
        if (error) throw error;
        est.user = data.user; $('#carregando').hidden = false; await carregarLoja();
      } else {
        const { data, error } = await sb.auth.signUp({ email, password: senha, options: { emailRedirectTo: new URL('painel.html', baseCatalogo).href } });
        if (error) throw error;
        if (data.session) { est.user = data.user; $('#carregando').hidden = false; await carregarLoja(); }
        else erro($('#auth-ok'), 'Conta criada! Enviamos um link de confirmação para ' + email + '. Confirme e depois entre aqui.');
      }
    } catch (er) { erro($('#auth-erro'), traduzir(er)); } finally { btn.disabled = false; }
  });
  $('#esqueci').addEventListener('click', async () => {
    const email = $('#auth-email').value.trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) return erro($('#auth-erro'), 'Digite seu e-mail acima e toque em "Esqueci minha senha" de novo.');
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: new URL('painel.html', baseCatalogo).href });
    if (error) return erro($('#auth-erro'), traduzir(error));
    erro($('#auth-erro')); erro($('#auth-ok'), 'Se existir uma conta com esse e-mail, enviamos um link para criar uma nova senha.');
  });
  $('#form-senha').addEventListener('submit', async (e) => {
    e.preventDefault();
    const { error } = await sb.auth.updateUser({ password: $('#nova-senha').value });
    if (error) return erro($('#senha-erro'), traduzir(error));
    history.replaceState(null, '', location.pathname);
    avisar('Senha atualizada'); const { data } = await sb.auth.getUser(); est.user = data.user; await carregarLoja();
  });
  $$('[data-sair]').forEach((b) => b.addEventListener('click', async () => { await sb.auth.signOut(); telas('tela-auth'); }));

  // ---------- nova loja
  function prepararNova() {
    $('#nova-prefixo').textContent = baseCatalogo.replace(/^https?:\/\//, '') + '?loja=';
    let mexeu = false;
    $('#nova-slug').addEventListener('input', () => { mexeu = true; });
    $('#nova-nome').addEventListener('input', (e) => { if (!mexeu) $('#nova-slug').value = slugar(e.target.value); });
  }
  $('#form-nova').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.submitter || $('#form-nova .btn'), el = $('#nova-erro');
    const reg = { nome: $('#nova-nome').value.trim(), slug: slugar($('#nova-slug').value), whatsapp: normWhats($('#nova-whats').value), cidade: $('#nova-cidade').value.trim() || null };
    if (reg.nome.length < 2) return erro(el, 'Digite o nome da loja.');
    if (reg.slug.length < 3) return erro(el, 'O endereço precisa ter pelo menos 3 letras.');
    if (!reg.whatsapp || reg.whatsapp.length < 12) return erro(el, 'Digite o WhatsApp com DDD.');
    btn.disabled = true; erro(el);
    const { error } = await sb.from('lojas').insert(reg);
    btn.disabled = false;
    if (error) return erro(el, traduzir(error));
    const { data: loja } = await sb.from('lojas').select('id').eq('owner_id', est.user.id).single();
    if (loja) await sb.from('categorias').insert(['Feminino', 'Masculino', 'Acessórios'].map((n, i) => ({ loja_id: loja.id, nome: n, ordem: i + 1 })));
    await carregarLoja(); avisar('Vitrine criada! Agora cadastre suas peças.');
  });

  // ---------- painel
  function montarPainel() {
    const L = est.loja;
    $('#lat-loja').textContent = L.nome;
    $('#ver-catalogo').href = linkCatalogo(L.slug);
    statusFaixa(); listaPecas(); listaCats(); formLoja(); cartaoPlano();
  }
  function diasTeste() { return Math.ceil((new Date(est.loja.teste_ate) - Date.now()) / 86400000); }
  function statusFaixa() {
    const L = est.loja, f = $('#faixa-status'), d = diasTeste();
    if (L.status === 'bloqueado' || (L.status === 'teste' && d <= 0)) { f.textContent = 'Seu catálogo está fora do ar. ' + (L.status === 'teste' ? 'O teste grátis terminou.' : '') + ' Fale com a Vitrinê para ativar seu plano — suas peças continuam salvas.'; f.hidden = false; }
    else if (L.status === 'teste') { f.textContent = 'Você está no teste grátis: ' + (d === 1 ? 'falta 1 dia' : 'faltam ' + d + ' dias') + '. Seu catálogo já está no ar.'; f.hidden = false; }
    else f.hidden = true;
  }
  $$('.nav').forEach((b) => b.addEventListener('click', () => {
    $$('.nav').forEach((x) => x.classList.toggle('on', x === b));
    $$('.sec').forEach((s) => { s.hidden = s.id !== 'sec-' + b.dataset.sec; });
    window.scrollTo(0, 0);
  }));

  // ---------- peças
  function opcoesCat(sel, comTodas) {
    sel.innerHTML = (comTodas ? '<option value="">Todas as categorias</option>' : '<option value="">Sem categoria</option>') + est.cats.map((c) => '<option value="' + c.id + '">' + esc(c.nome) + '</option>').join('');
  }
  function listaPecas() {
    const fc = $('#filtro-cat'), atual = fc.value; opcoesCat(fc, true); fc.value = atual;
    const q = $('#filtro-pecas').value.trim().toLowerCase();
    const lista = est.prods.filter((p) => (!fc.value || p.categoria_id === fc.value) && (!q || p.nome.toLowerCase().includes(q)));
    const vis = est.prods.filter((p) => p.ativo).length;
    $('#resumo-pecas').textContent = est.prods.length + (est.prods.length === 1 ? ' peça' : ' peças') + ' · ' + vis + ' visíveis no catálogo';
    if (!est.prods.length) { $('#lista-pecas').innerHTML = '<div class="vazio-lista">Nenhuma peça ainda. Toque em "Nova peça" para começar.</div>'; return; }
    if (!lista.length) { $('#lista-pecas').innerHTML = '<div class="vazio-lista">Nenhuma peça encontrada.</div>'; return; }
    $('#lista-pecas').innerHTML = lista.map((p) => {
      const cat = est.cats.find((c) => c.id === p.categoria_id);
      return '<div class="linha"><div class="linha-foto">' + (p.imagens[0] ? '<img src="' + esc(urlImg(p.imagens[0])) + '" alt="" loading="lazy">' : '') + '</div>' +
        '<div class="linha-info"><p class="linha-nome">' + esc(p.nome) + '</p><p class="linha-sub">' + fmt(p.preco_centavos) + (cat ? ' · ' + esc(cat.nome) : '') + '</p>' +
        (p.esgotado ? '<span class="tag esc">Esgotado</span>' : '') + (!p.ativo ? '<span class="tag">Oculta</span>' : '') + '</div>' +
        '<div class="linha-acoes"><span class="sw-rot">Visível <button class="sw" role="switch" aria-checked="' + p.ativo + '" aria-label="Visível no catálogo: ' + esc(p.nome) + '" data-ativo="' + p.id + '"></button></span>' +
        '<button class="btn-out pequeno" data-editar="' + p.id + '">Editar</button></div></div>';
    }).join('');
  }
  $('#filtro-pecas').addEventListener('input', listaPecas);
  $('#filtro-cat').addEventListener('change', listaPecas);
  $('#lista-pecas').addEventListener('click', async (e) => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.editar) return abrirModal(est.prods.find((p) => p.id === t.dataset.editar));
    if (t.dataset.ativo) {
      const p = est.prods.find((x) => x.id === t.dataset.ativo), novo = !p.ativo;
      t.setAttribute('aria-checked', novo);
      const { error } = await sb.from('produtos').update({ ativo: novo }).eq('id', p.id);
      if (error) { t.setAttribute('aria-checked', p.ativo); return avisar(traduzir(error)); }
      p.ativo = novo; listaPecas(); avisar(novo ? 'Peça visível no catálogo' : 'Peça oculta do catálogo');
    }
  });

  function abrirModal(p) {
    est.edit = p || null; est.fotos = p ? p.imagens.slice() : [];
    $('#mp-titulo').textContent = p ? 'Editar peça' : 'Nova peça';
    opcoesCat($('#mp-cat'), false);
    $('#mp-nome').value = p ? p.nome : '';
    $('#mp-preco').value = p ? paraReais(p.preco_centavos) : '';
    $('#mp-antigo').value = p ? paraReais(p.preco_antigo_centavos) : '';
    $('#mp-cat').value = p ? (p.categoria_id || '') : ($('#filtro-cat').value || (est.cats[0] ? est.cats[0].id : ''));
    $('#mp-tams').value = p ? p.tamanhos.join(', ') : 'P, M, G, GG';
    $('#mp-desc').value = p ? (p.descricao || '') : '';
    $('#mp-ativo').checked = p ? p.ativo : true;
    $('#mp-esgotado').checked = p ? p.esgotado : false;
    $('#mp-excluir').hidden = !p; erro($('#mp-erro'));
    desenharFotos(); $('#modal-peca').hidden = false; document.body.style.overflow = 'hidden';
    setTimeout(() => $('#mp-nome').focus(), 60);
  }
  function fecharModal() { $('#modal-peca').hidden = true; document.body.style.overflow = ''; }
  $('#nova-peca').addEventListener('click', () => abrirModal(null));
  $$('[data-fechar-modal]').forEach((b) => b.addEventListener('click', fecharModal));
  $('#modal-peca').addEventListener('click', (e) => { if (e.target.id === 'modal-peca') fecharModal(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#modal-peca').hidden) fecharModal(); });
  $$('[data-tams]').forEach((b) => b.addEventListener('click', () => { $('#mp-tams').value = b.dataset.tams; }));

  function desenharFotos() {
    $('#fotos-peca').innerHTML = est.fotos.map((f, i) => '<div class="fp' + (f.enviando ? ' enviando' : '') + '"><img src="' + esc(f.enviando ? f.prev : urlImg(f)) + '" alt="Foto ' + (i + 1) + '">' + (i === 0 ? '<span class="capa">Capa</span>' : '') +
      (f.enviando ? '' : '<div class="fp-acoes">' + (i > 0 ? '<button type="button" data-capa="' + i + '" aria-label="Usar como capa">★</button>' : '') + '<button type="button" data-tirar="' + i + '" aria-label="Remover foto">✕</button></div>') + '</div>').join('');
  }
  $('#fotos-peca').addEventListener('click', (e) => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.tirar) est.fotos.splice(+t.dataset.tirar, 1);
    if (t.dataset.capa) { const [f] = est.fotos.splice(+t.dataset.capa, 1); est.fotos.unshift(f); }
    desenharFotos();
  });
  $('#mp-arquivos').addEventListener('change', async (e) => {
    const arqs = Array.from(e.target.files || []).slice(0, 8); e.target.value = '';
    for (const a of arqs) {
      const marca = { enviando: true, prev: URL.createObjectURL(a) }; est.fotos.push(marca); desenharFotos();
      try { const url = await enviarFoto(a, 1600); est.fotos[est.fotos.indexOf(marca)] = url; }
      catch (er) { est.fotos.splice(est.fotos.indexOf(marca), 1); avisar('Não foi possível enviar uma foto: ' + (er.message || er)); }
      URL.revokeObjectURL(marca.prev); desenharFotos();
    }
  });

  async function reduzir(arquivo, max) {
    const bmp = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('imagem inválida')); i.src = URL.createObjectURL(arquivo); });
    const esc2 = Math.min(1, max / Math.max(bmp.naturalWidth, bmp.naturalHeight));
    const cv = document.createElement('canvas'); cv.width = Math.round(bmp.naturalWidth * esc2); cv.height = Math.round(bmp.naturalHeight * esc2);
    const ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height); ctx.drawImage(bmp, 0, 0, cv.width, cv.height);
    URL.revokeObjectURL(bmp.src);
    return new Promise((res) => cv.toBlob(res, 'image/jpeg', 0.86));
  }
  async function enviarFoto(arquivo, max, manterPng) {
    const png = manterPng && arquivo.type === 'image/png';
    const corpo = png ? arquivo : await reduzir(arquivo, max);
    const caminho = est.loja.id + '/' + (crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(36).slice(2)) + (png ? '.png' : '.jpg');
    const { error } = await sb.storage.from(C.bucket).upload(caminho, corpo, { contentType: png ? 'image/png' : 'image/jpeg', cacheControl: '31536000' });
    if (error) throw error;
    return sb.storage.from(C.bucket).getPublicUrl(caminho).data.publicUrl;
  }

  $('#form-peca').addEventListener('submit', async (e) => {
    e.preventDefault();
    const el = $('#mp-erro'), btn = $('#mp-salvar');
    if (est.fotos.some((f) => f.enviando)) return erro(el, 'Espere as fotos terminarem de enviar.');
    const reg = {
      nome: $('#mp-nome').value.trim(), preco_centavos: centavos($('#mp-preco').value), preco_antigo_centavos: centavos($('#mp-antigo').value),
      categoria_id: $('#mp-cat').value || null, tamanhos: $('#mp-tams').value.split(',').map((t) => t.trim()).filter(Boolean).slice(0, 20),
      descricao: $('#mp-desc').value.trim() || null, ativo: $('#mp-ativo').checked, esgotado: $('#mp-esgotado').checked, imagens: est.fotos.slice()
    };
    if (reg.nome.length < 2) return erro(el, 'Digite o nome da peça.');
    if (reg.preco_centavos == null) return erro(el, 'Digite o preço (ex.: 189,90).');
    if (!reg.imagens.length) return erro(el, 'Adicione pelo menos uma foto.');
    btn.disabled = true; erro(el);
    const r = est.edit ? await sb.from('produtos').update(reg).eq('id', est.edit.id) : await sb.from('produtos').insert({ ...reg, loja_id: est.loja.id, ordem: 0 });
    btn.disabled = false;
    if (r.error) return erro(el, traduzir(r.error));
    await carregarProds(); listaPecas(); fecharModal(); avisar(est.edit ? 'Peça atualizada' : 'Peça cadastrada');
  });
  $('#mp-excluir').addEventListener('click', async () => {
    if (!est.edit || !confirm('Excluir "' + est.edit.nome + '"? Isso não pode ser desfeito.')) return;
    const { error } = await sb.from('produtos').delete().eq('id', est.edit.id);
    if (error) return erro($('#mp-erro'), traduzir(error));
    await carregarProds(); listaPecas(); fecharModal(); avisar('Peça excluída');
  });

  // ---------- categorias
  function listaCats() {
    if (!est.cats.length) { $('#lista-cats').innerHTML = '<div class="vazio-lista">Nenhuma categoria ainda.</div>'; return; }
    $('#lista-cats').innerHTML = est.cats.map((c, i) => {
      const n = est.prods.filter((p) => p.categoria_id === c.id).length;
      return '<div class="linha"><label class="cat-foto" title="Trocar foto da categoria">' + (c.imagem ? '<img src="' + esc(urlImg(c.imagem)) + '" alt="">' : '') + '<input type="file" accept="image/*" hidden data-foto-cat="' + c.id + '" aria-label="Foto da categoria ' + esc(c.nome) + '"></label>' +
        '<div class="linha-info"><input class="cat-nome" value="' + esc(c.nome) + '" maxlength="40" data-renomear="' + c.id + '" aria-label="Nome da categoria"><p class="linha-sub">' + n + (n === 1 ? ' peça' : ' peças') + ' · toque na foto para trocar</p></div>' +
        '<div class="linha-acoes"><button class="btn-out pequeno" data-subir="' + i + '" aria-label="Subir"' + (i ? '' : ' disabled') + '>↑</button><button class="btn-out pequeno" data-descer="' + i + '" aria-label="Descer"' + (i < est.cats.length - 1 ? '' : ' disabled') + '>↓</button><button class="lnk perigo" data-apagar-cat="' + c.id + '">Excluir</button></div></div>';
    }).join('');
  }
  $('#form-cat').addEventListener('submit', async (e) => {
    e.preventDefault(); const nome = $('#cat-nome').value.trim(); if (!nome) return;
    const { error } = await sb.from('categorias').insert({ loja_id: est.loja.id, nome, ordem: est.cats.length + 1 });
    if (error) return avisar(/duplicate/.test(error.message) ? 'Essa categoria já existe' : traduzir(error));
    $('#cat-nome').value = ''; await carregarCats(); listaCats(); listaPecas(); avisar('Categoria adicionada');
  });
  $('#lista-cats').addEventListener('change', async (e) => {
    const t = e.target;
    if (t.dataset.renomear) {
      const nome = t.value.trim(), c = est.cats.find((x) => x.id === t.dataset.renomear);
      if (!nome || nome === c.nome) { t.value = c.nome; return; }
      const { error } = await sb.from('categorias').update({ nome }).eq('id', c.id);
      if (error) { t.value = c.nome; return avisar(traduzir(error)); }
      c.nome = nome; listaPecas(); avisar('Categoria renomeada');
    }
    if (t.dataset.fotoCat && t.files[0]) {
      avisar('Enviando foto…');
      try { const url = await enviarFoto(t.files[0], 1400); const { error } = await sb.from('categorias').update({ imagem: url }).eq('id', t.dataset.fotoCat); if (error) throw error; await carregarCats(); listaCats(); avisar('Foto da categoria atualizada'); }
      catch (er) { avisar(traduzir(er)); }
    }
  });
  $('#lista-cats').addEventListener('click', async (e) => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.apagarCat) {
      const c = est.cats.find((x) => x.id === t.dataset.apagarCat);
      if (!confirm('Excluir a categoria "' + c.nome + '"? As peças dela continuam salvas, só ficam sem categoria.')) return;
      const { error } = await sb.from('categorias').delete().eq('id', c.id); if (error) return avisar(traduzir(error));
      await Promise.all([carregarCats(), carregarProds()]); listaCats(); listaPecas(); return avisar('Categoria excluída');
    }
    const i = t.dataset.subir != null ? +t.dataset.subir : t.dataset.descer != null ? +t.dataset.descer : null; if (i == null) return;
    const j = t.dataset.subir != null ? i - 1 : i + 1; if (j < 0 || j >= est.cats.length) return;
    const a = est.cats[i], b = est.cats[j];
    est.cats[i] = b; est.cats[j] = a;
    await Promise.all(est.cats.map((c, k) => sb.from('categorias').update({ ordem: k + 1 }).eq('id', c.id)));
    est.cats.forEach((c, k) => { c.ordem = k + 1; }); listaCats();
  });

  // ---------- loja
  const camposLoja = ['nome', 'slug', 'descricao', 'whatsapp', 'instagram', 'endereco', 'cidade', 'horario', 'faixa_topo', 'hero_etiqueta', 'hero_titulo'];
  function formLoja() {
    const f = $('#form-loja'), L = est.loja;
    camposLoja.forEach((k) => { f.elements[k].value = L[k] || ''; });
    f.elements.whatsapp.value = (L.whatsapp || '').replace(/^55/, '');
    $('.prefixo-txt', f).textContent = baseCatalogo.replace(/^https?:\/\//, '') + '?loja=';
    $$('.foto-campo', f).forEach((d) => { const u = L[d.dataset.campo]; $('.foto-prev', d).style.backgroundImage = u ? 'url("' + urlImg(u).replace(/"/g, '%22') + '")' : ''; });
    f.elements.hero_foco.value = L.hero_foco == null ? 50 : L.hero_foco; previaFoco();
  }
  function previaFoco() {
    const f = $('#form-loja'), L = est.loja, u = L.hero_imagem_celular || L.hero_imagem, p = $('#foco-prev');
    p.hidden = !u || !!L.hero_imagem_celular;
    if (u) { p.style.backgroundImage = 'url("' + urlImg(u).replace(/"/g, '%22') + '")'; p.style.backgroundPosition = f.elements.hero_foco.value + '% center'; }
    f.elements.hero_foco.closest('label').hidden = !L.hero_imagem || !!L.hero_imagem_celular;
  }
  $('#form-loja').elements.hero_foco.addEventListener('input', previaFoco);
  $$('.foto-campo input[type=file]').forEach((inp) => inp.addEventListener('change', async () => {
    const d = inp.closest('.foto-campo'), campo = d.dataset.campo, a = inp.files[0]; inp.value = ''; if (!a) return;
    avisar('Enviando foto…');
    try {
      const url = await enviarFoto(a, campo === 'hero_imagem' ? 2200 : 1800, campo === 'logo_url');
      const { error } = await sb.from('lojas').update({ [campo]: url }).eq('id', est.loja.id); if (error) throw error;
      est.loja[campo] = url; formLoja(); avisar('Foto atualizada');
    } catch (er) { avisar(traduzir(er)); }
  }));
  $('#form-loja').addEventListener('submit', async (e) => {
    e.preventDefault(); const f = e.target, el = $('#loja-erro'), reg = {};
    camposLoja.forEach((k) => { const v = f.elements[k].value.trim(); reg[k] = v || null; });
    reg.slug = slugar(reg.slug); reg.whatsapp = normWhats(reg.whatsapp); reg.hero_foco = Math.max(0, Math.min(100, parseInt(f.elements.hero_foco.value, 10) || 50));
    if (reg.instagram) reg.instagram = reg.instagram.replace(/^@/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//, '').replace(/\/.*$/, '');
    if (!reg.nome) return erro(el, 'O nome da loja é obrigatório.');
    if (!reg.slug || reg.slug.length < 3) return erro(el, 'O endereço do catálogo precisa ter pelo menos 3 letras.');
    erro(el);
    const { error } = await sb.from('lojas').update(reg).eq('id', est.loja.id);
    if (error) return erro(el, traduzir(error));
    Object.assign(est.loja, reg); montarPainel(); avisar('Loja atualizada');
  });

  // ---------- plano
  function cartaoPlano() {
    const L = est.loja, d = diasTeste();
    const nomes = { start: 'Start', pro: 'Pro', max: 'Max' };
    const st = L.status === 'ativo' ? 'Ativo' : L.status === 'bloqueado' ? 'Bloqueado' : d > 0 ? 'Teste grátis — ' + d + (d === 1 ? ' dia' : ' dias') : 'Teste encerrado';
    $('#cartao-plano').innerHTML = '<img src="assets/img/vitrine-logo-branca.png" alt="Vitrinê Catálogo"><h2>Plano ' + esc(nomes[L.plano] || L.plano) + '</h2>' +
      '<ul><li><span>Situação</span><span>' + esc(st) + '</span></li><li><span>Código da loja</span><span>' + esc(L.codigo) + '</span></li>' +
      (L.mensalidade_centavos ? '<li><span>Mensalidade</span><span>' + fmt(L.mensalidade_centavos) + '</span></li>' : '') +
      '<li><span>Peças cadastradas</span><span>' + est.prods.length + '</span></li></ul>' +
      '<p>Para ativar ou trocar de plano, fale com a equipe Vitrinê informando o código da sua loja.</p>';
  }

  iniciar().catch((e) => { avisar(traduzir(e)); telas('tela-auth'); });
})();
