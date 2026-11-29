'use client';

import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ApiError } from '@/lib/api/client';
import { endSupportChat } from '@/lib/api/support-requests';

/** SUPPORT-005: end a live chat; the customer goes back to the bot and is told so. */
export function EndSupportChatDialog({
  requestId,
  onEnded,
  trigger,
}: Readonly<{ requestId: string; onEnded?: () => void; trigger: React.ReactNode }>) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');

  const mutation = useMutation({
    mutationFn: () => endSupportChat(requestId, note.trim() || undefined),
    onSuccess: () => {
      toast.success('Chat ended. The customer is back with the bot.');
      setOpen(false);
      setNote('');
      onEnded?.();
    },
    onError: (err) =>
      toast.error(err instanceof ApiError ? err.message : 'Could not end the chat'),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={trigger as React.ReactElement} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>End this chat?</DialogTitle>
          <DialogDescription>
            The customer gets a message saying the chat has ended and goes back to the
            PandaPay assistant. The request is marked resolved.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="support-end-note">Resolution note (optional)</Label>
          <Input
            id="support-end-note"
            value={note}
            maxLength={500}
            onChange={(e) => setNote(e.target.value)}
            placeholder="What was the outcome?"
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={mutation.isPending}>
            Keep chatting
          </Button>
          <Button variant="destructive" onClick={() => mutation.mutate()} disabled={mutation.isPending}>
            {mutation.isPending ? 'Ending…' : 'End chat'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
