# Arquitetura do Yomi 0.6

## Cliente

src/main.tsx monta a aplicação. src/app/App.tsx lida com rotas por fragmento, navegação, destaque e diálogo. src/features reúne catálogo, biblioteca, arquivos, obra e leitor. src/components agrupa controles compartilhados. src/styles reúne temas, utilitários Tailwind e regras por tela. O CSS recorta ilustrações de public/yomi.png. O layout responsivo usa navegação inferior em telas estreitas.

## Dados

- src/services/library.ts define obras, entradas, volumes e eventos. IDs de seleção local, cadastro manual, MyAnimeList legado e Kitsu usam origens distintas. Os destaques locais referenciam IDs do Kitsu para evitar duplicação. O acompanhamento admite lacunas nos episódios. Um favorito é independente do status.
- O modo local guarda um documento de metadados no localStorage da origem. Salva os dados do tema à parte. O evento storage propaga mudanças entre abas. Ao detectar uma edição em curso, a aba avisa e bloqueia a sobreposição. Não há criptografia local nem mesclagem simultânea. Use perfil privado do navegador.
- src/services/account.ts usa Supabase Auth com OAuth Google e PKCE. Só o verificador de redirecionamento vive temporariamente no sessionStorage. A prévia local usa /auth/yomi em scripts/session.mjs para trocar o código e validar o proprietário. O token de acesso fica em memória e o de renovação em cookie HttpOnly e SameSite Strict restrito à rota. O identificador do cookie inclui projeto e porta. O servidor aceita requisições da própria origem de loopback. Em hospedagem estática fora do computador, a sessão fica em memória e novo carregamento exige login.
- 0001 cria profiles e user_settings. 0002 restringe acesso ao proprietário configurado em private.yomi_owner. 0003 migra o documento original para tabelas com RLS de obras, episódios, arquivos, coleções e histórico. personal_library mantém a revisão e as preferências. load_yomi recompõe o documento. save_yomi valida o proprietário e a revisão, regrava os itens dentro de uma transação e atualiza o perfil e o tema. Esta abordagem prioriza bibliotecas individuais pequenas. Faça backup antes da migração.
- useLibrary.ts envia revisões pelo RPC save_yomi, compara versão e oferece escolher entre cópias divergentes. O envio automático tem atraso de 450 ms. A consulta usa eventos da aba, retorno de rede e intervalo de 20 segundos. Conflitos são resolvidos para a biblioteca inteira. Não há mesclagem de itens ou fila persistente para alterações da nuvem. A exportação permite preservar uma cópia antes da resolução.

## Integrações

catalog.ts consulta o Kitsu com cache em memória, intervalo mínimo e páginas de 12 resultados. Sinopses são texto. calendar.ts consulta a grade japonesa do TVmaze, incluindo os dias adjacentes para converter os horários ao fuso escolhido. O filtro pessoal usa nomes alternativos quando disponíveis. Os horários podem mudar e a grade pode omitir títulos.

Na prévia localhost, scripts/discovery.mjs limita os GETs a consultas de metadados, capas e grade, sem encaminhar cabeçalhos do navegador. Fora da prévia, endpoints.ts escolhe as URLs públicas dos provedores.

drive.ts carrega o Google Identity Services sob demanda, confere a identidade Google e solicita drive.file. A permissão é separada do login do Yomi. O token fica em memória. Envio direto por blocos de 4 MiB, confirmação de destino, seleção explícita, verificação de pastas compartilhadas e retomada limitada à tarefa atual. O Drive é o único armazenamento persistente de PDFs. Desvincular preserva o arquivo.

pdf.ts valida o cabeçalho e identifica o arquivo local pelo conteúdo. A identificação e a abertura local leem o arquivo inteiro em memória. Arquivos grandes exigem validação em aparelho físico. Para o Drive, PDF.js recebe URL autenticada e pode pedir intervalos. Reader.tsx desenha páginas sob demanda. O modo contínuo limita os canvases às vizinhanças da página atual e estima a altura pela primeira página. Arquivos com tamanhos de página mistos podem apresentar margens maiores.

O service worker usa lista explícita de arquivos estáticos do próprio domínio. Não registra requests com parâmetros, credenciais de autorização ou URLs de terceiros. A interface offline não inclui conteúdo privado do Drive. Feche as abas antigas para ativar uma nova versão instalada.
