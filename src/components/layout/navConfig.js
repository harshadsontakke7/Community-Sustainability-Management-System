import {
  Activity,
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
    { label: 'Waste', to: '/app/admin/waste', icon: Trash2 },
    { label: 'Water', to: '/app/admin/water', icon: Droplets },
    { label: 'Electricity', to: '/app/admin/electricity', icon: Zap },
    { label: 'Initiatives', to: '/app/admin/initiatives', icon: Leaf },
    { label: 'Latveria Control', to: '/app/admin/control', icon: Activity },
  ],
  resident: [
    { label: 'Overview', to: '/app/resident', icon: LayoutDashboard, end: true },
    { label: 'Waste', to: '/app/waste', icon: Trash2 },
    { label: 'Water', to: '/app/water', icon: Droplets },
    { label: 'Electricity', to: '/app/electricity', icon: Zap },
    { label: 'Initiatives', to: '/app/initiatives', icon: Leaf },
    { label: 'Latveria Control', to: '/app/control', icon: Activity },
  ],
  collector: [
    { label: 'Overview', to: '/app/collector', icon: LayoutDashboard, end: true },
    { label: 'Routes', icon: Route, soon: true },
    { label: 'Pickups', to: '/app/collector/pickups', icon: Trash2 },
    { label: 'Initiatives', to: '/app/collector/initiatives', icon: Leaf },
  ],
};

export const ACCOUNT_NAV = [{ label: 'Profile', to: '/app/profile', icon: UserCircle }];
