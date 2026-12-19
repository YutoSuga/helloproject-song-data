import { $, setupDetail, state, restorePosition, redirectInvalidDetail } from './common.js';
import { mountSongDetail } from './song-detail-body.js';

setupDetail($('detail-back'), 'songs');
const detail = mountSongDetail($('detail-body'), {
 preserveIds: true,
 onTitle: title => { document.title = `${title} | ハロプロ作家研究所`; },
 onRendered: restorePosition
});

await renderDetail();

async function renderDetail() {
 await detail.render(state(), new URLSearchParams(location.search));
 redirectInvalidDetail();
}
