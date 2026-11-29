'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format, parseISO } from 'date-fns';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { RefreshCw } from 'lucide-react';
import { useState } from 'react';

import { ResolveSupportRequestDialog } from '@/components/features/support/resolve-support-request-dialog';
import { PageHeader } from '@/components/shared/page-header';
import { PaginationControls } from '@/components/shared/pagination-controls';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { usePermissions } from '@/hooks/use-permissions';
import { useSupportRealtime } from '@/hooks/use-support-realtime';
import { ApiError } from '@/lib/api/client';
import {
  acceptSupportRequest,
  listSupportRequests,
} from '@/lib/api/support-requests';
import { pollIntervalMs } from '@/lib/realtime';
import type { SupportRequest, SupportRequestStatus } from '@/lib/types';

const PAGE_SIZE = 20;

const STATUS_LABEL: Record<SupportRequestStatus, string> = {
  OPEN: 'Open',
  IN_PROGRESS: 'Live chat',
  RESOLVED: 'Resolved',
  EXPIRED: 'Expired',
};

const FILTERS: SupportRequestStatus[] = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'EXPIRED'];

export default function SupportRequestsPage() {
  const queryClient = useQueryClient();
  const { can } = usePermissions();
  const canManage = can('orders:manage');
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<SupportRequestStatus>('OPEN');

  // SUPPORT-007: any support nudge refreshes the list (new requests, new messages, status changes).
  const realtime = useSupportRealtime(() => {
    void queryClient.invalidateQueries({ queryKey: ['support-requests'] });
  });

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['support-requests', page, statusFilter],
    queryFn: () => listSupportRequests(page, PAGE_SIZE, statusFilter),
    // Safety net behind the realtime nudges; faster when the socket is down.
    refetchInterval: pollIntervalMs('list', realtime.connected),
  });

  const rows = data?.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Support requests"
        description="WhatsApp help and support tickets submitted by customers."
        actions={
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            <RefreshCw className="mr-2 size-4" />
            Refresh
          </Button>
        }
      />

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((s) => (
          <Button
            key={s}
            size="sm"
            variant={statusFilter === s ? 'default' : 'outline'}
            onClick={() => {
              setStatusFilter(s);
              setPage(1);
            }}
          >
            {STATUS_LABEL[s]}
          </Button>
        ))}
      </div>

      {isLoading ? (
        <Skeleton className="h-48 w-full" />
      ) : isError ? (
        <p className="text-sm text-destructive">Failed to load support requests.</p>
      ) : rows.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No support requests for this filter.
          </CardContent>
        </Card>
      ) : (
        <>
          <ul className="space-y-4">
            {rows.map((row) => (
              <SupportRequestCard
                key={row.id}
                row={row}
                canManage={canManage}
                onResolved={() => {
                  void queryClient.invalidateQueries({
                    queryKey: ['support-requests'],
                  });
                }}
              />
            ))}
          </ul>
          {data && data.total > PAGE_SIZE ? (
            <PaginationControls
              page={page}
              limit={PAGE_SIZE}
              total={data.total}
              onPageChange={setPage}
            />
          ) : null}
        </>
      )}
    </div>
  );
}

function SupportRequestCard({
  row,
  canManage,
  onResolved,
}: Readonly<{
  row: SupportRequest;
  canManage: boolean;
  onResolved: () => void;
}>) {
  const router = useRouter();
  const chatHref = `/support-requests/${row.id}`;
  const accept = useMutation({
    mutationFn: () => acceptSupportRequest(row.id),
    onSuccess: () => {
      toast.success('You are now chatting with the customer');
      router.push(chatHref);
    },
    onError: (err) => {
      // 409 ALREADY_ACCEPTED says who took it.
      toast.error(err instanceof ApiError ? err.message : 'Could not accept the request');
      onResolved();
    },
  });

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div>
          <CardTitle className="flex items-center gap-2 text-base font-mono">
            <Link href={chatHref} className="hover:underline">
              {row.publicRef ?? row.whatsappNumber}
            </Link>
            {row.awaitingAgent ? (
              <span
                className="inline-block size-2 rounded-full bg-primary"
                title="The customer is waiting for a reply"
                aria-label="Unread message from the customer"
              />
            ) : null}
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            {row.publicRef ? (
              <span className="font-mono">{row.whatsappNumber}</span>
            ) : null}
            {row.publicRef ? ' · ' : null}
            {format(parseISO(row.createdAt), 'PPpp')}
          </p>
        </div>
        <Badge variant="outline">{STATUS_LABEL[row.status]}</Badge>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <p className="whitespace-pre-wrap">{row.issueDescription}</p>
        <p>
          Email:{' '}
          {row.contactEmail ? (
            <span className="font-mono">{row.contactEmail}</span>
          ) : (
            <span className="text-muted-foreground">Not provided</span>
          )}
        </p>
        {row.orderId ? (
          <p>
            Order:{' '}
            <Button
              variant="link"
              size="sm"
              render={<Link href={`/orders/${row.orderId}`} />}
              className="h-auto px-0 font-mono text-sm"
            >
              {row.orderId.slice(0, 8)}…
            </Button>
          </p>
        ) : null}
        {row.status === 'RESOLVED' && row.resolvedAt ? (
          <p className="text-muted-foreground">
            Resolved {format(parseISO(row.resolvedAt), 'PPpp')}
            {row.resolutionNote ? (
              <>
                {' '}
                — <span className="text-foreground">{row.resolutionNote}</span>
              </>
            ) : null}
          </p>
        ) : null}
        {row.status === 'IN_PROGRESS' ? (
          <p className="text-muted-foreground">
            Live chat with {row.assignedAdminName ?? 'an admin'}
            {row.lastCustomerMessageAt
              ? ` · customer last wrote ${format(parseISO(row.lastCustomerMessageAt), 'PPp')}`
              : ''}
          </p>
        ) : null}
        {row.status === 'EXPIRED' ? (
          <p className="text-muted-foreground">Expired: nobody replied in time.</p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          {row.status === 'OPEN' && canManage ? (
            <Button size="sm" onClick={() => accept.mutate()} disabled={accept.isPending}>
              {accept.isPending ? 'Accepting…' : 'Accept and chat'}
            </Button>
          ) : null}
          <Button size="sm" variant="outline" render={<Link href={chatHref} />}>
            {row.status === 'IN_PROGRESS' ? 'Open chat' : 'View conversation'}
          </Button>
        {row.status === 'OPEN' && canManage ? (
          <ResolveSupportRequestDialog
            requestId={row.id}
            onResolved={onResolved}
            trigger={
              <Button size="sm" variant="secondary">
                Mark resolved
              </Button>
            }
          />
        ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
