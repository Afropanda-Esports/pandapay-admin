'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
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
import { ApiError } from '@/lib/api/client';
import { createPartner } from '@/lib/api/partners';

import {
  EMPTY_PARTNER_FORM,
  formToSettings,
  partnerSchema,
  type PartnerFormInput,
  type PartnerFormOutput,
} from './partner-form';
import { PartnerFormFields } from './partner-form-fields';

/** Creates a partner, then opens its page so a key can be issued. */
export function CreatePartnerDialog() {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const queryClient = useQueryClient();

  const form = useForm<PartnerFormInput>({
    resolver: zodResolver(partnerSchema),
    defaultValues: EMPTY_PARTNER_FORM,
  });

  const mutation = useMutation({
    mutationFn: (values: PartnerFormOutput) =>
      createPartner(formToSettings(values)),
    onSuccess: (partner) => {
      toast.success(`${partner.name} created. Issue a key to let them connect.`);
      queryClient.invalidateQueries({ queryKey: ['partners'] });
      setOpen(false);
      form.reset(EMPTY_PARTNER_FORM);
      router.push(`/partners/${partner.id}`);
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'Could not create partner');
    },
  });

  const onSubmit = form.handleSubmit((values) =>
    mutation.mutate(values as PartnerFormOutput),
  );

  const handleOpenChange = (next: boolean) => {
    if (mutation.isPending) return;
    setOpen(next);
    if (!next) form.reset(EMPTY_PARTNER_FORM);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={
          <Button>
            <Plus className="size-4" />
            New partner
          </Button>
        }
      />
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={onSubmit} noValidate>
          <DialogHeader>
            <DialogTitle>New partner</DialogTitle>
            <DialogDescription>
              A partner is a third party allowed to call the PandaPay API. You
              issue its API key on the next screen.
            </DialogDescription>
          </DialogHeader>

          <div className="py-4">
            <PartnerFormFields
              form={form}
              disabled={mutation.isPending}
              idPrefix="new-partner"
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={mutation.isPending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? 'Creating…' : 'Create partner'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
