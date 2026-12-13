'use client';

import { useQuery } from '@tanstack/react-query';
import { format, formatDistanceToNow, parseISO } from 'date-fns';
import { AlertCircle, RefreshCw } from 'lucide-react';
import Link from 'next/link';

import { CreatePartnerDialog } from '@/components/features/partners/create-partner-dialog';
import { PartnerStatusBadge } from '@/components/features/partners/partner-badges';
import { EmptyState } from '@/components/shared/empty-state';
import { PageHeader } from '@/components/shared/page-header';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { useMe } from '@/hooks/use-me';
import { getPartners } from '@/lib/api/partners';
import { scopeLabel } from '@/lib/partners';
import type { Partner } from '@/lib/types';

const SKELETON_KEYS = ['p1', 'p2', 'p3'];

function WhenCell({ at, empty }: Readonly<{ at: string | null; empty: string }>) {
  if (!at) return <span className="text-xs text-muted-foreground">{empty}</span>;
  const d = parseISO(at);
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <span className="cursor-help text-xs text-muted-foreground">
            {formatDistanceToNow(d, { addSuffix: true })}
          </span>
        }
      />
      <TooltipContent>{format(d, 'PPpp')}</TooltipContent>
    </Tooltip>
  );
}

function PartnersTable({ partners }: Readonly<{ partners: Partner[] }>) {
  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="w-full text-sm">
        <thead className="bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
          <tr>
            <th className="px-3 py-2 font-medium">Partner</th>
            <th className="px-3 py-2 font-medium">Status</th>
            <th className="px-3 py-2 font-medium">Can</th>
            <th className="px-3 py-2 font-medium">Rate limit</th>
            <th className="px-3 py-2 font-medium">IP allowlist</th>
            <th className="px-3 py-2 font-medium">Active keys</th>
            <th className="px-3 py-2 font-medium">Last used</th>
          </tr>
        </thead>
        <tbody>
          {partners.map((p) => (
            <tr key={p.id} className="border-t border-border/60 align-middle hover:bg-muted/30">
              <td className="px-3 py-2">
                <Link href={`/partners/${p.id}`} className="font-medium hover:underline">
                  {p.name}
                </Link>
              </td>
              <td className="px-3 py-2">
                <PartnerStatusBadge status={p.status} />
              </td>
              <td className="px-3 py-2 text-xs text-muted-foreground">
                {p.scopes.length === 0 ? 'Check its key only' : p.scopes.map(scopeLabel).join(', ')}
              </td>
              <td className="px-3 py-2 tabular-nums">{p.rateLimitPerMin}/min</td>
              <td className="px-3 py-2 text-xs text-muted-foreground">
                {p.ipAllowlist.length === 0
                  ? 'Any address'
                  : `${p.ipAllowlist.length} ${p.ipAllowlist.length === 1 ? 'entry' : 'entries'}`}
              </td>
              <td className="px-3 py-2 tabular-nums">{p.activeKeyCount}</td>
              <td className="px-3 py-2">
                <WhenCell at={p.lastUsedAt} empty="Never" />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TableSkeleton() {
  return (
    <div className="rounded-lg border border-border">
      {SKELETON_KEYS.map((k) => (
        <div
          key={k}
          className="flex items-center gap-3 border-b border-border/60 px-3 py-3 last:border-b-0"
        >
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-5 w-16" />
          <Skeleton className="h-4 flex-1" />
          <Skeleton className="h-4 w-16" />
          <Skeleton className="h-4 w-20" />
        </div>
      ))}
    </div>
  );
}

const DESCRIPTION =
  'Third parties allowed to call the PandaPay API, with their API keys, permissions and limits.';

export default function PartnersPage() {
  const { data: me, isLoading: meLoading } = useMe();
  const isSuperAdmin = me?.role === 'SUPER_ADMIN';

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['partners'],
    queryFn: getPartners,
    enabled: isSuperAdmin,
  });

  if (meLoading) {
    return (
      <div>
        <PageHeader title="Partners" description={DESCRIPTION} />
        <TableSkeleton />
      </div>
    );
  }

  if (!isSuperAdmin) {
    return (
      <div>
        <PageHeader title="Partners" description={DESCRIPTION} />
        <EmptyState
          title="Super admin access required"
          message="Only super admins can manage partners and their API keys."
        />
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Partners" description={DESCRIPTION} actions={<CreatePartnerDialog />} />
      {isError ? (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed py-16 text-muted-foreground">
          <AlertCircle className="size-8" />
          <p>Failed to load partners.</p>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            <RefreshCw className="mr-2 size-4" /> Retry
          </Button>
        </div>
      ) : isLoading || !data ? (
        <TableSkeleton />
      ) : data.length === 0 ? (
        <EmptyState
          title="No partners yet"
          message="Create a partner, then issue it an API key so it can connect."
        />
      ) : (
        <PartnersTable partners={data} />
      )}
    </div>
  );
}
