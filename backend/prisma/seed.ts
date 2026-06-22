import { PrismaClient, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  // ── Usuarios ──────────────────────────────────────────────────────────────
  const saltRounds = 10;

  const adminPassword = await bcrypt.hash('Admin1234!', saltRounds);
  const operatorPassword = await bcrypt.hash('Operator1234!', saltRounds);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@stockflow.com' },
    update: {},
    create: {
      email: 'admin@stockflow.com',
      password: adminPassword,
      role: Role.ADMIN,
    },
  });

  const operator = await prisma.user.upsert({
    where: { email: 'operator@stockflow.com' },
    update: {},
    create: {
      email: 'operator@stockflow.com',
      password: operatorPassword,
      role: Role.OPERATOR,
    },
  });

  console.log(` Users created: ${admin.email}, ${operator.email}`);

  // ── Categorías ────────────────────────────────────────────────────────────
  const electronics = await prisma.category.upsert({
    where: { name: 'Electrónica' },
    update: {},
    create: { name: 'Electrónica' },
  });

  const office = await prisma.category.upsert({
    where: { name: 'Oficina' },
    update: {},
    create: { name: 'Oficina' },
  });

  const tools = await prisma.category.upsert({
    where: { name: 'Herramientas' },
    update: {},
    create: { name: 'Herramientas' },
  });

  console.log(` Categories created: ${electronics.name}, ${office.name}, ${tools.name}`);

  // ── Productos ─────────────────────────────────────────────────────────────
  const products = [
    {
      name: 'Laptop Dell Inspiron 15',
      sku: 'ELEC-DELL-001',
      stock: 25,
      minStock: 5,
      price: 899.99,
      categoryId: electronics.id,
    },
    {
      name: 'Monitor LG 24" Full HD',
      sku: 'ELEC-LG-001',
      stock: 3,
      minStock: 5,
      price: 249.99,
      categoryId: electronics.id,
    },
    {
      name: 'Teclado Mecánico RGB',
      sku: 'ELEC-KBD-001',
      stock: 0,
      minStock: 10,
      price: 79.99,
      categoryId: electronics.id,
    },
    {
      name: 'Resma de Papel A4 500 Hojas',
      sku: 'OFIC-PAP-001',
      stock: 200,
      minStock: 50,
      price: 5.99,
      categoryId: office.id,
    },
    {
      name: 'Bolígrafos BIC (caja x12)',
      sku: 'OFIC-BIC-001',
      stock: 4,
      minStock: 20,
      price: 3.49,
      categoryId: office.id,
    },
    {
      name: 'Taladro Inalámbrico Bosch',
      sku: 'TOOL-BSH-001',
      stock: 12,
      minStock: 3,
      price: 149.99,
      categoryId: tools.id,
    },
  ];

  for (const product of products) {
    await prisma.product.upsert({
      where: { sku: product.sku },
      update: {},
      create: product,
    });
  }

  console.log(` ${products.length} products created`);
  console.log('\n Seed completed successfully!');
  console.log('\nCredentials:');
  console.log('  Admin    → admin@stockflow.com    / Admin1234!');
  console.log('  Operator → operator@stockflow.com / Operator1234!');
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
