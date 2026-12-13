import { z } from 'zod';

import {
  DEFAULT_RATE_LIMIT_PER_MIN,
  MAX_IP_RULES,
  MAX_RATE_LIMIT_PER_MIN,
  parseIpAllowlist,
} from '@/lib/partners';
import type { PartnerSettings } from '@/lib/api/partners';
import type { Partner } from '@/lib/types';

export const partnerSchema = z.object({
  name: z.string().trim().min(2, 'Min 2 characters').max(120, 'Max 120 characters'),
  scopes: z.array(z.enum(['catalog:read', 'orders:write', 'orders:read'])),
  rateLimitPerMin: z.coerce
    .number({ error: 'Enter a number' })
    .int('Whole numbers only')
    .min(1, 'At least 1')
    .max(MAX_RATE_LIMIT_PER_MIN, `At most ${MAX_RATE_LIMIT_PER_MIN}`),
  ipAllowlistText: z.string().superRefine((text, ctx) => {
    const { rules, invalid } = parseIpAllowlist(text);
    if (invalid.length > 0) {
      ctx.addIssue({
        code: 'custom',
        message: `Not an IP address or CIDR range: ${invalid.join(', ')}`,
      });
    }
    if (rules.length > MAX_IP_RULES) {
      ctx.addIssue({
        code: 'custom',
        message: `At most ${MAX_IP_RULES} entries`,
      });
    }
  }),
});

export type PartnerFormInput = z.input<typeof partnerSchema>;
export type PartnerFormOutput = z.output<typeof partnerSchema>;

export const EMPTY_PARTNER_FORM: PartnerFormInput = {
  name: '',
  scopes: [],
  rateLimitPerMin: DEFAULT_RATE_LIMIT_PER_MIN,
  ipAllowlistText: '',
};

export function partnerToForm(partner: Partner): PartnerFormInput {
  return {
    name: partner.name,
    scopes: partner.scopes as PartnerFormInput['scopes'],
    rateLimitPerMin: partner.rateLimitPerMin,
    ipAllowlistText: partner.ipAllowlist.join('\n'),
  };
}

export function formToSettings(values: PartnerFormOutput): PartnerSettings {
  return {
    name: values.name,
    scopes: values.scopes,
    rateLimitPerMin: values.rateLimitPerMin,
    ipAllowlist: parseIpAllowlist(values.ipAllowlistText).rules,
  };
}
