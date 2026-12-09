import {
  LayoutDashboard,
  Users,
  Trash2,
  Droplets,
  Zap,
  Leaf,
  Route,
  UserCircle,
} from 'lucide-react';

// Future modules are listed as `soon: true` so navigation is stable across features.
export const NAV_BY_ROLE = {
  admin: [
    { label: 'Overview', to: '/app/admin', icon: LayoutDashboard, end: true },
    { label: 'Users', to: '/app/admin/users', icon: Users },
    { label: 'Waste', icon: Trash2, soon: true },
    { label: 'Water', to: '/app/admin/water', icon: Droplets },
    { label: 'Electricity', to: '/app/admin/electricity', icon: Zap },
    { label: 'Initiatives', icon: Leaf, soon: true },
  ],
  resident: [
    { label: 'Overview', to: '/app/resident', icon: LayoutDashboard, end: true },
    { label: 'Waste', icon: Trash2, soon: true },
    { label: 'Water', to: '/app/water', icon: Droplets },
    { label: 'Electricity', to: '/app/electricity', icon: Zap },
    { label: 'Initiatives', icon: Leaf, soon: true },
  ],
  collector: [
    { label: 'Overview', to: '/app/collector', icon: LayoutDashboard, end: true },
    { label: 'Routes', icon: Route, soon: true },
    { label: 'Pickups', icon: Trash2, soon: true },
  ],
};

export const ACCOUNT_NAV = [{ label: 'Profile', to: '/app/profile', icon: UserCircle }];
