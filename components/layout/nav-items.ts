import {
  LayoutDashboard,
  Users,
  ShoppingBag,
  Receipt,
  Package,
  FileText,
  ShieldCheck,
  ShieldAlert,
  Coins,
  Flag,
  Globe,
  AlertTriangle,
  Tag,
  Layers,
  FolderTree,
  Landmark,
  LifeBuoy,
  MessageSquare,
  Link2,
  Handshake,
  type LucideIcon,
} from 'lucide-react';
import type { AdminPermission } from '@/lib/permissions';

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  permission: AdminPermission;
}

export const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard, permission: 'dashboard:view' },
  { label: 'Orders', href: '/orders', icon: ShoppingBag, permission: 'orders:view' },
  { label: 'NEAR Intents', href: '/intents', icon: Link2, permission: 'orders:view' },
  { label: 'Transactions', href: '/transactions', icon: Receipt, permission: 'orders:view' },
  { label: 'Users', href: '/users', icon: Users, permission: 'users:view' },
  { label: 'Products', href: '/products', icon: Package, permission: 'products:view' },
  { label: 'Categories', href: '/categories', icon: FolderTree, permission: 'products:view' },
  { label: 'Brands', href: '/brands', icon: Tag, permission: 'products:view' },
  { label: 'Product lines', href: '/product-lines', icon: Layers, permission: 'products:view' },
  { label: 'Regions', href: '/regions', icon: Globe, permission: 'products:view' },
  { label: 'Currency rates', href: '/pricing', icon: Coins, permission: 'pricing:view' },
  { label: 'Fraud Review', href: '/fraud', icon: ShieldAlert, permission: 'fraud:view' },
  {
    label: 'Manual payments',
    href: '/manual-payments',
    icon: Landmark,
    permission: 'orders:view',
  },
  {
    label: 'Payment exceptions',
    href: '/payment-exceptions',
    icon: AlertTriangle,
    permission: 'orders:view',
  },
  {
    label: 'Support requests',
    href: '/support-requests',
    icon: LifeBuoy,
    permission: 'orders:view',
  },
  {
    label: 'WhatsApp messages',
    href: '/whatsapp-messages',
    icon: MessageSquare,
    permission: 'orders:view',
  },
  { label: 'Feature Flags', href: '/feature-flags', icon: Flag, permission: 'feature-flags:view' },
  {
    label: 'Voucher Codes',
    href: '/voucher-codes',
    icon: Tag,
    permission: 'voucher-codes:view',
  },
  { label: 'Audit Log', href: '/audit', icon: FileText, permission: 'audit:view' },
  {
    label: 'Partners',
    href: '/partners',
    icon: Handshake,
    permission: 'partners:manage',
  },
  {
    label: 'Team',
    href: '/admins',
    icon: ShieldCheck,
    permission: 'admins:manage',
  },
];
