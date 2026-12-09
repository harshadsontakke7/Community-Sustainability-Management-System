export const BRAND = {
  name: 'VERDEXA',
  tagline: 'Smarter Communities. Greener Futures.',
};

export const ROLES = {
  ADMIN: 'admin',
  RESIDENT: 'resident',
  COLLECTOR: 'collector',
};

export const ROLE_META = {
  admin: {
    label: 'Community Admin',
    description: 'Oversee users, resources and community-wide sustainability goals.',
    home: '/app/admin',
  },
  resident: {
    label: 'Resident',
    description: 'Track your household usage, request pickups and join initiatives.',
    home: '/app/resident',
  },
  collector: {
    label: 'Waste Collector',
    description: 'Manage collection routes, pickups and field reports.',
    home: '/app/collector',
  },
};

// Roles a person may choose for themselves at sign-up. Admin is never self-assigned.
export const SELF_SIGNUP_ROLES = [ROLES.RESIDENT, ROLES.COLLECTOR];

export const homeForRole = (role) => ROLE_META[role]?.home ?? '/app/resident';
