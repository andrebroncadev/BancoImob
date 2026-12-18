/* BancoImob — trava de acesso (equipe + corretor criado pelo admin).
 * Módulo compartilhado (prefixo _ = não vira função serverless).
 *
 * Quem entra (decisão do Andre, 2026-12-18):
 *  - os 3 e-mails da equipe abaixo; ou
 *  - corretor criado pelo admin na tela Equipe: a criação grava
 *    app_metadata.bancoimob_role='viewer' (só service_role grava
 *    app_metadata, o usuário não forja) e cria a linha em
 *    mare_broker_profiles. Vale qualquer um dos dois sinais, desde
 *    que o perfil não esteja desativado (is_active=false barra).
 * Conta criada por fora (cadastro público / Google de fora da
 * equipe) não tem nenhum dos sinais e é barrada.
 *
 * Retorna true (entra), false (barrado) ou null (não deu para
 * confirmar — falha de rede/consulta; quem chama decide, em geral
 * 503 pedindo para tentar de novo, nunca liberar no escuro). */
export const TEAM_EMAILS = new Set([
  'andrebronca@gmail.com',
  'andrebronca60@gmail.com',
  'ericabronca@gmail.com'
]);

export const isTeamEmail = email => TEAM_EMAILS.has(String(email || '').trim().toLowerCase());
export const hasBrokerRole = user => Boolean(user?.app_metadata?.bancoimob_role);

export async function checkBancoImobAccess({ base, publicKey, serviceKey = '', userToken = '', user }) {
  if (!user?.id) return false;
  if (isTeamEmail(user.email)) return true;
  const key = serviceKey || publicKey;
  const bearer = serviceKey || userToken;
  if (!base || !key || !bearer) return hasBrokerRole(user) ? true : null;
  const query = async select => {
    const response = await fetch(
      base + '/rest/v1/mare_broker_profiles?user_id=eq.' + encodeURIComponent(user.id)
        + '&select=' + select + '&limit=1',
      { headers: { apikey: key, Authorization: 'Bearer ' + bearer } }
    ).catch(() => null);
    if (!response || !response.ok) return { error: true, rows: null };
    const rows = await response.json().catch(() => null);
    return { error: !Array.isArray(rows), rows };
  };
  let result = await query('user_id,is_active');
  /* Banco sem a coluna is_active (migration antiga): consulta de novo
   * só com user_id em vez de barrar corretor legítimo. */
  if (result.error) result = await query('user_id');
  if (result.error) return hasBrokerRole(user) ? true : null;
  const profile = result.rows[0] || null;
  if (profile) return profile.is_active !== false;
  return hasBrokerRole(user);
}

export const ACCESS_DENIED_MESSAGE =
  'Esta conta não tem acesso ao BancoImob. O acesso é só para a equipe e corretores cadastrados pelo administrador.';
