# BancoImob

Ferramenta de trabalho para organizar imóveis de temporada, consultar preços cadastrados e preparar ofertas para atendimento.

## Stack
- Vite + JavaScript para a interface responsiva.
- Vercel para hospedagem e deploy a partir do GitHub.
- Supabase Auth + PostgreSQL para login e dados.
- Supabase Storage para fotos dos imóveis.

## O que já existe
- Catálogo de imóveis com capacidade, dormitórios, suítes, comodidades e status.
- Cadastro de preços por diária ou pacote, com período e mínimo de noites.
- Importação revisável por URL do TemporadaLivre ou texto colado.
- Fotos com capa e ordenação; links públicos de vídeos do YouTube, Vimeo ou arquivos MP4/WebM/MOV.
- Montagem de oferta com datas, hóspedes, comodidades, cálculo de preço e cópia para WhatsApp.
- Login por e-mail e senha, sessão persistente e recuperação de senha.
- Interface responsiva com identidade própria em off-white, dourado suave e azul profundo.

## Regras importantes de preço
- O BancoImob não confirma disponibilidade: sempre confirme com o proprietário.
- Um preço sazonal só entra no cálculo automático quando tem datas que cobrem a estadia inteira.
- Preços importados com nome de período, mas sem datas, ficam como referência até que o intervalo seja cadastrado.
- Diárias respeitam o mínimo de noites.
- Se a estadia atravessar períodos com tarifas diferentes, o sistema pede confirmação em vez de inventar um total.
- O preço genérico deve ser identificado como Diária comum ou Diária base e ficar sem datas.

## Importação e mídia
- A importação por URL tenta ler título, descrição, imagens e metadados de vídeo do anúncio.
- Ao salvar um anúncio por link, o BancoImob tenta copiar as fotos para o Supabase Storage para que elas não dependam do link externo original. Se a origem bloquear a cópia, o sistema avisa e mantém o link original como alternativa.
- Alguns anúncios bloqueiam leitura automática; nesses casos, use a opção de colar texto e revise os campos antes de salvar.
- Vídeos são adicionados por link público; o arquivo de vídeo não é enviado ao Storage pelo formulário atual.
- Fotos são enviadas ao Supabase Storage. A configuração atual usa um bucket público para leitura das URLs.

## Configuração local
1. Copie o arquivo .env.example para .env.local.
2. Configure VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY.
3. Rode npm install.
4. Rode npm run dev para desenvolvimento ou npm run build para verificar a versão de produção.

## Segurança e produção
- Nunca coloque service_role, sb_secret_..., senha de banco ou segredo de upload em variáveis VITE_*; elas ficam visíveis no navegador.
- O BancoImob usa tabelas com prefixo mare_, separadas das tabelas do Central Imóveis.
- No projeto Supabase de teste, as políticas atuais permitem acesso compartilhado a usuários autenticados. Antes de convidar outras pessoas ou usar dados reais em produção, migre para um projeto exclusivo do BancoImob e configure políticas por usuário ou organização.
- Revise e confirme manualmente dados, valores, datas e disponibilidade antes de enviar uma oferta ao cliente.
- O catálogo não exibe nem exige código interno de anúncio; os imóveis são identificados pelo ID do banco, sem apresentar esse identificador ao usuário.
- A importação não impõe limite artificial de quantidade de fotos. O sistema tenta copiar todas as imagens detectadas para o Supabase Storage; se alguma cópia falhar, conserva o link original e informa o aviso.
- Os preços importados ficam na área interna de consulta e no cálculo de ofertas do BancoImob. Não devem ser enviados ao Feedback Maker nem incluídos em PDFs/relatórios de feedback destinados a proprietários ou clientes.


## Pesquisa profissional de hospedagem
- Os campos são preenchidos em rascunho; a lista só muda ao clicar em **Pesquisar imóveis**.
- O painel **Filtros de hospedagem** começa recolhido.
- A busca combina texto, bairro, proprietário, tipo, capacidade, dormitórios, suítes, banheiros, distância do mar e comodidades.
- O orçamento é o total da estadia. O sistema escolhe uma diária válida ou um pacote fechado correspondente ao check-in.
- Pacotes nunca são rateados. Bloqueios e reservas são verificados contra o período real calculado.
- Registros antigos sem classificação inequívoca são preservados e não são usados para inventar orçamentos.

## Compartilhamento por WhatsApp
- A mensagem é manual; o fluxo não chama o Gemini.
- O último rascunho fica salvo no navegador, separado por imóvel.
- O link público é acrescentado ao envio caso ainda não esteja no texto.

## Configuração do serviço Gemini
O endpoint server-side é `POST /api/generate-description`. A chave nunca deve ser colocada no JavaScript do navegador nem em variável com prefixo `VITE_`.

1. Acesse o projeto **bancoimob** na Vercel → **Settings → Environment Variables**.
2. Confira se `GEMINI_API_KEY` existe em **Production** e contém uma chave criada no Google AI Studio. Não compartilhe a chave em chats, commits ou arquivos públicos.
3. `GEMINI_MODEL` é opcional; o código usa `gemini-3.8-flash` por padrão.
4. `GEMINI_FALLBACK_MODEL` é opcional; o padrão é `gemini-3.5-flash-lite`, usado quando o modelo principal fica indisponível ou expira.
5. `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` autenticam o usuário. O endpoint valida a sessão antes de chamar o Gemini.
6. Após alterar variáveis, faça novo deploy de Production. Teste editando um imóvel e clicando em **Gerar descrição com IA**.
7. HTTP 401/403 indica chave/permissão; 429 indica quota; 503 ou timeout indica indisponibilidade do provedor. A função agora tenta o modelo alternativo.

## Integração com o Contract Generator
A API de encaminhamento fica no BancoImob: `POST /api/contract-handoff` cria um token temporário e `GET /api/contract-handoff?action=load&token=...` entrega a referência do imóvel.

Variáveis necessárias no projeto Vercel **bancoimob**:
- `VITE_SUPABASE_URL`: URL do Supabase.
- `VITE_SUPABASE_PUBLISHABLE_KEY`: chave publicável para validar a sessão.
- `SUPABASE_SERVICE_ROLE_KEY`: chave administrativa usada somente pela função server-side. Nunca a coloque no navegador ou em variável `VITE_`.

Como testar:
1. No BancoImob, abra um imóvel com o campo **Proprietário** preenchido.
2. Clique em **Gerar contrato** e permita a abertura da nova aba.
3. O BancoImob valida a sessão, cria um token aleatório válido por 20 minutos e armazena somente seu hash em `mare_contract_handoffs`.
4. O Contract Generator usa o token para buscar título, bairro e capacidade. O domínio público do gerador precisa estar em `ALLOWED_ORIGINS` em `api/contract-handoff.js`.
5. Se a API retornar 503, confira as três variáveis acima no projeto **bancoimob**. Se retornar 401, abra o contrato novamente pelo BancoImob para gerar um token novo.

Importante: o encaminhamento e a leitura da referência do imóvel estão implementados. O Contract Generator ainda não possui uma API própria para persistir e reutilizar automaticamente dados de locadores, locatários e contratos. O antigo `save-owner` foi desativado para não continuar gravando dados contratuais no BancoImob. A persistência independente é uma etapa separada.

## Comentários no código
- `src/main.js`: sessão, filtros, regras de preço, disponibilidade, WhatsApp, gestão de preços, calendário, formulário e carregamento de dados têm comentários de seção.
- `api/generate-description.js`: validação de sessão, prompt, chamada ao Gemini, fallback e erros estão documentados.
- `api/contract-handoff.js`: autenticação, token temporário, CORS e acesso server-side ao Supabase estão documentados.
