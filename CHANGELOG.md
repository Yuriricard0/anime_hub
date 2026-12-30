# Histórico

## 0.1.0-dev · 29/12/2026

- Início da base React 19, TypeScript e Vite com PNPM. Rollup fixado em 4.68.3 para instalação offline.
- Prévia responsiva com ilustração SVG e preferência local de tema.
- Estrutura SQL inicial com RLS preparada, ainda sem execução.
- Instalação limpa com cache local, lockfile verificado, build e cinco testes unitários aprovados. Prévia verificada no Edge em 1440×900, 390×844 e 320×640.
- Tailwind indisponível no cache. CSS local provisório. Nenhuma conta conectada.
## 0.2.0-dev · Fase 2

- Adicionados navegação responsiva, carrossel manual, cartões, busca local, detalhes, lista de demonstração persistente, perfil e seleção de datas. Arte gerada para a prévia em public/yomi.png.
- Corrigido o enquadramento dos personagens. Preferência de tema preservada.
- Build verificado com carregador nativo de configuração. Sete testes unitários e cinco larguras no Edge. Falta validar em dispositivo físico e aprovar visualmente.

## 0.3.0-dev · 29/12/2026

- Biblioteca local sem progresso fictício, cadastro manual, filtros, coleção, notas, favoritos, episódios avulsos, histórico e resumo de atividades.
- PDF.js local, leitura contínua, dupla, zoom, marcadores e recuperação de página por identificação do conteúdo.
- Integrações condicionais com Jikan, Supabase e Google Drive. Ainda não validadas online. Segunda migration preparada.
- PWA com manifest, cache seletivo de arquivos públicos e versão automática por build. Atalho Abrir-Yomi.cmd.
- Testes locais de domínio e navegação com PDFs gerados em memória pelo pdf-lib. Autenticação, banco, Android real e publicação permanecem pendentes.

## 0.6.0-dev · 29/12/2026

- Base com Tailwind 4, testes em PostgreSQL local e dependências de teste de interface fixadas no lockfile.
- Sessão local renovável do Google via Supabase, perfil, controle de revisão e migração transacional dos registros. Projeto Supabase conectado, três migrações aplicadas e proprietário cadastrado. Google habilitado como único provedor, com a prévia local cadastrada para retorno.
- Kitsu substitui a consulta ao Jikan. A tela de detalhes reúne relações, equipe, personagens e links disponíveis.
- Agenda do TVmaze por data, semana e mês, com fuso persistente, filtros e contagem regressiva. Acompanhamento de episódios com lacunas.
- Capas próprias, múltiplas coleções por obra, união e remoção de coleções, estante em lista ou grade e ordem manual de volumes.
- Removidos exemplos de progresso da seleção editorial. A biblioteca usa o histórico de cada usuário.
