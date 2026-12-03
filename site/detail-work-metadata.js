export function appendWorkMetadata(parent, date, covered) {
  if (covered) {
    const badge = document.createElement('span');
    badge.className = 'role-badge detail-cover';
    badge.textContent = 'カバー';
    parent.append(badge);
  }
  if (date) {
    const time = document.createElement('time');
    time.className = 'detail-release-date';
    time.dateTime = date;
    time.textContent = date.replaceAll('-', '/');
    parent.append(time);
  }
}
