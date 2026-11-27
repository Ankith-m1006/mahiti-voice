import { createApp } from './src/app.js';

const port = Number(process.env.PORT) || 3000;
createApp().listen(port, '0.0.0.0', () => {
  console.log(`Mahiti Voice on http://localhost:${port}`);
});
