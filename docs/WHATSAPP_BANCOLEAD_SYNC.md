# Sincronização WhatsApp → BancoLead

O webhook do AutoResponder (`api/whatsapp-autoresponder.js`) qualifica o
cliente no WhatsApp e espelha a qualificação no BancoLead, no mesmo projeto
Supabase (`ctfmuvtvjvlzjiapyrdh`). Nenhuma migration foi necessária: o sync
usa apenas o schema já existente do BancoLead.

## Fluxo

1. O AutoResponder recebe a mensagem, carrega o histórico e o catálogo e
   pergunta ao Gemini.
2. O Gemini responde JSON com `reply`, `pause_bot` e `qualificacao`
   (extração estruturada — ver abaixo). A extração nunca quebra a resposta:
   se o JSON da qualificação falhar, o bot responde normalmente e o sync
   roda com a qualificação vazia.
3. A resposta do bot é salva em `whatsapp_bot_messages` (e `bot_paused`
   é marcado, quando for o caso).
4. Depois disso roda `syncToBancoLead(...)`, best-effort: tem try/catch
   próprio, teto de 20 s (para não segurar o webhook) e qualquer erro só
   é logado. A sincronização nunca altera o payload de resposta ao cliente.

## Chave de identidade: o telefone

- Normalização: só dígitos.
- Chave canônica: **últimos 11 dígitos** quando houver 11+ dígitos. O JID
  do WhatsApp traz `55 + DDD + número` (13 dígitos) e o cadastro manual do
  BancoLead pode ter só `DDD + número` (11 dígitos); os últimos 11 casam
  os dois formatos.
- A busca é `GET bancolead_leads?select=id,name,phone,source&limit=300` com
  casamento local pela chave canônica (comparando também o telefone
  normalizado). **Nunca se cria um lead novo por mensagem**: a busca por
  telefone é a garantia — a 2ª mensagem do mesmo telefone casa com o mesmo
  lead.
- Telefone gravado: com DDI, ex.: `+5511998887766`.

## O que vai para cada tabela

### `bancolead_leads`

| Campo | Origem |
| --- | --- |
| `workspace_id` | `BANCOLEAD_WORKSPACE_ID` ou descoberto (ver abaixo). Nunca inventado. |
| `name` | Nome informado na conversa; se não houver, `WhatsApp +55...` (identificador visível). |
| `phone` | Telefone com DDI (`+55...`). |
| `source` | `'whatsapp'` (só na criação). |
| `notes` | `'Lead qualificado pelo WhatsApp (AutoResponder). Nome não confirmado.'` — só quando o lead é criado sem nome. |

Regra de nome: se o lead já existe com o placeholder de telefone
(`WhatsApp +55...`) e depois chega um nome real, o nome é atualizado.
**Nunca** se sobrescreve um nome confirmado com placeholder.

### `lead_search_profiles` (modalidade `temporada`, status `ativo`)

- Busca: `lead_id` + `modalidade=temporada` + `status=ativo`, o mais
  recente por `updated_at`. Se não existir, cria com `regras={}` de base.
- Se existir, atualiza **somente os campos informados** na qualificação.
  Campo não informado (null) **não apaga** o que já existe.
- `localizacoes`: união com as existentes, sem duplicar (comparação sem
  diferenciar maiúsculas/minúsculas).
- `comodidades`: merge — só valores `true` informados somam; o resto fica.
- `observacoes`: a nova observação é acrescentada à anterior (separada por
  quebra de linha), com no máximo ~1000 caracteres; nunca apaga a anterior.

Campos mapeados da qualificação:

| Qualificação | Perfil |
| --- | --- |
| `checkin` / `checkout` | `data_checkin` / `data_checkout` |
| `hospedes` | `hospedes` |
| `dormitorios_min` / `suites_min` | `dormitorios_min` / `suites_min` |
| `distancia_praia_max_m` | `distancia_praia_max_m` |
| `localizacoes` | `localizacoes` (união) |
| `comodidades` | `comodidades` (merge) |
| `observacoes` | `observacoes` (acréscimo) |

### Orçamento — regra importante

- `orcamento_tipo = 'total'` ou `'pacote'` → o valor é o total do período e
  grava `orcamento_max`.
- `orcamento_tipo = 'diaria'` → **não** grava `orcamento_max` (valor por
  noite não é teto do período); o valor e o tipo ficam só em `regras`.
- `orcamento_tipo` é registrado exatamente como o cliente informou, sem
  converter diária em total nem o contrário.

### `regras` (jsonb do perfil)

Sempre gravado (merge com as regras existentes):

```json
{
  "origem": "whatsapp",
  "whatsapp_conversation_key": "chat:5511998887766@c.us",
  "whatsapp_phone": "+5511998887766",
  "whatsapp_atualizado_em": "2026-12-11T20:00:00.000Z",
  "nome_confirmado": false,
  "orcamento_tipo": "diaria",
  "orcamento_valor": 800,
  "adultos": 2,
  "criancas": 1,
  "pet": true,
  "acessibilidade": null,
  "whatsapp_ultimas_mensagens": [
    { "role": "cliente", "message": "..." },
    { "role": "atendente", "message": "..." }
  ]
}
```

São as últimas 3 mensagens do histórico (`role`/`message`).

## Extração da qualificação (Gemini)

O prompt pede `qualificacao` com estes campos — só com o que foi informado
na conversa; ausentes = `null`, nunca inventar:

`nome`, `checkin` (YYYY-MM-DD), `checkout`, `hospedes`, `adultos`,
`criancas`, `dormitorios_min`, `suites_min`, `orcamento_valor`,
`orcamento_tipo` (`"diaria" | "total" | "pacote" | null`),
`localizacoes` (array de praias/bairros), `distancia_praia_max_m`,
`comodidades` (`piscina`, `churrasqueira`, `area_gourmet`, `servico_praia`,
`pet`, `acessibilidade`), `observacoes`.

`maxOutputTokens` subiu de 800 para 1400 para acomodar o objeto extra
(a resposta continua curta). A saída passa por `sanitizeQualification()`,
que descarta qualquer valor fora do formato esperado (datas inválidas,
números não positivos, `orcamento_tipo` fora do conjunto).

## Workspace

1. `BANCOLEAD_WORKSPACE_ID` (opcional, ver `.env.example`).
2. Sem a variável, o sync busca `crm_workspace_members` via service_role e
   usa o workspace **somente se houver exatamente 1 workspace distinto**.
3. Com 0 ou 2+ workspaces e sem a variável, a sincronização é abortada
   com log — nunca se inventa `workspace_id`.

## Regras de não-invenção

- Nome de pessoa nunca é inventado: sem nome informado, o lead nasce como
  `WhatsApp +55...` e `nome_confirmado=false` em `regras`.
- Nenhum campo da qualificação é deduzido ou completado com dados do
  catálogo; o que não foi informado fica `null` e não apaga dado anterior.
- Nenhum dado do BancoLead volta para a conversa do WhatsApp.

## Arquivos

- `api/whatsapp-autoresponder.js` — prompt estendido, funções puras
  (`normalizePhoneDigits`, `canonicalPhoneKey`, `formatPhoneWithDdi`,
  `isPlaceholderLeadName`, `sanitizeQualification`, `decideBudget`,
  `mergeSearchProfile`, `buildBancoLeadRegras`) e `syncToBancoLead`.
- `.env.example` — `BANCOLEAD_WORKSPACE_ID` (opcional).
- Este documento.

## Pendências / limites conhecidos

- A busca de leads traz até 300 registros (`limit=300`) e casa em memória;
  se a base crescer muito, vale trocar por uma busca filtrada no servidor.
- O sync não foi testado contra o Supabase ao vivo (sem acesso); os testes
  locais cobrem as funções puras (normalização, merge, orçamento).
- Se houver mais de um workspace no BancoLead, definir
  `BANCOLEAD_WORKSPACE_ID` na Vercel é obrigatório.
