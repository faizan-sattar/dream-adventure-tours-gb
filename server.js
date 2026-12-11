// Local / Railway / Render entry point (keeps a persistent process + real file writes).
// On Vercel, api/index.js is used instead — this file is not invoked there.
const app = require('./app');
const { PORT } = require('./config');

app.listen(PORT, () => {
  console.log(`Dream Adventure Tours GB server running at http://localhost:${PORT}`);
  console.log(`Admin panel: http://localhost:${PORT}/admin.html`);
});
