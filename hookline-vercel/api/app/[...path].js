import { handleVercelRequest } from '../../functions/vercel-handler.mjs';

export const config = { api: { bodyParser: false } };

export default handleVercelRequest;
