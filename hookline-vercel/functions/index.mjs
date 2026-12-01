import { createDatabaseClient, BackendError } from './vercel-backend.mjs';
import { application } from './routes.mjs';
export const handle = application({ db: createDatabaseClient(), BackendError });
