import { z } from 'zod';
import { toMapEmbedUrl } from '@/lib/map-embed';

const optionalUrl = z
  .string()
  .url('Must be a valid URL')
  .max(500)
  .or(z.literal(''))
  .default('');

export const settingsSchema = z.object({
  facebook_url: optionalUrl,
  instagram_url: optionalUrl,
  tiktok_url: optionalUrl,
  whatsapp_number: z.string().max(500).default(''),
  // Accepts a Google Maps embed URL or Google's pasted <iframe> snippet;
  // stored as the bare embed URL.
  map_embed_url: z
    .string()
    .max(2000)
    .default('')
    .transform((value, ctx) => {
      if (value.trim() === '') return '';
      const url = toMapEmbedUrl(value);
      if (!url) {
        ctx.addIssue({ code: 'custom', message: 'Paste a Google Maps embed link (Share → Embed a map).' });
        return z.NEVER;
      }
      return url;
    }),
});

export type SettingsInput = z.infer<typeof settingsSchema>;

export const SETTINGS_KEYS = [
  'facebook_url',
  'instagram_url',
  'tiktok_url',
  'whatsapp_number',
  'map_embed_url',
] as const;
