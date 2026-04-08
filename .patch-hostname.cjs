// Temporary hostname patch for Vercel CLI.
// The Windows computer name contains non-ASCII characters (한글) which
// makes HTTP User-Agent headers invalid. Patch os.hostname() to return
// an ASCII placeholder before any network call happens.
const os = require('os');
const original = os.hostname;
os.hostname = function () {
  const real = original.call(os);
  // Replace any non-ASCII with '_'
  // eslint-disable-next-line no-control-regex
  if (/[^\x00-\x7F]/.test(real)) return 'deploy';
  return real;
};
