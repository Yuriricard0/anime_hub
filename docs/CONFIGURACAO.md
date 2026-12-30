# Conectar uma conta privada

O modo local funciona sem login. Para ativar a sincronização, configure um projeto próprio no [Supabase](https://supabase.com/dashboard) e um cliente web no [Google Cloud](https://console.cloud.google.com/auth/clients). Nenhum segredo OAuth deve ser salvo no repositório ou em uma variável VITE_.

Use a origem local http://127.0.0.1:4174 e o callback HTTPS exibido na configuração do provedor Google do seu projeto. Para uso individual, mantenha o cliente em teste e inclua apenas a conta proprietária. Use os escopos OpenID, e-mail e perfil.

## Validação da prévia

O login Google funcionou com a conta proprietária. Uma segunda aba recuperou a sessão e o tema escuro. O retorno ao tema off-white na segunda aba chegou à primeira. Após recarregar, a conta permaneceu conectada. O banco confirmou uma biblioteca da conta e o tema original na revisão 3. O teste usou o mesmo navegador e preservou os títulos e o histórico.

## Como recriar o ambiente em outro projeto

### Supabase e Google

1. Crie um ambiente de teste no Supabase e habilite somente Google como provedor. Desative login anônimo, senha e outros provedores. Configure a restrição de inscrição ao proprietário no backend antes de expor o endereço. As políticas do banco impedem a leitura da biblioteca por outra conta, mas não impedem a criação de usuários no Auth.
2. Em um projeto do Google Cloud, configure a tela de consentimento e o cliente OAuth web. Cadastre a origem http://127.0.0.1:4174 e use no redirecionamento OAuth o callback HTTPS indicado no painel do Supabase. Coloque o segredo do cliente apenas no painel do provedor Google do Supabase. Inclua http://127.0.0.1:4174/ nos retornos permitidos do Supabase. Evite curingas.
3. Em banco de teste vazio, revise e execute os arquivos de supabase/migrations na ordem 0001_profiles.sql, 0002_personal.sql e 0003_library.sql. Se o projeto já tiver as duas primeiras migrações, faça backup e aplique apenas a terceira. Cadastre o proprietário no editor SQL administrativo, substituindo o e-mail de exemplo. Não coloque a conta real no Git.

```sql
insert into private.yomi_owner (email) values ('conta@example.com');
```

4. Copie .env.example para .env.local. Preencha VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY com os valores públicos do projeto. Nunca use a chave service_role. Refaça o build e reinicie o servidor local. As três variáveis VITE_GOOGLE_ são específicas da integração do Drive, dispensáveis para o login.
5. Entre por Perfil, adicione um título e aguarde o envio. Teste a mesma conta em outro perfil de navegador. Confirme sincronização, conflito de revisão e saída. Confirme que usuários anônimos e uma segunda conta de teste não conseguem consultar ou editar dados. Na prévia local, confirme que a sessão retorna depois de recarregar e deixa de retornar depois de sair. A biblioteca da conta começa vazia e não importa automaticamente a biblioteca local. O teste PostgreSQL local usa identidades simuladas e não comprova estas etapas.

## Google Drive

1. Ative Drive API e Google Picker API no projeto Google do cliente OAuth. Preencha VITE_GOOGLE_CLIENT_ID com o ID web, VITE_GOOGLE_PROJECT_NUMBER com o número do projeto e VITE_GOOGLE_PICKER_API_KEY com uma chave limitada à API Picker e às origens autorizadas. As variáveis VITE_ são visíveis no navegador.
2. Refaça o build. Entre na conta e abra um mangá cadastrado. Conecte o Drive com a mesma conta Google. O app solicita openid e drive.file. Use uma pasta privada. Escolher uma pasta não autoriza todos os arquivos internos.
3. Comece com PDFs pequenos de sua autoria. Teste o envio, cancelamento, recuperação de rede, vínculo de arquivos existentes e atualização da pasta. Verifique privacidade e ausência de duplicação no Drive. Abertura local e envio ao Drive são ações separadas.
4. Confirme a retomada no segundo dispositivo e que desvincular preserva o arquivo original. Nenhum teste externo foi executado nesta entrega.

## Catálogo

A seleção inicial dispensa rede. Buscas, fichas e capas externas usam o Kitsu. Consultar grade envia as datas ao TVmaze para consultar a TV japonesa. O filtro de títulos pessoais é aplicado no navegador. A integração local usa o servidor da prévia. Os provedores podem limitar o uso ou omitir campos. O filtro de estúdio considera apenas a página recebida.

## PWA e produção

Para testar a instalação, use um navegador compatível no localhost ou em origem HTTPS. A porta 4174 é local ao computador e não abre no Android por meio do endereço 127.0.0.1 do telefone. Para o Cloudflare Pages, configure Node 24, PNPM 11.25.0, build pnpm run build e pasta dist. Configure as variáveis públicas antes do build e cadastre a origem HTTPS nas integrações. Revise acesso e permissões antes de qualquer publicação. O servidor de prévia não deve ser exposto na rede.

## Android

A implementação nativa ainda requer Capacitor, Android Studio, SDK, JDK, registro do pacote, certificado de assinatura, login por Credential Manager e autorização nativa do Drive. O OAuth web desta prévia não deve ser usado dentro da WebView. Só gerar APK de distribuição após confirmar permissões, seleção de PDFs, gestos, retorno, instalação, atualização e identificação da mesma conta. Manter o keystore fora do repositório.

## Referências

- [Supabase e Google](https://supabase.com/docs/guides/auth/social-login/auth-google)
- [PKCE](https://supabase.com/docs/guides/auth/sessions/pkce-flow)
- [Permissões do Drive](https://developers.google.com/workspace/drive/api/guides/api-specific-auth)
- [Uploads do Drive](https://developers.google.com/workspace/drive/api/guides/manage-uploads)
- [Kitsu](https://kitsu.app/)
- [TVmaze](https://www.tvmaze.com/api) · [CC BY-SA](https://creativecommons.org/licenses/by-sa/4.0/)
