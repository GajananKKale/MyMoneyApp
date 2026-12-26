// All money is stored as INTEGER PAISE (1 rupee = 100 paise) so there are
// no floating point errors. 850.50 rupees is stored as 85050.

function paiseToString(paise) {
  const neg = paise < 0;
  const abs = Math.abs(Math.trunc(paise));
  const whole = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, '0');
  return `${neg ? '-' : ''}${whole}.${frac}`;
}

module.exports = { paiseToString };
