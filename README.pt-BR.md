# Clube esportivo / Angular

[Read in English](./README.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE) ![Grátis](https://img.shields.io/badge/pre%C3%A7o-gr%C3%A1tis-brightgreen)

Um clube de futebol amador com os dois lados, feito em Angular 19, TypeScript e Tailwind CSS v4: o site público, que é a cara do clube, e os bastidores, onde trabalham a comissão técnica e a secretaria. O torcedor encontra o elenco, a tabela, o calendário, a súmula de cada rodada e a ficha de sócio. A comissão tem o campo onde a escalação é montada por formação, a súmula que alimenta todo o resto, o campeonato, a agenda das quadras e a mensalidade.

Cinco regras sustentam o template, e nenhuma delas é campo gravado. A suspensão é derivada das súmulas em ordem de rodada — três amarelos dão um jogo de gancho e zeram o contador, o vermelho dá um jogo e o vermelho direto dá dois —, então lançar um cartão já muda quem pode ser escalado na rodada seguinte. A escalação recusa o jogador indisponível dizendo exatamente por quê, e deixa entrar com aviso quem está fora da posição natural. A tabela desempata em ordem — pontos, vitórias, saldo, gols pró e, por último, o confronto direto — e mostra o critério que separou cada par, inclusive um par que só o confronto direto resolveu. A reserva é recusada quando bate com outra (dizendo com qual) ou quando o sócio passa do teto semanal. E o sócio com mensalidade vencida além da carência perde o direito de reservar, o que aparece também na carteirinha pública dele. Um elenco de 26 atletas, doze clubes, 22 rodadas com 14 já disputadas, súmulas completas, quatro quadras com cerca de setenta reservas na semana corrente e 180 sócios com seis competências de mensalidade vêm como dados de exemplo, persistidos em `localStorage`, sem backend nenhum.

Prévia ao vivo: https://template.dev.br/preview/sportsclub-angular/

## Telas incluídas

20 telas, cobrindo o site público e a área autenticada:

- Início: próxima partida com contagem regressiva de segundo em segundo, último resultado, mini-tabela, destaques do elenco e a chamada para sócio
- Elenco: jogadores por posição com número, idade, jogos, gols e cartões da temporada
- Jogador: perfil, estatísticas da temporada, histórico de partidas e a ficha de cartões com os amarelos pendentes
- Tabela e resultados: classificação completa com o desempate explicado par a par, mais todas as rodadas e seus resultados
- Partida: as duas escalações, o campo com a formação, gols, cartões e a linha do tempo da súmula
- Calendário: próximos jogos, treinos e eventos do clube, com filtro por tipo
- Seja sócio: planos, benefícios comparados, ficha de adesão e a carteirinha do sócio de demonstração com o direito de reserva
- Login e Registro: telas de autenticação em layout próprio
- Visão geral: aproveitamento, sócios ativos, inadimplência e próxima partida, pontos por rodada e quem está fora da próxima rodada
- Elenco (gestão): CRUD com nome, posição, número, pé, nascimento, contrato e situação física
- Escalação: o campo com a formação escolhida, o banco e a lista de desfalques com o motivo de cada um
- Partidas: o calendário com adversário, mando, local e o caminho para a súmula
- Súmula: gols, assistências, cartões e substituições; ao salvar, recalcula as suspensões
- Campeonato: tabela derivada, artilharia e todas as rodadas da competição
- Quadras: agenda semanal por quadra, reservas, conflitos e o teto semanal
- Sócios: CRUD com plano, situação e o histórico de pagamento em uma gaveta
- Financeiro: mensalidades do mês, inadimplência, receitas e despesas com gráfico mensal
- Configurações: perfil, clube, regras da competição (cartões, teto de reserva, carência), tema e idioma
- Não encontrado: página 404

## Stack

- Angular 19 com componentes standalone e signals
- Tailwind CSS v4 compilado pelo CLI do Tailwind em `src/styles.tw.css`
- `@angular/service-worker` para o PWA instalável
- Angular Router com `loadComponent` preguiçoso e um guard `CanActivateFn`
- Transloco 8 para as traduções (en, es, pt-BR)
- ApexCharts 5 via ng-apexcharts
- TanStack Angular Table 8 nas tabelas ordenáveis de elenco, sócios e mensalidades
- Reactive Forms para a validação
- RxJS 7.8

## Requisitos

- Node.js 18 ou mais novo
- npm

## Como rodar

```bash
npm install
npm start
```

O script `start` compila a folha de estilo do Tailwind e então roda o `ng serve`. A autenticação é simulada em um store de signals, então não há backend. Credenciais de demonstração:

- `tecnico@arena.com.br` / `demo123`

Qualquer e-mail e senha não vazios entram; o par acima é a conta sugerida na tela de login e a dona dos dados de exemplo.

## Build de produção

```bash
npm run build
```

Compila a folha de estilo e depois o bundle do Angular em `dist/`.

## Estrutura do projeto

```
src/app/
├── components/{app,layout,sc,ui}/
├── core/              data (types, mock, query), services, guards, page-title
├── pages/{public,app}/
└── app.routes.ts
src/assets/i18n/       en.json, es.json, pt-BR.json
```

Todo número que aparece na tela sai de `core/data/query.ts`: a contagem de cartões, a lista de desfalques, a classificação com o desempate, a artilharia, o conflito de reserva, as horas da semana e a inadimplência. A semente de `core/data/mock.ts` é determinística (`mulberry32`), então a tabela, as suspensões e as reservas são as mesmas a cada recarga. O estado do clube vive no `ClubService`, um store de signals persistido em `localStorage`.

## Tema e customização

O Tailwind CSS v4 é configurado em CSS, não em arquivo de configuração JavaScript. A folha de estilo importa o Tailwind, declara a variante dark e define os tokens dentro de `@theme`: a fonte Outfit, breakpoints extras e a rampa de cor da marca (`--color-brand-25` até `--color-brand-950`). Os tokens semânticos de superfície usam o prefixo `--tx-`. O dark mode é uma classe no elemento raiz, alternada em runtime e persistida. As formações são dados — as vagas de `4-3-3`, `4-4-2`, `3-5-2` e `4-2-3-1` e as posições que cada vaga aceita ficam nas regras, então acrescentar uma é mudança de dado, não de template.

Como o pipeline de build do Angular não varre os templates inline dos componentes atrás de classes do Tailwind, a folha de estilo é pré-compilada pelo CLI do Tailwind: `src/styles.css` é a entrada (é ela que fixa os globs com `@source`) e `src/styles.tw.css` é o arquivo compilado que o build consome. Os scripts `start`, `dev` e `build` já fazem esse passo; o `npm run tailwind:watch` deixa a compilação rodando enquanto você trabalha.

## Internacionalização

O template vem com três idiomas: inglês, espanhol e português do Brasil. O idioma do navegador é detectado no primeiro acesso e o seletor do cabeçalho guarda a escolha. Os plurais seguem as regras CLDR do idioma ativo, então as contagens saem certas nos três. Datas, moeda, horas e percentuais são formatados por idioma.

## O mesmo sistema em outras tecnologias

O mesmo sistema existe em cinco tecnologias, com as mesmas telas e a mesma identidade visual:

- React 19: https://github.com/danilo62x/sportsclub-react
- Vue 3.5: https://github.com/danilo62x/sportsclub-vue3
- Laravel 11 + Blade: https://github.com/danilo62x/sportsclub-laravel
- HTML estático: https://github.com/danilo62x/sportsclub-html

O catálogo completo, de templates grátis e pagos, está em https://template.dev.br

## Apoie este projeto

Este template é gratuito e licenciado sob MIT. Se ele te poupou tempo, você pode apoiar o trabalho com uma doação em https://template.dev.br/doar?template=sportsclub-angular

## Licença

[MIT](./LICENSE), copyright 2026 Danilo Quinelato.
