/* Endpoint server-side: valida a sessão Supabase e chama o Gemini sem expor a chave ao navegador. */
const MAX_BODY = 24000;
export const config = { maxDuration: 60 };
const clean = value => String(value ?? '').trim().slice(0, 4000);


/* ===== Classificação de cômodo por foto (Gemini visão) =====
 * Rota: POST /api/classify-photos (rewrite para ?__route=classify-photos).
 * Só logado; corretor só classifica foto dele, admin classifica todas.
 * Só etiqueta foto SEM ambiente: correção manual nunca é sobrescrita.
 * Lote pequeno (máx. 6) pra respeitar a cota gratuita. */
const ROOM_SLUGS = ['fachada','piscina','sala','cozinha','suite','quarto','banheiro','varanda','churrasqueira','sauna','area-externa','garagem','vista','outros'];
const ADMIN_EMAIL = 'andrebronca60@gmail.com';
const ROOM_PROMPT = [
  'Você classifica fotos de imóveis de temporada. Olhe a foto e responda com UMA palavra da lista, sem explicação:',
  ROOM_SLUGS.join(', ') + '.',
  'Guia: fachada = frente/exterior da casa ou prédio; piscina = piscina é o assunto principal; sala = estar/jantar/TV; cozinha = cozinha ou copa; suite = quarto com banheiro privativo visível (porta/vão de banheiro no mesmo ambiente); quarto = dormitório sem banheiro visível; banheiro = banheiro/lavabo; varanda = varanda, sacada ou terraço coberto; churrasqueira = churrasqueira ou área gourmet; sauna = sauna; area-externa = quintal, jardim, deck ou área externa sem piscina como assunto; garagem = garagem/vagas; vista = paisagem, mar ou vista sem cômodo; outros = qualquer outra coisa.',
  'Responda só a palavra da lista.'
].join('\n');

function thumbUrl(url) {
  const u = String(url || '');
  if (u.includes('/storage/v1/object/public/')) {
    return u.replace('/storage/v1/object/public/', '/storage/v1/render/image/public/') + (u.includes('?') ? '&' : '?') + 'width=640&quality=70';
  }
  return u;
}

async function fetchImage(url) {
  for (const candidate of [thumbUrl(url), url]) {
    try {
      const r = await fetch(candidate, { signal: AbortSignal.timeout(12000), headers: { 'User-Agent': 'BancoImob/1.0' } });
      if (!r.ok) continue;
      const type = String(r.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
      if (!/^image\/(jpeg|png|webp|gif|avif)$/.test(type)) continue;
      const buf = Buffer.from(await r.arrayBuffer());
      if (!buf.length || buf.length > 5 * 1024 * 1024) continue;
      return { mimeType: type === 'image/avif' ? 'image/jpeg' : type, data: buf.toString('base64') };
    } catch { /* tenta a próxima */ }
  }
  return null;
}

async function classifyOne(photo, geminiKey) {
  const image = await fetchImage(photo.url);
  if (!image) return { id: photo.id, ok: false, error: 'Não consegui baixar a foto.' };
  const model = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
  const fallbackModel = process.env.GEMINI_FALLBACK_MODEL || 'gemini-3.5-flash-lite';
  const call = async modelName => {
    const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(modelName) + ':generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': geminiKey },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: ROOM_PROMPT }, { inlineData: image }] }],
        generationConfig: { maxOutputTokens: 16, temperature: 0 }
      }),
      signal: AbortSignal.timeout(25000)
    });
    const result = await response.json().catch(() => ({}));
    return { response, result };
  };
  let attempt = await call(model);
  if (!attempt.response.ok && [404, 429, 500, 502, 503, 504].includes(attempt.response.status) && fallbackModel !== model) {
    attempt = await call(fallbackModel);
  }
  if (!attempt.response.ok) {
    const msg = attempt.result?.error?.message || ('HTTP ' + attempt.response.status);
    return { id: photo.id, ok: false, error: 'Gemini recusou (' + attempt.response.status + '): ' + msg };
  }
  const raw = (attempt.result.candidates?.[0]?.content?.parts || []).map(part => part.text || '').join(' ').trim().toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z-]/g, '');
  const slug = ROOM_SLUGS.includes(raw) ? raw : (ROOM_SLUGS.find(s => raw.includes(s)) || '');
  if (!slug) return { id: photo.id, ok: false, error: 'A IA não reconheceu o cômodo.' };
  return { id: photo.id, ok: true, ambiente: slug };
}

async function handleClassifyPhotos(req, res, { supabaseUrl, supabaseKey, geminiKey }) {
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!serviceKey) return res.status(503).json({ error: 'SUPABASE_SERVICE_ROLE_KEY não configurada no servidor.' });
  const authorization = String(req.headers.authorization || '');
  if (!/^Bearer\s+\S+/i.test(authorization)) return res.status(401).json({ error: 'Entre novamente no BancoImob.' });
  const authResponse = await fetch(supabaseUrl + '/auth/v1/user', { headers: { apikey: supabaseKey, Authorization: authorization } });
  if (!authResponse.ok) return res.status(401).json({ error: 'Sua sessão expirou. Entre novamente.' });
  const user = await authResponse.json().catch(() => ({}));
  const isAdmin = String(user.email || '').toLowerCase() === ADMIN_EMAIL;
  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const ids = [...new Set((Array.isArray(body.photoIds) ? body.photoIds : []).map(x => String(x || '').trim()).filter(x => /^[0-9a-f-]{36}$/i.test(x)))].slice(0, 6);
  if (!ids.length) return res.status(400).json({ error: 'Nenhuma foto informada.' });
  const svc = { apikey: serviceKey, Authorization: 'Bearer ' + serviceKey };
  const listResponse = await fetch(supabaseUrl + '/rest/v1/mare_fotos_imovel?select=id,imovel_id,user_id,url,legenda,ambiente&id=in.(' + ids.join(',') + ')', { headers: svc });
  if (!listResponse.ok) return res.status(502).json({ error: 'Não consegui ler as fotos no banco.' });
  const photos = await listResponse.json().catch(() => []);
  const results = [];
  const queue = [];
  for (const id of ids) {
    const photo = photos.find(p => p.id === id);
    if (!photo) { results.push({ id, ok: false, error: 'Foto não encontrada.' }); continue; }
    if (!isAdmin && photo.user_id !== user.id) { results.push({ id, ok: false, error: 'Foto de outro corretor.' }); continue; }
    if (photo.ambiente) { results.push({ id, ok: true, ambiente: photo.ambiente, skipped: true }); continue; }
    if (/^video(?::|$)/i.test(String(photo.legenda || '')) || /\.(mp4|webm|mov|m4v)(?:$|\?)/i.test(String(photo.url || ''))) {
      results.push({ id, ok: false, skipped: true, error: 'Vídeo não é etiquetado.' }); continue;
    }
    queue.push(photo);
  }
  let cursor = 0;
  const worker = async () => {
    while (cursor < queue.length) {
      const photo = queue[cursor++];
      try {
        const classified = await classifyOne(photo, geminiKey);
        if (!classified.ok) { results.push(classified); continue; }
        /* Grava só se continua sem etiqueta: manual feita no meio do
         * caminho vence a automática. ambiente_fonte é opcional
         * (migration); sem a coluna, grava só o ambiente. */
        const patch = async payload => fetch(supabaseUrl + '/rest/v1/mare_fotos_imovel?id=eq.' + photo.id + '&ambiente=is.null', {
          method: 'PATCH',
          headers: { ...svc, 'Content-Type': 'application/json', Prefer: 'return=representation' },
          body: JSON.stringify(payload)
        });
        let saved = await patch({ ambiente: classified.ambiente, ambiente_fonte: 'ia' });
        if (!saved.ok) saved = await patch({ ambiente: classified.ambiente });
        const rows = saved.ok ? await saved.json().catch(() => []) : [];
        if (rows.length) results.push({ id: photo.id, ok: true, ambiente: classified.ambiente });
        else results.push({ id: photo.id, ok: true, skipped: true, error: 'Já tinha etiqueta.' });
      } catch (error) {
        results.push({ id: photo.id, ok: false, error: 'Falha ao classificar: ' + (error?.message || 'erro') });
      }
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  return res.status(200).json({ results });
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método não permitido.' });
  const supabaseUrl = String(process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '').replace(/\/$/, '');
  const supabaseKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_PUBLISHABLE_KEY || '';
  const geminiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '';
  if (!supabaseUrl || !supabaseKey) return res.status(503).json({ error: 'A autenticação do serviço não está configurada.' });
  if (!geminiKey) return res.status(503).json({ error: 'Configure GEMINI_API_KEY nas variáveis de ambiente da Vercel.' });
  if (String(req.query?.__route || '') === 'classify-photos') {
    try { return await handleClassifyPhotos(req, res, { supabaseUrl, supabaseKey, geminiKey }); }
    catch (error) { console.error('[BancoImob classify-photos]', error?.message || error); return res.status(502).json({ error: 'Não foi possível etiquetar as fotos agora.' }); }
  }

  const authorization = String(req.headers.authorization || '');
  if (!/^Bearer\s+\S+/i.test(authorization)) return res.status(401).json({ error: 'Entre novamente no BancoImob para usar a IA.' });
  try {
    const authResponse = await fetch(supabaseUrl + '/auth/v1/user', {
      headers: { apikey: supabaseKey, Authorization: authorization }
    });
    if (!authResponse.ok) return res.status(401).json({ error: 'Sua sessão expirou. Entre novamente.' });
    const raw = typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {});
    if (raw.length > MAX_BODY) return res.status(413).json({ error: 'Os dados enviados ultrapassam o limite permitido.' });
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const p = body.property && typeof body.property === 'object' ? body.property : {};
    const facts = {
      nome: clean(p.titulo), bairro: clean(p.bairro), tipo: clean(p.tipo_imovel),
      hospedes: clean(p.capacidade), dormitorios: clean(p.dormitorios), suites: clean(p.suites),
      banheiros: clean(p.banheiros), vagas: clean(p.vagas), area_util_m2: clean(p.area_m2),
      distancia_mar_m: clean(p.distancia_praia), camas: clean(p.camas),
      comodidades: Array.isArray(p.comodidades) ? p.comodidades.map(clean).filter(Boolean).slice(0, 40) : [],
      checkin: clean(p.checkin), checkout: clean(p.checkout), regras: clean(p.regras),
      observacoes: clean(p.observacoes),
      caracteristicas: Object.entries(p).filter(([k,v]) => /^(ar_condicionado|wifi|pet_friendly|piscina_privativa|cozinha_equipada|maquina_lavar|sala_jogos|berco_infantil|varanda|vista_mar)$/.test(k) && v === true).map(([k]) => k)
    };
    if (!facts.nome && !facts.bairro && !facts.comodidades.length && !facts.dormitorios && !facts.observacoes) {
      return res.status(400).json({ error: 'Preencha algumas características antes de gerar a descrição.' });
    }
    const mode = body.mode === 'whatsapp' ? 'whatsapp' : 'description';
    const prompt = mode === 'whatsapp' ? [
      'Escreva uma mensagem curta em português brasileiro para um corretor apresentar este imóvel a um cliente pelo WhatsApp.',
      'Use tom natural, seguro, cordial e profissional, sem parecer publicidade exagerada ou texto automático.',
      'Apresente os principais diferenciais confirmados em 2 a 4 frases curtas.',
      'Use exclusivamente os fatos do JSON. Não invente preço, disponibilidade, localização exata, vista, equipamentos, serviços, regras ou capacidade.',
      'Não mencione informações ausentes. Não inclua saudações com nome, pois o nome do cliente não foi informado.',
      'Não inclua link, telefone, emojis em excesso, título, aspas ou markdown; o aplicativo acrescentará o link do anúncio.',
      'Retorne somente a mensagem pronta para revisão.',
      'Dados confirmados do imóvel:',
      JSON.stringify(facts)
    ].join('\\n\\n') : [
      'Você está escrevendo o texto de um anúncio de locação por temporada na região de Juquehy e São Sebastião, no Litoral Norte de São Paulo. Quem lê está imaginando as férias dele: escreva para essa pessoa.',
      'Escreva em português brasileiro, com palavras naturais e confortáveis, como quem recebe um hóspede em casa: convidativo e sensorial, sem exagero.',
      'Use exclusivamente os fatos do JSON. Não invente, não deduza e não prometa nada que não esteja informado.',
      'Não invente localização exata, distância, vista, equipamentos, serviços, regras ou capacidade — use apenas o bairro informado no JSON.',
      'Não use clichês de anúncio nem frases prontas de texto automático, como "refúgio paradisíaco", "um verdadeiro paraíso", "momentos inesquecíveis", "não perca essa oportunidade" ou "perfeito para relaxar". Não use superlativos vazios nem adjetivos em excesso: no máximo um adjetivo por ideia, e deixe os fatos e as sensações concretas falarem.',
      'Não use emojis, preço, disponibilidade ou dados de contato.',
      'Se um dado estiver ausente, simplesmente não o mencione. Não fale que está ausente.',
      'Organize em 2 a 4 parágrafos curtos, com ritmo confortável de leitura. Comece pelo que o hóspede sente ao chegar, depois apresente a casa e os espaços.',
      'Retorne somente o texto final da descrição, sem título, aspas ou markdown.',
      'Dados confirmados do imóvel:',
      JSON.stringify(facts)
    ].join('\n\n');
    // Modelo principal e alternativa: reduz impacto de indisponibilidade temporária do provedor.
    const model = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
    const fallbackModel = process.env.GEMINI_FALLBACK_MODEL || 'gemini-3.5-flash-lite';
    // Cada tentativa tem timeout próprio para reservar tempo suficiente à alternativa dentro do limite da função.
    const requestModel = async modelName => {
      const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(modelName) + ':generateContent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': geminiKey },
        body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { maxOutputTokens: 900 } }),
        signal: AbortSignal.timeout(22000)
      });
      const result = await response.json().catch(() => ({}));
      return { response, result, model: modelName };
    };
    let attempt;
    try {
      attempt = await requestModel(model);
    } catch (error) {
      const timedOut = error?.name === 'AbortError' || error?.name === 'TimeoutError' || /aborted|timeout/i.test(String(error?.message || ''));
      if (!timedOut || !fallbackModel || fallbackModel === model) throw error;
      console.warn('[BancoImob Gemini] primary model timed out; trying fallback', fallbackModel);
      attempt = await requestModel(fallbackModel);
    }
    if (!attempt.response.ok && [404, 429, 500, 502, 503, 504].includes(attempt.response.status) && fallbackModel && fallbackModel !== attempt.model) {
      console.warn('[BancoImob Gemini] primary model returned', attempt.response.status, '; trying fallback', fallbackModel);
      attempt = await requestModel(fallbackModel);
    }
    const aiResponse = attempt.response;
    const result = attempt.result;
    const usedModel = attempt.model;
    // Erro do provedor não pode ser mascarado como "descrição vazia": sem
    // candidates não há o que ler — devolve o motivo real (chave, cota, modelo).
    if (!aiResponse.ok) {
      const providerMessage = result?.error?.message || result?.error?.status || ('HTTP ' + aiResponse.status);
      return res.status(502).json({ error: 'O Gemini recusou a chamada (' + aiResponse.status + '): ' + providerMessage });
    }
    const blockReason = result.promptFeedback?.blockReason;
    const finishReason = result.candidates?.[0]?.finishReason;
    const description = (result.candidates?.[0]?.content?.parts || []).map(part => part.text || '').join('\n').trim();
    if (!description) {
      if (blockReason) return res.status(502).json({ error: 'O Gemini bloqueou a geração pelo filtro de segurança (' + blockReason + '). Ajuste o texto e tente novamente.' });
      if (finishReason && finishReason !== 'STOP') return res.status(502).json({ error: 'O Gemini interrompeu a geração (' + finishReason + '). Tente novamente.' });
      return res.status(502).json({ error: 'O Gemini retornou uma descrição vazia. Tente novamente.' });
    }
    return res.status(200).json(mode === 'whatsapp' ? { message: description.slice(0, 1800), model: usedModel } : { description: description.slice(0, 6000), model: usedModel });
  } catch (error) {
    const timedOut = error?.name === 'AbortError' || error?.name === 'TimeoutError' || /aborted|timeout/i.test(String(error?.message || ''));
    console.error('[BancoImob description]', timedOut ? 'Gemini request timed out' : (error?.message || error));
    return res.status(timedOut ? 504 : 502).json({ error: timedOut ? 'O Gemini excedeu o limite de tempo nos dois modelos testados. Tente novamente em instantes.' : 'Não foi possível conectar ao serviço de IA agora.' });
  }
}
