import { requirePageRole } from '@/lib/auth';
import { listUsers } from '@/db/queries/users';
import { UserTable } from '@/components/admin/user-table';

export const metadata = { title: 'People — Waste Ops' };

export default async function UsersPage() {
  const user = await requirePageRole('admin');
  const users = await listUsers(user.organizationId);

  return <UserTable users={users} currentUserId={user.id} />;
}
