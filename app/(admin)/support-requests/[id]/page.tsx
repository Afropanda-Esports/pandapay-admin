'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useMutation } from '@tanstack/react-query';
import { format, parseISO } from 'date-fns';
import { ArrowLeft, Send } from 'lucide-react';
import { toast } from 'sonner';

import { EndSupportChatDialog } from '@/components/features/support/end-support-chat-dialog';
import { PageHeader } from '@/components/shared/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useMe } from '@/hooks/use-me';
import { usePermissions } from '@/hooks/use-permissions';
import { useSupportRealtime } from '@/hooks/use-support-realtime';
import { ApiError } from '@/lib/api/client';
import {
  acceptSupportRequest,
  getSupportThread,
  sendSupportReply,
} from '@/lib/api/support-requests';
import {
  SUPPORT_REPLY_MAX_LENGTH,
  chatEndedLabel,
  composerState,
  introDraft,
  latestMessageAt,
  mergeThread,
  messageSide,
  validateReply,
} from '@/lib/support-chat';
import { isNudgeFor, pollIntervalMs } from '@/lib/realtime';
import type { SupportRequest, SupportThreadMessage } from '@/lib/types';

const STATUS_LABEL: Record<SupportRequest['status'], string> = {
  OPEN: 'Open',
  IN_PROGRESS: 'Live chat',
  RESOLVED: 'Resolved',
  EXPIRED: 'Expired',
};

/** SUPPORT-005: read and answer a customer's live support chat. */
export default function SupportChatPage() {
  const { id } = useParams<{ id: string }>();
  const canManage = usePermissions().can('orders:manage');
  const { request, messages, expiresAt, loadError, refresh, realtime } = useSupportThread(id);
  const me = useMe().data;

  if (loadError && !request) {
    return <p className="text-sm text-destructive">Could not load this support request.</p>;
  }
  if (!request) return <Skeleton className="h-96 w-full" />;

  const ended = chatEndedLabel(request);
  return (
    <div className="flex h-[calc(100vh-8rem)] flex-col gap-4">
      <PageHeader
        title={request.publicRef ?? 'Support request'}
        description={`${request.whatsappNumber}${request.contactEmail ? ` · ${request.contactEmail}` : ''}`}
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" render={<Link href="/support-requests" />}>
              <ArrowLeft className="mr-2 size-4" />
              All requests
            </Button>
            {canManage && request.status === 'OPEN' ? (
              <AcceptButton requestId={request.id} onAccepted={refresh} />
            ) : null}
            {canManage && request.status === 'IN_PROGRESS' ? (
              <EndSupportChatDialog
                requestId={request.id}
                onEnded={refresh}
                trigger={<Button size="sm" variant="destructive">End chat</Button>}
              />
            ) : null}
          </div>
        }
      />

      <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <Badge variant="outline">{STATUS_LABEL[request.status]}</Badge>
        {request.assignedAdminName ? <span>With {request.assignedAdminName}</span> : null}
        {realtime.enabled ? (
          <span className={realtime.connected ? 'text-emerald-600' : 'text-amber-600'}>
            {realtime.connected ? '● Live' : '● Reconnecting…'}
          </span>
        ) : null}
        {request.orderId ? (
          <Button variant="link" size="sm" className="h-auto px-0" render={<Link href={`/orders/${request.orderId}`} />}>
            View the order this is about
          </Button>
        ) : null}
        {expiresAt && (request.status === 'OPEN' || request.status === 'IN_PROGRESS') ? (
          <span>
            {request.status === 'OPEN' ? 'Expires' : 'Chat expires'} {format(parseISO(expiresAt), 'PPp')}
            {request.status === 'IN_PROGRESS' ? " if the customer doesn't write" : ' if nobody accepts it'}
          </span>
        ) : null}
      </div>

      <Card>
        <CardContent className="py-3 text-sm">
          <p className="mb-1 text-xs font-medium text-muted-foreground">Issue from the support form</p>
          <p className="whitespace-pre-wrap">{request.issueDescription}</p>
        </CardContent>
      </Card>

      <Thread messages={messages} endedLabel={ended} />

      {canManage ? (
        <Composer
          requestId={request.id}
          status={request.status}
          intro={introDraft(me?.displayName, messages, request.acceptedAt)}
          onSent={refresh}
        />
      ) : null}
    </div>
  );
}

/**
 * Loads the thread, then refetches newer messages when a realtime nudge for
 * this request arrives (SUPPORT-007). Polling stays as a safety net: every
 * 30 seconds while the socket is connected, every 5 seconds without it.
 */
function useSupportThread(id: string) {
  const [request, setRequest] = useState<SupportRequest | null>(null);
  const [messages, setMessages] = useState<SupportThreadMessage[]>([]);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [loadError, setLoadError] = useState(false);
  const messagesRef = useRef<SupportThreadMessage[]>([]);

  const load = useCallback(async () => {
    try {
      const thread = await getSupportThread(id, latestMessageAt(messagesRef.current));
      messagesRef.current = mergeThread(messagesRef.current, thread.messages);
      setMessages(messagesRef.current);
      setRequest(thread.request);
      setExpiresAt(thread.expiresAt);
      setLoadError(false);
    } catch {
      setLoadError(true);
    }
  }, [id]);

  const realtime = useSupportRealtime((_event, payload) => {
    if (isNudgeFor(payload, id)) void load();
  });

  useEffect(() => {
    messagesRef.current = [];
    void load();
  }, [load]);

  useEffect(() => {
    // Catch up on anything missed while the socket was down.
    if (realtime.connected) void load();
    const timer = setInterval(() => void load(), pollIntervalMs('thread', realtime.connected));
    return () => clearInterval(timer);
  }, [load, realtime.connected]);

  return { request, messages, expiresAt, loadError, refresh: load, realtime };
}

function Thread({
  messages,
  endedLabel,
}: Readonly<{ messages: SupportThreadMessage[]; endedLabel: string | null }>) {
  const scroller = useRef<HTMLDivElement>(null);
  const pinnedToBottom = useRef(true);

  useEffect(() => {
    const el = scroller.current;
    if (el && pinnedToBottom.current) el.scrollTop = el.scrollHeight;
  }, [messages.length, endedLabel]);

  return (
    <div
      ref={scroller}
      onScroll={(e) => {
        const el = e.currentTarget;
        pinnedToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
      }}
      className="flex-1 space-y-2 overflow-y-auto rounded-lg border bg-muted/30 p-4"
    >
      {messages.length === 0 ? (
        <p className="text-center text-sm text-muted-foreground">No messages yet.</p>
      ) : null}
      {messages.map((m) => (
        <Bubble key={m.id} message={m} />
      ))}
      {endedLabel ? (
        <p className="py-2 text-center text-xs text-muted-foreground">{endedLabel}</p>
      ) : null}
    </div>
  );
}

function Bubble({ message }: Readonly<{ message: SupportThreadMessage }>) {
  const side = messageSide(message);
  const time = format(parseISO(message.createdAt), 'p');
  const isPlaceholder = message.direction === 'inbound' && /^\[[^\]]+\]/.test(message.body);
  const styles =
    side === 'agent'
      ? 'ml-auto bg-primary text-primary-foreground'
      : side === 'bot'
        ? 'ml-auto bg-muted text-muted-foreground'
        : 'mr-auto bg-background border';
  const who = side === 'agent' ? message.sentByAdmin : side === 'bot' ? 'Bot' : 'Customer';
  return (
    <div className={`max-w-[75%] rounded-lg px-3 py-2 text-sm ${styles}`}>
      <p className={`mb-0.5 text-[11px] ${side === 'agent' ? 'opacity-80' : 'text-muted-foreground'}`}>
        {who} · {time}
      </p>
      {/* Rendered as text, never HTML: these are customer and bot messages. */}
      <p className={`whitespace-pre-wrap break-words ${isPlaceholder ? 'italic opacity-80' : ''}`}>
        {message.body}
      </p>
    </div>
  );
}

function Composer({
  requestId,
  status,
  intro,
  onSent,
}: Readonly<{
  requestId: string;
  status: SupportRequest['status'];
  /** SUPPORT-007: suggested opening line until this admin's first reply. */
  intro: string;
  onSent: () => void;
}>) {
  const [draft, setDraft] = useState('');
  const introOffered = useRef(false);

  // Offer the introduction once per chat, only into an empty box; the admin edits it.
  useEffect(() => {
    if (introOffered.current || status !== 'IN_PROGRESS' || !intro) return;
    introOffered.current = true;
    setDraft((current) => (current.length === 0 ? intro : current));
  }, [intro, status]);
  const [error, setError] = useState<string | null>(null);
  const state = composerState(status);
  const check = validateReply(draft);

  const send = useMutation({
    mutationFn: (body: string) => sendSupportReply(requestId, body),
    onSuccess: () => {
      setDraft('');
      setError(null);
      onSent();
    },
    // Keep the draft so nothing typed is lost.
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Could not send the message'),
  });

  const submit = () => {
    if (!state.canSend || send.isPending) return;
    if (!check.ok) {
      setError(check.error);
      return;
    }
    send.mutate(check.body);
  };

  if (!state.canSend) {
    return <p className="rounded-lg border p-3 text-sm text-muted-foreground">{state.reason}</p>;
  }

  return (
    <div className="space-y-1">
      <div className="flex items-end gap-2">
        <Textarea
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            setError(null);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
          }}
          placeholder="Reply on WhatsApp… (Enter to send, Shift+Enter for a new line)"
          className="max-h-40"
          aria-invalid={!!error}
        />
        <Button onClick={submit} disabled={send.isPending || draft.trim().length === 0}>
          <Send className="mr-2 size-4" />
          {send.isPending ? 'Sending…' : 'Send'}
        </Button>
      </div>
      <div className="flex justify-between text-xs">
        <span className="text-destructive">{error}</span>
        <span className={check.length > SUPPORT_REPLY_MAX_LENGTH ? 'text-destructive' : 'text-muted-foreground'}>
          {check.length.toLocaleString('en-US')} / {SUPPORT_REPLY_MAX_LENGTH.toLocaleString('en-US')}
        </span>
      </div>
    </div>
  );
}

function AcceptButton({
  requestId,
  onAccepted,
}: Readonly<{ requestId: string; onAccepted: () => void }>) {
  const accept = useMutation({
    mutationFn: () => acceptSupportRequest(requestId),
    onSuccess: () => {
      toast.success('You are now chatting with the customer');
      onAccepted();
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'Could not accept the request');
      onAccepted();
    },
  });
  return (
    <Button size="sm" onClick={() => accept.mutate()} disabled={accept.isPending}>
      {accept.isPending ? 'Accepting…' : 'Accept and chat'}
    </Button>
  );
}
