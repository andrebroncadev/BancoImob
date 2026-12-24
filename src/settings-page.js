// Apresentação das configurações. As ações usam as telas e os fluxos existentes.
const icons={
 profile:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
 palette:'<path d="M12 3a9 9 0 1 0 0 18h2a2 2 0 0 0 1-3.7 2 2 0 0 1 1-3.7h2a4 4 0 0 0 3-4.2C20 5.5 16 3 12 3Z"/><path d="M7 11h.01M10 7h.01M15 7h.01"/>',
 access:'<circle cx="12" cy="4" r="2"/><path d="m4 9 8 2 8-2M12 11v4m0 0-5 6m5-6 5 6"/>',
 book:'<path d="M3 5h7l2 2 2-2h7v14h-7l-2 2-2-2H3zM12 7v14"/>',
 account:'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M7 10h5m-5 4h10"/>',
 nav:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 15h18"/>',
 tools:'<path d="m14 6 4 4 3-3a6 6 0 0 1-7 8L7 22l-4-4 7-7a6 6 0 0 1 8-8z"/>',
 building:'<path d="M4 21V4h12v17M2 21h20m-6-12h4v12M8 8h4m-4 4h4m-4 4h4"/>',
 chart:'<path d="M4 20V4m0 16h17M8 16v-4m5 4V8m5 8V5"/>',
 bell:'<path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M9 21h6"/>'
};
export function settingsIcon(name){
 return '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(icons[name]||icons.tools)+'</svg>';
}
const row=(icon,title,description,attr)=>'<button type="button" class="settings-row" '+attr+'><span class="settings-icon">'+settingsIcon(icon)+'</span><span class="settings-row-text"><strong>'+title+'</strong><small>'+description+'</small></span><span class="settings-chevron" aria-hidden="true">›</span></button>';
const section=(title,rows)=>rows?'<section class="settings-group"><h2>'+title+'</h2><div class="settings-rows">'+rows+'</div></section>':'';
export const navPositions=[['auto','Padrão do aplicativo'],['bottom','Inferior central'],['bottom-left','Inferior esquerda'],['bottom-right','Inferior direita'],['top','Superior central'],['top-left','Superior esquerda'],['top-right','Superior direita'],['left','Lateral esquerda · vertical'],['left-top','Lateral esquerda · superior'],['left-bottom','Lateral esquerda · inferior'],['right','Lateral direita · vertical'],['right-top','Lateral direita · superior'],['right-bottom','Lateral direita · inferior']];
export function settingsHub({ownerAllowed,analyticsAllowed,toolsAllowed,admin}){
 const profileAndAccount=row('profile','Meu perfil','Foto e informações profissionais','data-settings-section="perfil"')+
 row('account','Conta e segurança','Conta conectada, trocar de conta e sair','data-settings-section="conta"');
 const interfaceOptions=row('palette','Tema e aparência','Tema claro, escuro ou do sistema','data-settings-section="aparencia"')+
 row('access','Acessibilidade','Zoom e tamanho da interface','data-settings-section="acessibilidade"')+
 row('nav','Navegação e interface','Posição e orientação do menu flutuante','data-settings-section="navegacao"');
 const help=row('book','Ativar tutorial dinâmico','Revise as principais funções do BancoImob','data-settings-action="tutorial"')+
 row('tools','Ferramentas','Ações disponíveis para sua conta','data-settings-section="ferramentas"');
 const adminRows=(ownerAllowed?row('building','Proprietários','Gerenciar dados dos proprietários','data-settings-page="proprietarios"'):'')+
 (analyticsAllowed?row('chart','Acessos aos anúncios','Consultar visitas e relatórios','data-settings-page="acessos"'):'')+
 (admin?row('tools','Menu ADM','Ações e configurações exclusivas do administrador','data-settings-section="adm"')+row('profile','Contas e permissões','Gerenciar equipe, níveis e anúncios autorizados','data-settings-page="equipe"'):'');
 return '<div class="heading"><div><small class="kicker">BANCOIMOB</small><h1>Perfil e configurações</h1></div></div><div class="settings-page">'+section('Perfil e conta',profileAndAccount)+section('Navegação e interface',interfaceOptions)+section('Ajuda e ferramentas pessoais',help)+section('ADM',adminRows)+'</div>';
}
export function settingsHeading(title,description){
 return '<div class="settings-backline"><button type="button" data-settings-section="inicio">‹ Voltar às configurações</button></div><div class="heading"><div><small class="kicker">CONFIGURAÇÕES</small><h1>'+title+'</h1><p>'+description+'</p></div></div>';
}
export function appearanceControls(choice){
 return section('Tema', [['light','Claro'],['black','Ultra Dark'],['navy-light','Azul claro'],['dark','Azul escuro'],['system','Do sistema']].map(([value,label])=>'<label class="settings-choice"><input type="radio" name="settings-theme" value="'+value+'" '+(choice===value?'checked':'')+'> '+label+'</label>').join(''));
}
export function navigationControls(choice){
 return section('Posição do menu', '<div class="settings-nav-grid">'+navPositions.map(([value,label])=>'<label class="settings-choice settings-nav-choice"><input type="radio" name="settings-position" value="'+value+'" '+(choice===value?'checked':'')+'><span class="settings-nav-preview" data-position="'+value+'" aria-hidden="true"><i></i></span><span class="settings-nav-label">'+label+'</span></label>').join('')+'</div>');
}
