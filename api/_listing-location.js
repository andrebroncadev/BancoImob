// As referências de mapa existentes neste projeto são de Juquehy.
export function isJuquehyRegion(neighborhood, city) {
  const normalize = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  const bairro=normalize(neighborhood), municipio=normalize(city);
  return /^(?:praia de )?juque(?:hy|hi|i|y)$/.test(bairro) &&
    /^(?:sao sebastiao)(?: sp)?$/.test(municipio);
}
