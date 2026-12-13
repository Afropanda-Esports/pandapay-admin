import { Badge } from '@/components/ui/badge';
import type { KeyState } from '@/lib/partners';
import type { PartnerStatus } from '@/lib/types';

const STATUS_STYLE: Record<PartnerStatus, { label: string; className: string }> = {
  ACTIVE: {
    label: 'Active',
    className: 'bg-success-100 text-success-700 hover:bg-success-100 border-0',
  },
  SUSPENDED: {
    label: 'Suspended',
    className: 'bg-warning-100 text-warning-700 hover:bg-warning-100 border-0',
  },
  REVOKED: {
    label: 'Revoked',
    className: 'bg-error-100 text-error-700 hover:bg-error-100 border-0',
  },
};

export function PartnerStatusBadge({ status }: Readonly<{ status: PartnerStatus }>) {
  const style = STATUS_STYLE[status];
  return <Badge className={style.className}>{style.label}</Badge>;
}

const KEY_STYLE: Record<KeyState, { label: string; className: string }> = {
  active: STATUS_STYLE.ACTIVE,
  expired: {
    label: 'Expired',
    className: 'bg-neutral-100 text-neutral-500 hover:bg-neutral-100 border-0',
  },
  revoked: STATUS_STYLE.REVOKED,
};

export function KeyStateBadge({ state }: Readonly<{ state: KeyState }>) {
  const style = KEY_STYLE[state];
  return <Badge className={style.className}>{style.label}</Badge>;
}

export function EnvironmentBadge({ environment }: Readonly<{ environment: string }>) {
  return environment === 'live' ? (
    <Badge className="bg-info-100 text-info-700 hover:bg-info-100 border-0">Live</Badge>
  ) : (
    <Badge className="bg-neutral-100 text-neutral-500 hover:bg-neutral-100 border-0">
      Test
    </Badge>
  );
}
