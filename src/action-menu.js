const paths = {
  edit: '<path d="m15 5 4 4M4 20l4-1 12-12a2.8 2.8 0 0 0-4-4L4 15z"/>',
  removeHome: '<path d="M4 7h16M9 7V4h6v3m-9 0 1 14h10l1-14M10 11v6m4-6v6"/>',
  openPublic: '<path d="M13 5h6v6m0-6-9 9"/><path d="M10 5H5v14h14v-5"/>',
  openCalendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4m8-4v4M3 10h18"/>',
  openOwnerProfile: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  sharePublicLink: '<path d="m3 11 18-8-7 18-3-8zM11 13l10-10"/>',
  askReview: '<path d="M4 4h16v12H9l-5 4zM8 8h8m-8 4h5"/>',
  pendingReviews: '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M9 5V3h6v2M8 11h8m-8 4h5"/>',
  generateContract: '<path d="M6 3h9l5 5v13H6zM15 3v6h5M9 13h8m-8 4h6"/>',
  unarchiveHome: '<path d="M4 8h16v13H4zM3 4h18v4H3zM9 13l3-3 3 3m-3-3v7"/>'
};
export function decorateActionMenu(menu) {
  menu.querySelectorAll('button').forEach(button => {
    if (button.querySelector('.action-menu-icon')) return;
    const key = Object.keys(paths).find(k => Object.hasOwn(button.dataset, k));
    if (!key) return;
    const icon = document.createElement('span');
    icon.className = 'action-menu-icon';
    icon.setAttribute('aria-hidden','true');
    icon.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" focusable="false">' + paths[key] + '</svg>';
    button.prepend(icon);
  });
}
