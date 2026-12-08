// Shared evaluation-to-chance scale for the bar and analysis rows.
// This is an estimate derived from the engine score, not a measured win rate.
// The percentage favors the side whose perspective the input score uses.
export function winChancePercent(score) {
  if (!score) return 50;
  if (score.type === 'mate') return score.value > 0 ? 100 : 0;
  return 100 / (1 + Math.exp(-0.00368208 * score.value));
}

export function evaluationBarState(score) {
  if (score.winner) return {
    percent: score.winner === 'w' ? 100 : 0,
    label: score.winner === 'w' ? '1–0' : '0–1',
    description: `Checkmate. ${score.winner === 'w' ? 'White' : 'Black'} wins`,
  };
  const mate = score.mate != null;
  const pawns = score.cp / 100;
  const decimals = Math.abs(pawns) < 100 ? 2 : Math.abs(pawns) < 1000 ? 1 : 0;
  return {
    percent: winChancePercent({ type: mate ? 'mate' : 'cp', value: mate ? score.mate : score.cp }),
    label: mate ? `#${score.mate > 0 ? '' : '−'}${Math.abs(score.mate)}` : `${pawns > 0 ? '+' : ''}${pawns.toFixed(decimals)}`,
    description: mate
      ? `${score.mate > 0 ? 'White' : 'Black'} has mate in ${Math.abs(score.mate)}`
      : `White evaluation: ${pawns > 0 ? '+' : ''}${pawns.toFixed(2)} pawns`,
  };
}
