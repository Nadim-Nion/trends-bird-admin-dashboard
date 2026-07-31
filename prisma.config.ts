// import { defineConfig, env } from 'prisma/config';

// export default defineConfig({
//   schema: 'prisma/schema.prisma',
//   migrations: {
//     path: 'prisma/migrations',
//   },
//   engine: 'classic',
//   datasource: {
//     url: env('DATABASE_URL'),
//   },
// });

import { config } from 'dotenv';
import { defineConfig, env } from 'prisma/config';

config({ path: './.env' }); // load from root

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: {
    url: env('DATABASE_URL'),
  },
});
