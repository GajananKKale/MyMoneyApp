const LEVELS = ['ok', 'notice', 'warning', 'critical', 'exceeded']; // 0-49, 50, 75, 90, 100 %

function levelFor(percent) {
  if (percent >= 100) return 'exceeded';
  if (percent >= 90) return 'critical';
  if (percent >= 75) return 'warning';
  if (percent >= 50) return 'notice';
  return 'ok';
}

module.exports = { LEVELS, levelFor };
