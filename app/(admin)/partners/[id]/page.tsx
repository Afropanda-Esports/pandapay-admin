'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format, formatDistanceToNow, parseISO } from 'date-fns';
import {
  AlertCircle,
  ArrowLeft,
  Ban,
  CirclePause,
  CirclePlay,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import Link from 'next/link';
import { use, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { IssueKeyDialog } from '@/components/features/partners/issue-key-dialog';
import {
  EnvironmentBadge,
  KeyStateBadge,
  PartnerStatusBadge,
} from '@/components/features/partners/partner-badges';
import {
  formToSettings,
  partnerSchema,
  partnerToForm,
  type PartnerFormInput,
  type PartnerFormOutput,
} from '@/components/features/partners/partner-form';
import { PartnerFormFields } from '@/components/features/partners/partner-form-fields';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { DetailRow } from '@/components/shared/detail-card';
import { EmptyState } from '@/components/shared/empty-state';
import { PageHeader } from '@/components/shared/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useMe } from '@/hooks/use-me';
import { ApiError } from '@/lib/api/client';
import {
  getPartner,
  revokePartner,
  revokePartnerKey,
  updatePartner,
} from '@/lib/api/partners';
import { keyState, MAX_ACTIVE_KEYS, maskedKey } from '@/lib/partners';
import type { Partner, PartnerKey } from '@/lib/types';

/** Compact date for tables and cards; the exact time is in the tooltip. */
function When({
  at,
  empty,
  relative = false,
}: Readonly<{ at: string | null; empty: string; relative?: boolean }>) {
  if (!at) return <span className="text-muted-foreground">{empty}</span>;
  const d = parseISO(at);
  return (
    <span title={format(d, 'PPpp')} className="whitespace-nowrap">
      {relative
        ? formatDistanceToNow(d, { addSuffix: true })
        : format(d, 'd MMM yyyy')}
    </span>
  );
}

function errorMessage(err: unknown, fallback: string): string {
  return err instanceof ApiError ? err.message : fallback;
}

function useInvalidatePartner(id: string) {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: ['partner', id] });
    queryClient.invalidateQueries({ queryKey: ['partners'] });
  };
}

function SettingsCard({ partner }: Readonly<{ partner: Partner }>) {
  const invalidate = useInvalidatePartner(partner.id);
  const readOnly = partner.status === 'REVOKED';

  const form = useForm<PartnerFormInput>({
    resolver: zodResolver(partnerSchema),
    defaultValues: partnerToForm(partner),
  });

  useEffect(() => {
    form.reset(partnerToForm(partner));
  }, [partner, form]);

  const save = useMutation({
    mutationFn: (values: PartnerFormOutput) =>
      updatePartner(partner.id, formToSettings(values)),
    onSuccess: () => {
      toast.success('Partner settings saved');
      invalidate();
    },
    onError: (err) => toast.error(errorMessage(err, 'Could not save settings')),
  });

  const onSubmit = form.handleSubmit((values) =>
    save.mutate(values as PartnerFormOutput),
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm">Settings</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          <PartnerFormFields
            form={form}
            disabled={readOnly || save.isPending}
            idPrefix={`partner-${partner.id}`}
          />
          {readOnly ? (
            <p className="text-xs text-muted-foreground">
              A revoked partner cannot be changed.
            </p>
          ) : (
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => form.reset(partnerToForm(partner))}
                disabled={save.isPending || !form.formState.isDirty}
              >
                Discard
              </Button>
              <Button type="submit" disabled={save.isPending || !form.formState.isDirty}>
                {save.isPending ? 'Saving…' : 'Save changes'}
              </Button>
            </div>
          )}
        </form>
      </CardContent>
    </Card>
  );
}

function KeyRow({ partner, apiKey }: Readonly<{ partner: Partner; apiKey: PartnerKey }>) {
  const invalidate = useInvalidatePartner(partner.id);
  const state = keyState(apiKey);
  const revoke = useMutation({
    mutationFn: () => revokePartnerKey(partner.id, apiKey.id),
    onSuccess: () => {
      toast.success('Key revoked');
      invalidate();
    },
    onError: (err) => toast.error(errorMessage(err, 'Could not revoke key')),
  });

  return (
    <tr className="border-t border-border/60 align-middle">
      <td className="px-3 py-2">
        <div className="flex items-center gap-2 whitespace-nowrap">
          <code className="font-mono text-xs">
            {maskedKey(apiKey.environment, apiKey.prefix)}
          </code>
          <EnvironmentBadge environment={apiKey.environment} />
        </div>
      </td>
      <td className="px-3 py-2">
        <KeyStateBadge state={state} />
      </td>
      <td className="px-3 py-2 text-xs text-muted-foreground">
        <When at={apiKey.createdAt} empty="—" />
      </td>
      <td className="px-3 py-2 text-xs text-muted-foreground">
        <When at={apiKey.lastUsedAt} empty="Never" relative />
      </td>
      <td className="px-3 py-2 text-xs text-muted-foreground">
        {apiKey.revokedAt ? (
          <span className="whitespace-nowrap">
            Revoked <When at={apiKey.revokedAt} empty="" />
          </span>
        ) : (
          <When at={apiKey.expiresAt} empty="Never" />
        )}
      </td>
      <td className="px-3 py-2 text-right">
        {state === 'active' ? (
          <ConfirmDialog
            trigger={
              <Button variant="ghost" size="sm" className="text-destructive">
                <Trash2 className="size-3.5" />
                Revoke
              </Button>
            }
            title="Revoke this key?"
            description={`Requests from ${partner.name} using ${maskedKey(apiKey.environment, apiKey.prefix)} will be refused immediately. This cannot be undone.`}
            confirmLabel="Revoke key"
            variant="destructive"
            isPending={revoke.isPending}
            onConfirm={async () => {
              await revoke.mutateAsync();
            }}
          />
        ) : null}
      </td>
    </tr>
  );
}

function KeysCard({ partner }: Readonly<{ partner: Partner }>) {
  let disabledReason: string | null = null;
  if (partner.status !== 'ACTIVE') {
    disabledReason = 'Keys can only be issued to an active partner';
  } else if (partner.activeKeyCount >= MAX_ACTIVE_KEYS) {
    disabledReason = `A partner can have ${MAX_ACTIVE_KEYS} active keys; revoke one first`;
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-4">
        <div>
          <CardTitle className="text-sm">API keys</CardTitle>
          <p className="mt-1 text-xs text-muted-foreground">
            Only the start of each key is shown. The full key is visible once,
            when it is issued.
          </p>
        </div>
        <IssueKeyDialog partner={partner} disabledReason={disabledReason} />
      </CardHeader>
      <CardContent>
        {partner.keys.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            No keys yet. Issue one so {partner.name} can connect.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-medium">Key</th>
                  <th className="px-3 py-2 font-medium">Status</th>
                  <th className="px-3 py-2 font-medium">Issued</th>
                  <th className="px-3 py-2 font-medium">Last used</th>
                  <th className="px-3 py-2 font-medium">Expires</th>
                  <th className="px-3 py-2 font-medium" />
                </tr>
              </thead>
              <tbody>
                {partner.keys.map((k) => (
                  <KeyRow key={k.id} partner={partner} apiKey={k} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function StatusActions({ partner }: Readonly<{ partner: Partner }>) {
  const invalidate = useInvalidatePartner(partner.id);

  const setStatus = useMutation({
    mutationFn: (status: 'ACTIVE' | 'SUSPENDED') => updatePartner(partner.id, { status }),
    onSuccess: (_, status) => {
      toast.success(status === 'SUSPENDED' ? 'Partner suspended' : 'Partner reactivated');
      invalidate();
    },
    onError: (err) => toast.error(errorMessage(err, 'Could not change status')),
  });

  const revoke = useMutation({
    mutationFn: () => revokePartner(partner.id),
    onSuccess: () => {
      toast.success('Partner revoked');
      invalidate();
    },
    onError: (err) => toast.error(errorMessage(err, 'Could not revoke partner')),
  });

  if (partner.status === 'REVOKED') return null;

  return (
    <div className="flex flex-wrap gap-2">
      {partner.status === 'ACTIVE' ? (
        <ConfirmDialog
          trigger={
            <Button variant="outline">
              <CirclePause className="size-4" />
              Suspend
            </Button>
          }
          title={`Suspend ${partner.name}?`}
          description="Every request with this partner's keys is refused until you reactivate it. Keys are kept."
          confirmLabel="Suspend"
          isPending={setStatus.isPending}
          onConfirm={async () => {
            await setStatus.mutateAsync('SUSPENDED');
          }}
        />
      ) : (
        <ConfirmDialog
          trigger={
            <Button variant="outline">
              <CirclePlay className="size-4" />
              Reactivate
            </Button>
          }
          title={`Reactivate ${partner.name}?`}
          description="Its active keys start working again immediately."
          confirmLabel="Reactivate"
          isPending={setStatus.isPending}
          onConfirm={async () => {
            await setStatus.mutateAsync('ACTIVE');
          }}
        />
      )}
      <ConfirmDialog
        trigger={
          <Button variant="outline" className="text-destructive">
            <Ban className="size-4" />
            Revoke partner
          </Button>
        }
        title={`Revoke ${partner.name} permanently?`}
        description="All of its keys stop working and it cannot be reactivated. Its history and orders are kept. To pause access instead, suspend it."
        confirmLabel="Revoke partner"
        variant="destructive"
        isPending={revoke.isPending}
        onConfirm={async () => {
          await revoke.mutateAsync();
        }}
      />
    </div>
  );
}

function OverviewCard({ partner }: Readonly<{ partner: Partner }>) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm">Overview</CardTitle>
      </CardHeader>
      <CardContent>
        <DetailRow label="Status" value={<PartnerStatusBadge status={partner.status} />} />
        <DetailRow label="Active keys" value={`${partner.activeKeyCount} of ${MAX_ACTIVE_KEYS}`} />
        <DetailRow
          label="Last used"
          value={<When at={partner.lastUsedAt} empty="Never" relative />}
        />
        <DetailRow label="Created" value={<When at={partner.createdAt} empty="—" />} />
        {partner.revokedAt ? (
          <DetailRow label="Revoked" value={<When at={partner.revokedAt} empty="—" />} />
        ) : null}
        <DetailRow
          label="Check a key"
          value={<code className="font-mono text-xs">GET /partner/v1/me</code>}
        />
      </CardContent>
    </Card>
  );
}

export default function PartnerDetailPage({
  params,
}: Readonly<{ params: Promise<{ id: string }> }>) {
  const { id } = use(params);
  const { data: me, isLoading: meLoading } = useMe();
  const isSuperAdmin = me?.role === 'SUPER_ADMIN';

  const { data: partner, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['partner', id],
    queryFn: () => getPartner(id),
    enabled: isSuperAdmin,
  });

  const backLink = (
    <Button variant="ghost" size="sm" render={<Link href="/partners" />}>
      <ArrowLeft className="size-4" />
      Partners
    </Button>
  );

  if (meLoading || (isSuperAdmin && isLoading)) {
    return (
      <div className="space-y-4">
        {backLink}
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!isSuperAdmin) {
    return (
      <div className="space-y-4">
        {backLink}
        <EmptyState
          title="Super admin access required"
          message="Only super admins can manage partners and their API keys."
        />
      </div>
    );
  }

  if (isError || !partner) {
    const notFound = error instanceof ApiError && error.status === 404;
    return (
      <div className="space-y-4">
        {backLink}
        {notFound ? (
          <EmptyState title="Partner not found" message="It may have been removed." />
        ) : (
          <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed py-16 text-muted-foreground">
            <AlertCircle className="size-8" />
            <p>Failed to load this partner.</p>
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              <RefreshCw className="mr-2 size-4" /> Retry
            </Button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {backLink}
      <PageHeader
        title={partner.name}
        description="Third-party API access: keys, permissions and limits."
        actions={<StatusActions partner={partner} />}
      />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <KeysCard partner={partner} />
          <SettingsCard partner={partner} />
        </div>
        <div>
          <OverviewCard partner={partner} />
        </div>
      </div>
    </div>
  );
}
