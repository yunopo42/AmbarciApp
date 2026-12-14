import { randomUUID } from 'node:crypto';

import type { Member, OrganizationMembership, OrganizationRole, Warehouse } from '@ambarci/shared';

import type { WarehousesRepository } from '../../src/modules/inventory/warehouses.repository.js';
import type {
  AcceptInvitationResult,
  GrantAccessResult,
  OrganizationsRepository,
} from '../../src/modules/organizations/organizations.repository.js';

// Veritabanı olmadan çalışan CI testleri için repository'lerin bellek içi sürümleri. Gerçek repository'lerin
// sözleşmesini taklit eder; kilit, kısıt ve RLS davranışı gerçek veritabanı testlerinde (test-db/) sınanır.

interface MembershipRow {
  id: string;
  organizationId: string;
  userId: string;
  role: OrganizationRole;
  isActive: boolean;
}

interface InvitationRow {
  organizationId: string;
  code: string;
  role: OrganizationRole;
  expiresAt: Date;
  usedAt: Date | null;
}

interface WarehouseRow extends Warehouse {
  organizationId: string;
}

export class InMemoryStore {
  readonly organizations = new Map<string, string>();
  readonly memberships: MembershipRow[] = [];
  readonly invitations: InvitationRow[] = [];
  readonly warehouses: WarehouseRow[] = [];
  /** organizationId:membershipId:warehouseId */
  readonly access = new Set<string>();

  addOrganization(name: string): string {
    const id = randomUUID();
    this.organizations.set(id, name);
    return id;
  }

  addMember(organizationId: string, userId: string, role: OrganizationRole, isActive = true): string {
    const id = randomUUID();
    this.memberships.push({ id, organizationId, userId, role, isActive });
    return id;
  }

  addWarehouse(organizationId: string, name: string): string {
    const id = randomUUID();
    this.warehouses.push({ id, organizationId, name, type: 'WAREHOUSE', isActive: true });
    return id;
  }

  addInvitation(row: InvitationRow): void {
    this.invitations.push(row);
  }
}

type OrganizationsRepositoryContract = Pick<OrganizationsRepository, keyof OrganizationsRepository>;
type WarehousesRepositoryContract = Pick<WarehousesRepository, keyof WarehousesRepository>;

export function inMemoryOrganizationsRepository(store: InMemoryStore): OrganizationsRepositoryContract {
  const membershipOf = (userId: string, organizationId: string): MembershipRow | undefined =>
    store.memberships.find((row) => row.userId === userId && row.organizationId === organizationId);

  return {
    async findActiveMembership(userId, organizationId) {
      const row = membershipOf(userId, organizationId);
      return row?.isActive ? { id: row.id, role: row.role } : null;
    },
    async activeMemberUserIds(organizationId, role) {
      return store.memberships
        .filter((row) => row.organizationId === organizationId && row.isActive && (!role || row.role === role))
        .map((row) => row.userId);
    },
    async lockForAccountDeletion(_executor, userId) {
      return store.memberships
        .filter((row) => row.userId === userId)
        .map((row) => ({ id: row.id, organizationId: row.organizationId, role: row.role }));
    },
    async soleAdminOrganizations(_executor, userId) {
      const others = (organizationId: string): MembershipRow[] =>
        store.memberships.filter((row) => row.organizationId === organizationId && row.userId !== userId && row.isActive);
      return store.memberships
        .filter((row) => row.userId === userId && row.isActive && row.role === 'ADMIN')
        .filter((row) => others(row.organizationId).length > 0 && !others(row.organizationId).some((other) => other.role === 'ADMIN'))
        .map((row) => ({ id: row.organizationId, name: store.organizations.get(row.organizationId) ?? '' }));
    },
    async createWithAdmin(name, userId): Promise<OrganizationMembership> {
      const id = store.addOrganization(name);
      store.addMember(id, userId, 'ADMIN');
      return { id, name, role: 'ADMIN', warehouseIds: [] };
    },
    async listMemberships(userId) {
      return store.memberships
        .filter((row) => row.userId === userId && row.isActive)
        .map((row) => ({
          id: row.organizationId,
          name: store.organizations.get(row.organizationId) ?? '',
          role: row.role,
          warehouseIds: store.warehouses
            .filter((warehouse) => store.access.has(`${row.organizationId}:${row.id}:${warehouse.id}`))
            .map((warehouse) => warehouse.id),
        }));
    },
    async createInvitation(input) {
      store.addInvitation({ ...input, usedAt: null });
    },
    async listValidInvitations(organizationId, now) {
      return store.invitations
        .filter((row) => row.organizationId === organizationId && !row.usedAt && row.expiresAt > now)
        .map(({ code, role, expiresAt }) => ({ code, role, expiresAt }))
        .reverse();
    },
    async acceptInvitation(code, userId, now): Promise<AcceptInvitationResult> {
      const invitation = store.invitations.find((row) => row.code === code);
      if (!invitation) {
        return { kind: 'not_found' };
      }
      if (invitation.usedAt) {
        return { kind: 'used' };
      }
      if (invitation.expiresAt <= now) {
        return { kind: 'expired' };
      }
      if (membershipOf(userId, invitation.organizationId)) {
        return { kind: 'already_member' };
      }
      store.addMember(invitation.organizationId, userId, invitation.role);
      invitation.usedAt = now;
      const name = store.organizations.get(invitation.organizationId) ?? '';
      return { kind: 'accepted', organization: { id: invitation.organizationId, name, role: invitation.role, warehouseIds: [] } };
    },
    async listMembers(organizationId): Promise<Member[]> {
      return store.memberships
        .filter((row) => row.organizationId === organizationId)
        .map((row) => ({
          id: row.id,
          userId: row.userId,
          email: null,
          role: row.role,
          isActive: row.isActive,
          warehouseIds: store.warehouses
            .filter((warehouse) => store.access.has(`${organizationId}:${row.id}:${warehouse.id}`))
            .map((warehouse) => warehouse.id),
        }));
    },
    async findMemberEmails(organizationId, userIds) {
      // Bellekteki kullanıcıların e-postası yok (listMembers'taki gibi null).
      return store.memberships
        .filter((row) => row.organizationId === organizationId && userIds.includes(row.userId))
        .map((row) => ({ userId: row.userId, email: null }));
    },
    async grantWarehouseAccess(organizationId, membershipId, warehouseId): Promise<GrantAccessResult> {
      // Gerçek veritabanında bunu bileşik yabancı anahtarlar sağlar.
      if (!store.memberships.some((row) => row.id === membershipId && row.organizationId === organizationId)) {
        return 'member_not_found';
      }
      if (!store.warehouses.some((row) => row.id === warehouseId && row.organizationId === organizationId)) {
        return 'warehouse_not_found';
      }
      store.access.add(`${organizationId}:${membershipId}:${warehouseId}`);
      return 'granted';
    },
    async revokeWarehouseAccess(organizationId, membershipId, warehouseId) {
      return store.access.delete(`${organizationId}:${membershipId}:${warehouseId}`);
    },
    async listWarehouseAccess(organizationId, membershipId) {
      return store.warehouses
        .filter((warehouse) => store.access.has(`${organizationId}:${membershipId}:${warehouse.id}`))
        .map((warehouse) => warehouse.id);
    },
    async hasWarehouseAccess(organizationId, membershipId, warehouseId) {
      return store.access.has(`${organizationId}:${membershipId}:${warehouseId}`);
    },
    async findOperationAccess(_executor, organizationId, userId, warehouseIds) {
      const row = membershipOf(userId, organizationId);
      if (!row?.isActive) {
        return null;
      }
      return {
        role: row.role,
        deniedWarehouseIds: warehouseIds.filter((id) => !store.access.has(`${organizationId}:${row.id}:${id}`)),
      };
    },
  };
}

export function inMemoryWarehousesRepository(store: InMemoryStore): WarehousesRepositoryContract {
  const toWarehouse = ({ id, name, type, isActive }: WarehouseRow): Warehouse => ({ id, name, type, isActive });
  // Gerçek veritabanındaki warehouses_org_name_key kısıtının hatasını taklit eder (postgres.js hata biçimi).
  const assertUniqueName = (organizationId: string, name: string, exceptId?: string): void => {
    const taken = store.warehouses.some(
      (row) => row.organizationId === organizationId && row.name === name && row.id !== exceptId,
    );
    if (taken) {
      throw Object.assign(new Error('duplicate key'), { code: '23505', constraint_name: 'warehouses_org_name_key' });
    }
  };
  return {
    async listByOrganization(organizationId) {
      return store.warehouses.filter((row) => row.organizationId === organizationId).map(toWarehouse);
    },
    async findById(organizationId, warehouseId) {
      const row = store.warehouses.find((item) => item.organizationId === organizationId && item.id === warehouseId);
      return row ? toWarehouse(row) : null;
    },
    async create(organizationId, input) {
      assertUniqueName(organizationId, input.name);
      const row: WarehouseRow = { id: randomUUID(), organizationId, ...input };
      store.warehouses.push(row);
      return toWarehouse(row);
    },
    async update(organizationId, warehouseId, input) {
      const row = store.warehouses.find((item) => item.organizationId === organizationId && item.id === warehouseId);
      if (!row) {
        return null;
      }
      assertUniqueName(organizationId, input.name, warehouseId);
      Object.assign(row, input);
      return toWarehouse(row);
    },
    async findStatuses(_executor, organizationId, warehouseIds) {
      return store.warehouses
        .filter((row) => row.organizationId === organizationId && warehouseIds.includes(row.id))
        .map((row) => ({ id: row.id, name: row.name, isActive: row.isActive }));
    },
  };
}
