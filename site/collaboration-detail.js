import { $, setupDetail, setupDetailArtist, state, update, restorePosition, redirectInvalidDetail } from './common.js';
import { mountCollaborationDetail } from './collaboration-detail-body.js';

setupDetail($('detail-back'), 'pairs');
const detail = mountCollaborationDetail($('detail-body'), {
 preserveIds: true,
 onTitle: title => { document.title = `${title} | ハロプロ作家研究所`; },
 onRendered: restorePosition,
 onChange: (patch, settings) => { update(patch, settings); if (patch.artist_id) renderDetail(); }
});
setupDetailArtist(() => renderDetail());
await renderDetail();

async function renderDetail() {
 await detail.render(state(), new URLSearchParams(location.search));
 redirectInvalidDetail();
}
