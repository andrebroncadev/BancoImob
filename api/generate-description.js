/* Endpoint server-side: valida a sessão Supabase e chama o Gemini sem expor a chave ao navegador. */
const MAX_BODY = 24000;
export const config = { maxDuration: 60 };
const clean = value => String(value ?? '').trim().slice(0, 4000);

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método não permitido.' });
  const supabaseUrl = String(process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '').replace(/\/$/, '');
  const supabaseKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_PUBLISHABLE_KEY || '';
  const geminiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '';
  if (!supabaseUrl || !supabaseKey) return res.status(503).json({ error: 'A autenticação do serviço não está configurada.' });
  if (!geminiKey) return res.status(503).json({ error: 'Configure GEMINI_API_KEY nas variáveis de ambiente da Vercel.' });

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
