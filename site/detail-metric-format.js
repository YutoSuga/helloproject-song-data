// Shared display of the approved excluded/included detail metrics.
export const detailMetricNote = '全期間の実績です。順位の括弧内はカバー曲を含めた順位、曲数の括弧内はカバー曲を含めることで増加する曲数です。';
export function metricRank(metric) {
  const rank = metric.excluded.rank;
  return `${rank == null ? '－' : `${rank}位`}${metric.included.rank == null ? '' : `（${metric.included.rank}位）`}`;
}
export function metricCount(metric, unit = '曲') {
  return `${metric.excluded.work_count}${unit}${metric.additional_cover_count ? `（+${metric.additional_cover_count}${unit}）` : ''}`;
}
