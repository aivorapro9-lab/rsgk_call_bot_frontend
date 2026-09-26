export const ROLE_LABELS = {
  customer: 'Customer',
  admin: 'Admin',
  super_admin: 'Super admin',
}

export const isSuperAdmin = (auth) => auth?.role === 'super_admin'
