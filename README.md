# Vitalog

PWA pessoal para treinos, atividades físicas, alimentação e saldo calórico. Funciona em PC, tablet e celular, inclusive sem internet.

## Colocar no ar

**1. Site (GitHub Pages).** Em *Settings > Pages > Build and deployment*, escolha **GitHub Actions**. Depois, em *Actions > Testar e publicar*, clique em *Run workflow*. Cada envio para `main` publica uma nova versão. No plano gratuito do GitHub, o Pages exige repositório público; o repositório contém só o código, nunca os seus registros.

**2. Login e nuvem (Supabase, gratuito).** Sem esta etapa o app funciona, mas os dados ficam só no navegador.

1. Crie um projeto em [supabase.com](https://supabase.com) (dá para entrar com o GitHub).
2. Em *SQL Editor*, cole e execute [`supabase/schema.sql`](supabase/schema.sql).
3. Em *Authentication > URL Configuration*, coloque o endereço do site em *Site URL* e em *Redirect URLs*.
4. Copie a URL do projeto e a chave **publishable** (ou *anon*) para `src/config.ts` e envie para `main`. Essa chave é pública por natureza: as regras do banco só deixam cada conta ver os próprios dados. **Nunca** use aqui a chave *secret* ou *service_role*.
5. Abra o site, crie sua conta e, em seguida, desative novos cadastros nas configurações de *Authentication* do Supabase.

**3. Instalar no celular.** Abra o site no Chrome e escolha *Adicionar à tela inicial*.

## Desenvolvimento

```
npm install
npm run dev      # sem o Supabase configurado, roda no modo local
npm test
npm run build
```

- `src/lib/db.ts`: banco no aparelho (IndexedDB). Toda tela lê e grava aqui primeiro.
- `src/lib/sync.ts`: envio e recebimento. Em conflito, vence a edição mais recente do registro.
- `src/lib/energy.ts`: estimativa de gasto (Mifflin-St Jeor × 1,2 + exercícios + passos extras).
- `supabase/tests/rls.sql`: teste de isolamento entre contas.

## Próximas etapas

1. Galaxy Watch 8: Samsung Health → Health Connect → HC Webhook → Supabase.
2. App ponte próprio para Android, se necessário.
3. Código de barras, refeições favoritas, 1RM estimado e calibração do gasto pelo peso.

## Fonte dos alimentos

Tabela Brasileira de Composição de Alimentos (TACO), NEPA/UNICAMP, a partir do JSON de [marcelosanto/tabela_taco](https://github.com/marcelosanto/tabela_taco). Quatro itens sem energia na fonte ficaram de fora, entre eles os leites líquidos integral e desnatado: cadastre-os pelo rótulo.
