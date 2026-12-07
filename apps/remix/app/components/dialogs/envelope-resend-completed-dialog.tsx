import { getRecipientType } from '@documenso/lib/client-only/recipient-type';
import { AppError } from '@documenso/lib/errors/app-error';
import type { TEnvelope } from '@documenso/lib/types/envelope';
import type { TEnvelopeRecipientLite } from '@documenso/lib/types/recipient';
import { recipientAbbreviation } from '@documenso/lib/utils/recipient-formatter';
import { isRecipientEmailValidForSending } from '@documenso/lib/utils/recipients';
import { trpc as trpcReact } from '@documenso/trpc/react';
import { cn } from '@documenso/ui/lib/utils';
import { Button } from '@documenso/ui/primitives/button';
import { Checkbox } from '@documenso/ui/primitives/checkbox';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@documenso/ui/primitives/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel } from '@documenso/ui/primitives/form/form';
import { useToast } from '@documenso/ui/primitives/use-toast';
import { zodResolver } from '@hookform/resolvers/zod';
import { msg } from '@lingui/core/macro';
import { Trans, useLingui } from '@lingui/react/macro';
import { DocumentStatus, EnvelopeType } from '@prisma/client';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import * as z from 'zod';
import { StackAvatar } from '../general/stack-avatar';

export type EnvelopeResendCompletedDialogProps = {
  envelope: Pick<TEnvelope, 'id' | 'status' | 'type' | 'deletedAt'> & {
    recipients: TEnvelopeRecipientLite[];
  };
  trigger?: React.ReactNode;
};

export const ZEnvelopeResendCompletedFormSchema = z.object({
  recipients: z.array(z.number()).min(1, {
    message: msg`You must select at least one item`.id,
  }),
});

export type TEnvelopeResendCompletedFormSchema = z.infer<typeof ZEnvelopeResendCompletedFormSchema>;

/**
 * Emails a completed document again, with its signed PDF, to the recipients chosen.
 */
export const EnvelopeResendCompletedDialog = ({ envelope, trigger }: EnvelopeResendCompletedDialogProps) => {
  // Only recipients with an email address can be sent a copy.
  const recipients = envelope.recipients.filter((recipient) => isRecipientEmailValidForSending(recipient));

  const { toast } = useToast();
  const { t } = useLingui();

  const [isOpen, setIsOpen] = useState(false);

  const { mutateAsync: resendCompletedEnvelope } = trpcReact.envelope.resendCompleted.useMutation();

  const form = useForm<TEnvelopeResendCompletedFormSchema>({
    defaultValues: {
      recipients: [],
    },
    resolver: zodResolver(ZEnvelopeResendCompletedFormSchema),
  });

  const {
    handleSubmit,
    formState: { isSubmitting },
  } = form;

  const onFormSubmit = async ({ recipients }: TEnvelopeResendCompletedFormSchema) => {
    try {
      await resendCompletedEnvelope({ envelopeId: envelope.id, recipients });

      toast({
        title: t`Signed copy sent`,
        description: t`The signed document is being emailed to the recipients you chose.`,
        duration: 5000,
      });

      setIsOpen(false);
    } catch (err) {
      const error = AppError.parseError(err);

      toast({
        title: t`Something went wrong`,
        description: error.message || t`The signed document could not be sent. Please try again later.`,
        variant: 'destructive',
        duration: 7500,
      });
    }
  };

  useEffect(() => {
    if (!isOpen) {
      form.reset();
    }
  }, [isOpen]);

  if (
    envelope.status !== DocumentStatus.COMPLETED ||
    envelope.type !== EnvelopeType.DOCUMENT ||
    envelope.deletedAt !== null
  ) {
    return null;
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>

      <DialogContent className="max-w-md" hideClose>
        <DialogHeader>
          <DialogTitle>
            <Trans>Send Signed Copy</Trans>
          </DialogTitle>

          <DialogDescription>
            <Trans>Email the signed document again to the recipients you choose</Trans>
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={handleSubmit(onFormSubmit)}>
            <fieldset disabled={isSubmitting}>
              <FormField
                control={form.control}
                name="recipients"
                render={({ field: { value, onChange } }) => (
                  <>
                    {recipients.map((recipient) => (
                      <FormItem key={recipient.id} className="flex flex-row items-center justify-between gap-x-3 px-3">
                        <FormLabel
                          className={cn('my-2 flex items-center gap-2 font-normal', {
                            'opacity-50': !value.includes(recipient.id),
                          })}
                        >
                          <StackAvatar
                            key={recipient.id}
                            type={getRecipientType(recipient)}
                            fallbackText={recipientAbbreviation(recipient)}
                          />
                          {recipient.email}
                        </FormLabel>

                        <FormControl>
                          <Checkbox
                            className="h-5 w-5 rounded-full"
                            value={recipient.id}
                            checked={value.includes(recipient.id)}
                            onCheckedChange={(checked: boolean) =>
                              checked
                                ? onChange([...value, recipient.id])
                                : onChange(value.filter((v) => v !== recipient.id))
                            }
                          />
                        </FormControl>
                      </FormItem>
                    ))}
                  </>
                )}
              />

              <DialogFooter className="mt-4">
                <DialogClose asChild>
                  <Button type="button" variant="secondary" disabled={isSubmitting}>
                    <Trans>Cancel</Trans>
                  </Button>
                </DialogClose>

                <Button loading={isSubmitting} type="submit">
                  <Trans>Send</Trans>
                </Button>
              </DialogFooter>
            </fieldset>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};
