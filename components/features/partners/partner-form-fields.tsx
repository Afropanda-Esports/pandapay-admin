'use client';

import { Controller, type UseFormReturn } from 'react-hook-form';

import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { PARTNER_SCOPES } from '@/lib/partners';

import type { PartnerFormInput } from './partner-form';

/** Name, scopes, rate limit and IP allowlist; shared by create and edit. */
export function PartnerFormFields({
  form,
  disabled,
  idPrefix,
}: Readonly<{
  form: UseFormReturn<PartnerFormInput>;
  disabled?: boolean;
  idPrefix: string;
}>) {
  const errors = form.formState.errors;
  return (
    <FieldGroup>
      <Field>
        <FieldLabel htmlFor={`${idPrefix}-name`}>Partner name</FieldLabel>
        <Input
          id={`${idPrefix}-name`}
          autoComplete="off"
          placeholder="e.g. Acme Games"
          disabled={disabled}
          {...form.register('name')}
        />
        <FieldError>{errors.name?.message}</FieldError>
      </Field>

      <Field>
        <FieldLabel>What this partner may do</FieldLabel>
        <Controller
          control={form.control}
          name="scopes"
          render={({ field }) => (
            <div className="divide-y divide-border/60 rounded-lg border border-border">
              {PARTNER_SCOPES.map((scope) => {
                const checked = (field.value ?? []).includes(scope.value);
                return (
                  <label
                    key={scope.value}
                    className="flex cursor-pointer items-center justify-between gap-4 px-3 py-2"
                  >
                    <span>
                      <span className="block text-sm font-medium">
                        {scope.label}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {scope.description}{' '}
                        <code className="font-mono">{scope.value}</code>
                      </span>
                    </span>
                    <Switch
                      checked={checked}
                      disabled={disabled}
                      onCheckedChange={(on) => {
                        const current = field.value ?? [];
                        field.onChange(
                          on
                            ? [...current, scope.value]
                            : current.filter((s) => s !== scope.value),
                        );
                      }}
                    />
                  </label>
                );
              })}
            </div>
          )}
        />
        <p className="text-xs text-muted-foreground">
          With none selected, a key can only check itself
          (<code className="font-mono">GET /partner/v1/me</code>).
        </p>
      </Field>

      <Field>
        <FieldLabel htmlFor={`${idPrefix}-rate`}>
          Rate limit (requests per minute)
        </FieldLabel>
        <Input
          id={`${idPrefix}-rate`}
          type="number"
          min={1}
          step={1}
          inputMode="numeric"
          disabled={disabled}
          {...form.register('rateLimitPerMin')}
        />
        <FieldError>{errors.rateLimitPerMin?.message}</FieldError>
      </Field>

      <Field>
        <FieldLabel htmlFor={`${idPrefix}-ips`}>
          Allowed IP addresses (optional)
        </FieldLabel>
        <Textarea
          id={`${idPrefix}-ips`}
          rows={3}
          placeholder={'One per line, e.g.\n203.0.113.10\n198.51.100.0/24'}
          className="font-mono text-xs"
          disabled={disabled}
          {...form.register('ipAllowlistText')}
        />
        <p className="text-xs text-muted-foreground">
          Leave empty to allow any address. Set it for every production
          partner whose servers have fixed IPs.
        </p>
        <FieldError>{errors.ipAllowlistText?.message}</FieldError>
      </Field>
    </FieldGroup>
  );
}
