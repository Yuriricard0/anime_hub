# Yomi · Anime & Manga Hub

Versão 0.6.0-dev para uso pessoal. React 19, TypeScript, Vite, Tailwind CSS 4, CSS local, PDF.js. O nome Yomi é provisório.

## Usar no Windows

Na primeira execução, instale Node.js 24 e pnpm 11.25.0 e rode estes comandos no terminal.

```sh
git clone https://github.com/Yuriricard0/anime_hub.git
cd anime_hub
pnpm install --frozen-lockfile
node --run build
```

O modo local funciona sem credenciais. Para usar sua própria conta Google, siga [a configuração do Supabase](docs/CONFIGURACAO.md) e refaça o build. Mantenha `.env.local`, arquivos de credenciais, PDFs e cópias da biblioteca fora do repositório.

Abra Abrir-Yomi.cmd na raiz ou acesse http://127.0.0.1:4174/ com a prévia em execução. Mantenha a janela aberta. O atalho reutiliza o servidor se ele já estiver ativo. A distribuição local usa dist e precisa das dependências instaladas. Manter o mesmo protocolo, endereço, porta e perfil do navegador é importante para encontrar os dados locais.

1. Em Animes ou Mangás, procure um título da seleção, cadastre manualmente ou use Buscar no Kitsu. Em Mais filtros, selecione ano, temporada, gênero e formato. A disponibilidade dos campos varia conforme a obra.
2. Escolha Minha lista e depois Abrir na lista. Na biblioteca, selecione a obra para editar status, nota, favoritos e capa. Separe coleções por vírgulas. Para renomear, juntar ou remover uma coleção, filtre pelo nome e abra Organizar coleção. No celular, a biblioteca fica em Perfil.
3. Em Animes, +1 preenche o primeiro episódio pendente. Aplicar substitui a seleção por uma sequência. Em Calendário, escolha Dia, Semana ou Mês e use Consultar grade. Confira o fuso. Os horários são previsões para a televisão japonesa. Em Mangás, abra um PDF próprio ou solte vários arquivos na área indicada. O leitor reconhece o conteúdo do arquivo mesmo que o nome mude.
4. Toque na página para alternar os controles. Use as setas do teclado, a barra de página ou os gestos. Na leitura contínua, role a tela. Depois de recarregar, selecione de novo o mesmo PDF local para retomar.
5. Em Perfil, confira seus registros e exporte o JSON para guardar uma cópia privada de metadados. O JSON inclui anotações, capas personalizadas e IDs, sem arquivos PDF ou credenciais. Não há restauração automática nesta versão.

No modo local o navegador guarda dados em yomi.personal.v1. Limpar os dados do site ou usar janela anônima pode causar perda. A biblioteca Google é separada. Se usou a prévia da fase 2, Biblioteca permite trazer os títulos daquela seleção explicitamente, sem dados fictícios. A arte e os títulos de destaque são uma seleção editorial local. Os avanços vêm dos registros do usuário.

## Desenvolvimento

Node 24 e PNPM 11.25.0. No PowerShell local use .\pnpm-local.ps1 para chamar o PNPM se necessário.

```sh
pnpm install --frozen-lockfile
node --run test
node --run build
node --run preview -- --host 127.0.0.1 --port 4174 --strictPort
```

O build faz a checagem TypeScript, gera dist e dá ao cache do service worker uma versão baseada no conteúdo. Para desenvolver, node --run dev recompila em dist-dev e serve na porta 5173. Atualize a aba após mudanças. O comando node --run dev:vite usa o otimizador padrão, que pode exigir acesso a diretórios superiores. Após mudar .env.local, refaça o build e reinicie a prévia.

O comando node --run test inclui o teste das três migrações em PostgreSQL local descartável e os testes de sessão com respostas simuladas. Para conferir os provedores públicos, use node --run test:online. Para testar a navegação com a prévia da porta 4174 ativa, use node --run test:ui em um ambiente que permita o Edge. A última etapa requer rede. Playwright e pdf-lib são dependências de desenvolvimento.

public/pdf contém a distribuição Apache 2.0 do pdfjs-dist 5.6.205 com arquivos de licença. Atualize módulo e worker juntos. O leitor usa apenas renderização em canvas.

## Integrações e distribuição

Consulte docs/CONFIGURACAO.md para contas, autorização e validação externa. Consulte ROADMAP.md para limitações. O pacote estático dist pode ser testado no Cloudflare Pages depois de configurar o ambiente. Nenhum deploy foi realizado. A versão instalável via navegador é uma PWA. O projeto nativo Capacitor e o APK ainda estão pendentes.
