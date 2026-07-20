import { env } from './config/env.js';
import { createApp } from './app.js';
import { gitRepository } from './git/repository.js';
import { searchService } from './search/searchService.js';

async function main() {
  console.log(`Preparing content repo at ${gitRepository.localPath}…`);
  await gitRepository.ensureReady();

  console.log('Building search index…');
  await searchService.build();

  const app = createApp();
  app.listen(env.PORT, () => {
    console.log(`Engineering Portal API listening on http://localhost:${env.PORT}`);
  });
}

main().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
