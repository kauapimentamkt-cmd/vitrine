# Vitrinê — catálogo online para lojas de roupa

SaaS de catálogo: cada loja tem a sua vitrine própria, monta tudo pelo painel e recebe os pedidos pelo WhatsApp.

## Páginas

| Arquivo | O que é |
|---|---|
| `index.html?loja=SLUG` | Catálogo público da loja: capa, categorias, novidades, peça, sacola, favoritos, menu, busca e pedido pelo WhatsApp |
| `painel.html` | Painel do lojista: criar conta (7 dias grátis), montar a loja, cadastrar peças com fotos, categorias, dados da loja e plano |

Loja de demonstração: `index.html?loja=atelier-angra`.

## Estrutura

- `js/config.js` — URL do Supabase e chave publicável (pode ficar pública; a proteção é feita pelas regras RLS do banco).
- `js/catalogo.js`, `css/catalogo.css` — catálogo.
- `js/painel.js`, `css/painel.css` — painel.
- `assets/demo/` — fotos da loja de demonstração. `assets/img/` — logos da Vitrinê.

## Banco (Supabase)

- `lojas` — uma por conta. Código `VIT-1001`…, `slug`, dados, textos da capa, fotos, `plano` (start/pro/max), `status` (teste/ativo/bloqueado), `teste_ate`, `mensalidade_centavos`.
- `categorias` e `produtos` — sempre presos a uma loja.
- Bucket `vitrine` — fotos, numa pasta por loja (`<id da loja>/...`).

Regras de acesso:
- Qualquer pessoa vê só lojas no ar (ativas ou em teste dentro do prazo) e só peças visíveis.
- O dono só lê e altera a própria loja, as próprias peças e as próprias fotos.
- Plano, status, teste, mensalidade e código **não** podem ser mudados pelo lojista — só pelo administrador (SQL / futuro painel admin).

Liberar uma loja depois do teste (no SQL Editor do Supabase):

```sql
update lojas set status = 'ativo', plano = 'pro', mensalidade_centavos = 14990 where codigo = 'VIT-1002';
```
