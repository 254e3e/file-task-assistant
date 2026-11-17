import { z } from 'zod';
export const adminUsername = z.string().trim().min(3).max(40).regex(/^[A-Za-z0-9_.-]+$/, 'Use letters, numbers, dots, underscores or hyphens.').transform(v=>v.toLowerCase());