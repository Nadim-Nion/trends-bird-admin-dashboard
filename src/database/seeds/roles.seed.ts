import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function seedRoles() {
  const userRole = await prisma.role.upsert({
    where: { name: 'USER' },
    update: {},
    create: {
      name: 'USER',
      description: 'Standard user role',
      status: 'ACTIVE',
    },
  });

  const adminRole = await prisma.role.upsert({
    where: { name: 'ADMIN' },
    update: {},
    create: {
      name: 'ADMIN',
      description: 'Admin role with all permissions',
      status: 'ACTIVE',
      permissions: {
        connect: [], // Connect all permissions here
      },
    },
  });

  console.log('✅ Roles seeded:', {
    userRole: userRole.name,
    adminRole: adminRole.name,
  });
}

seedRoles()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
