# Roadmap · Yomi 0.6.0-dev

## Fases 1 a 6

| Fase | Implementação e evidência | Limites da verificação |
|---|---|---|
| 1 · Fundação | React, TypeScript, Vite, Tailwind, PNPM, instalação congelada, build e três migrações testadas no PostgreSQL local | As credenciais de cada instalação ficam fora do Git. |
| 2 · Interface | Temas off-white e escuro, busca, navegação, diálogos, teclado e leiaute responsivo. Cinco larguras verificadas em rodada anterior e fluxos adicionais em tela estreita e desktop | O post de referência no X não abriu. A rodada completa de regressão visual final foi interrompida pelo controle de telemetria do ambiente. |
| 3 · Conta | Supabase em São Paulo, três migrações aplicadas e Google como único provedor. Login real, restauração ao recarregar e sincronização do tema nas duas direções entre duas abas validados. A preferência off-white foi confirmada no banco. | As abas compartilham o navegador. Falta testar em dois dispositivos físicos. |
| 4 · Catálogo | Kitsu com buscas e filtros combinados, temporadas, paginação, fichas, trailer, equipe, personagens, obras relacionadas, sugestões e links oficiais | Dados variam por título. Estúdio filtra a página atual. Sinopses podem vir em outro idioma. |
| 5 · Animes | Episódios individuais ou em sequência, próximo pendente, status, notas, favoritos, histórico, agenda diária, semanal e mensal, fuso e contagem regressiva | Grade da TV japonesa do TVmaze. A correspondência por nomes pode omitir obras e não indica o lançamento em streaming no Brasil. |
| 6 · Mangás | Cadastro manual e por busca, capas, detalhes, coleções, grade e lista, filtros, ordenação, capítulos e volumes. Persistência local testada | A sincronização depende da fase 3. Os testes de arquivos privados do Drive pertencem à fase 7. |

## Fases seguintes preservadas

| Fase | Entrega atual | Critérios ainda pendentes |
|---|---|---|
| 7 · Drive | Autorização, Picker, pastas, upload em lote retomável na sessão, cota e atualização assistida | Teste real com Drive privado, movimentação e substituição, lixeira, detecção de mudanças e gestão completa de pastas |
| 8 · Leitor | PDF local testado, páginas simples e duplas, contínua, zoom, retomada e marcadores | Provar intervalos autenticados, testar PDFs grandes e corrompidos, preferências entre dispositivos e gestos em aparelho real |
| 9 · Início e perfil | Retomada por atividade, favoritos, estatísticas básicas e histórico | Gráficos mensais, lançamentos, gêneros, tempo estimado e dados reais Google |
| 10 · PWA e Android | Manifest, ícones, cache seletivo e interface offline no Edge | Instalação em aparelho, Capacitor, login nativo, APK assinado e sincronização |
| 11 · Qualidade | Testes unitários e de navegador em cinco larguras | Validar os sete fluxos críticos com serviços reais e telefone, permissões, falhas e performance |
| 12 · Publicação | Build estático e instruções | Configuração produção, validação, deploy, assinatura e entrega V1.0 |
