import * as argon2 from 'argon2';
import { In, Repository } from 'typeorm';
import { ARGON2_OPTIONS } from '../common/constants';
import { RoleEnum } from '../common/enums/role.enum';
import { Role } from '../roles/entities/role.entity';
import { User } from '../users/entities/user.entity';
import dataSource from './data-source';

const DEFAULT_ADMIN_EMAIL = 'admin@admin.com';
const DEFAULT_ADMIN_USERNAME = 'admin';
const DEFAULT_ADMIN_PASSWORD = 'Admin@123';

async function ensureRoles(
  roleRepository: Repository<Role>,
): Promise<Record<RoleEnum, Role>> {
  const roleNames = [RoleEnum.ADMIN, RoleEnum.USER];
  const existingRoles = await roleRepository.find({
    where: { name: In(roleNames) },
  });

  const roleMap = new Map(existingRoles.map((role) => [role.name, role]));

  for (const roleName of roleNames) {
    if (!roleMap.has(roleName)) {
      const savedRole = await roleRepository.save(
        roleRepository.create({ name: roleName }),
      );
      roleMap.set(roleName, savedRole);
      console.log(`Role created: ${roleName}`);
    }
  }

  return {
    [RoleEnum.ADMIN]: roleMap.get(RoleEnum.ADMIN)!,
    [RoleEnum.USER]: roleMap.get(RoleEnum.USER)!,
  };
}

async function ensureAdminUser(
  userRepository: Repository<User>,
  adminRole: Role,
): Promise<void> {
  const adminEmail = process.env.SEED_ADMIN_EMAIL ?? DEFAULT_ADMIN_EMAIL;
  const adminUsername =
    process.env.SEED_ADMIN_USERNAME ?? DEFAULT_ADMIN_USERNAME;
  const adminPassword =
    process.env.SEED_ADMIN_PASSWORD ?? DEFAULT_ADMIN_PASSWORD;
  const forcePasswordSync =
    process.env.SEED_ADMIN_FORCE_PASSWORD_SYNC === 'true';

  const existingUser = await userRepository.findOne({
    where: [{ email: adminEmail }, { username: adminUsername }],
  });

  if (!existingUser) {
    const hashedPassword = await argon2.hash(adminPassword, ARGON2_OPTIONS);
    await userRepository.save(
      userRepository.create({
        email: adminEmail,
        username: adminUsername,
        password: hashedPassword,
        isActive: true,
        roles: [adminRole],
      }),
    );
    console.log(`Admin user created: ${adminEmail}`);
    return;
  }

  const hasAdminRole = existingUser.roles.some(
    (role) => role.name === RoleEnum.ADMIN,
  );
  let shouldSave = false;

  if (!hasAdminRole) {
    existingUser.roles = [...existingUser.roles, adminRole];
    shouldSave = true;
  }

  if (!existingUser.isActive) {
    existingUser.isActive = true;
    shouldSave = true;
  }

  if (forcePasswordSync) {
    existingUser.password = await argon2.hash(adminPassword, ARGON2_OPTIONS);
    shouldSave = true;
  }

  if (shouldSave) {
    await userRepository.save(existingUser);
    console.log(`Admin user updated: ${existingUser.email}`);
    return;
  }

  console.log(`Admin user already seeded: ${existingUser.email}`);
}

async function run(): Promise<void> {
  try {
    await dataSource.initialize();

    const roleRepository = dataSource.getRepository(Role);
    const userRepository = dataSource.getRepository(User);

    const roles = await ensureRoles(roleRepository);
    await ensureAdminUser(userRepository, roles[RoleEnum.ADMIN]);

    console.log('Seed completed successfully.');
  } catch (error) {
    console.error('Seed failed.', error);
    process.exitCode = 1;
  } finally {
    if (dataSource.isInitialized) {
      await dataSource.destroy();
    }
  }
}

void run();
