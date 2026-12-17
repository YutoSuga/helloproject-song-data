import { $, setupDetail, setupDetailArtist, state, update, restorePosition } from './common.js';
import { mountCreatorDetail } from './creator-detail-body.js';

setupDetail($('creator-back'), 'creators');
const detail = mountCreatorDetail($('detail-body'), {
 preserveIds: true,
 onTitle: title => { document.title = `${title} | ハロプロ作家研究所`; },
 onRendered: restorePosition,
 onChange: (patch, settings) => { update(patch, settings); if (patch.artist_id) detail.render(state(), new URLSearchParams(location.search)); }
});
setupDetailArtist(() => detail.render(state(), new URLSearchParams(location.search)));
await detail.render(state(), new URLSearchParams(location.search));
