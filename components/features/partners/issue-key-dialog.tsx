'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Copy, KeyRound } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ApiError } from '@/lib/api/client';
import { issuePartnerKey } from '@/lib/api/partners';
import type { ApiKeyEnvironment, Partner } from '@/lib/types';

const ENVIRONMENTS: { value: ApiKeyEnvironment; label: string }[] = [
  { value: 'live', label: 'Live (production)' },
  { value: 'test', label: 'Test (staging and local only)' },
];

const EXPIRY: { value: string; label: string }[] = [
  { value: 'never', label: 'Never (until revoked)' },
  { value: '30', label: '30 days' },
  { value: '90', label: '90 days' },
  { value: '180', label: '180 days' },
  { value: '365', label: '1 year' },
];

/**
 * Issues a key. The full key is shown once, in this dialog; closing it loses
 * it for good (only a hash is stored).
 */
export function IssueKeyDialog({
  partner,
  disabledReason,
}: Readonly<{ partner: Partner; disabledReason: string | null }>) {
  const [open, setOpen] = useState(false);
  const [environment, setEnvironment] = useState<ApiKeyEnvironment>('live');
  const [expiry, setExpiry] = useState('never');
  const [secret, setSecret] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: () =>
      issuePartnerKey(partner.id, {
        environment,
        expiresInDays: expiry === 'never' ? undefined : Number(expiry),
      }),
    onSuccess: (res) => {
      setSecret(res.secret);
      queryClient.invalidateQueries({ queryKey: ['partner', partner.id] });
      queryClient.invalidateQueries({ queryKey: ['partners'] });
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'Could not issue key');
    },
  });

  const reset = () => {
    setSecret(null);
    setCopied(false);
    setEnvironment('live');
    setExpiry('never');
  };

  const handleOpenChange = (next: boolean) => {
    if (mutation.isPending) return;
    if (!next && secret && !copied) {
      const leave = globalThis.confirm(
        'You have not copied this key. It cannot be shown again. Close anyway?',
      );
      if (!leave) return;
    }
    setOpen(next);
    if (!next) reset();
  };

  const copy = async () => {
    if (!secret) return;
    try {
      await navigator.clipboard.writeText(secret);
      setCopied(true);
      toast.success('Key copied');
    } catch {
      toast.error('Could not copy. Select the key and copy it manually.');
    }
  };

  const trigger = (
    <Button disabled={disabledReason !== null} title={disabledReason ?? undefined}>
      <KeyRound className="size-4" />
      Issue key
    </Button>
  );

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger render={trigger} />
      <DialogContent className="sm:max-w-lg">
        {secret ? (
          <>
            <DialogHeader>
              <DialogTitle>Copy this key now</DialogTitle>
              <DialogDescription>
                This is the only time the full key is shown. PandaPay stores
                only a hash of it. Send it to {partner.name} through a secure
                channel (a password manager share, not email or WhatsApp).
              </DialogDescription>
            </DialogHeader>
            <div className="my-4 space-y-2 rounded-lg border border-border bg-muted/40 p-4">
              <div className="text-xs uppercase tracking-wide text-muted-foreground">
                API key
              </div>
              <div className="flex items-center gap-2">
                <code className="flex-1 select-all break-all rounded bg-background px-3 py-2 font-mono text-xs">
                  {secret}
                </code>
                <Button variant="outline" size="sm" onClick={copy}>
                  <Copy className="size-3.5" />
                  {copied ? 'Copied' : 'Copy'}
                </Button>
              </div>
              <p className="flex items-start gap-1.5 text-xs text-warning-700">
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                If it is lost, revoke it and issue a new one.
              </p>
            </div>
            <DialogFooter>
              <Button onClick={() => handleOpenChange(false)}>Done</Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Issue an API key for {partner.name}</DialogTitle>
              <DialogDescription>
                A partner can have two active keys, so you can rotate: issue a
                new key, let them switch, then revoke the old one.
              </DialogDescription>
            </DialogHeader>
            <FieldGroup className="py-4">
              <Field>
                <FieldLabel htmlFor="key-env">Environment</FieldLabel>
                <Select
                  items={ENVIRONMENTS}
                  value={environment}
                  onValueChange={(v) => setEnvironment(v as ApiKeyEnvironment)}
                  disabled={mutation.isPending}
                >
                  <SelectTrigger id="key-env" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ENVIRONMENTS.map((e) => (
                      <SelectItem key={e.value} value={e.value}>
                        {e.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  Production accepts only live keys; staging and local accept
                  only test keys.
                </p>
              </Field>
              <Field>
                <FieldLabel htmlFor="key-expiry">Expires</FieldLabel>
                <Select
                  items={EXPIRY}
                  value={expiry}
                  onValueChange={(v) => setExpiry(String(v))}
                  disabled={mutation.isPending}
                >
                  <SelectTrigger id="key-expiry" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {EXPIRY.map((e) => (
                      <SelectItem key={e.value} value={e.value}>
                        {e.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </FieldGroup>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => handleOpenChange(false)}
                disabled={mutation.isPending}
              >
                Cancel
              </Button>
              <Button onClick={() => mutation.mutate()} disabled={mutation.isPending}>
                {mutation.isPending ? 'Issuing…' : 'Issue key'}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
