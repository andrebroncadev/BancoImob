const escapeText = value => String(value).replace(/[&<>"']/g, char => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
}[char]));

export function cardIdentityHtml(home = {}, options = {}) {
  const alias = String(home.apelido_privado || '').trim();
  const owner = String(home.proprietario || '').trim();
  const field = (label, value, name) =>
    '<div class="card-identity-field '+name+'"><dt class="sr-only">'+label+'</dt><dd>'+
    (value ? escapeText(value) : '<span class="card-identity-empty">Não informado</span>')+
    '</dd></div>';
  return '<dl class="card-identity" aria-label="Identificação interna">'+
    field('Apelido interno',alias,'card-identity-alias')+
    (options.showOwner === false ? '' : field('Proprietário',owner,'card-identity-owner'))+'</dl>';
}
