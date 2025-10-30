import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seeding...');

  // Create users
  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@sns.lk' },
    update: {},
    create: {
      email: 'admin@sns.lk',
      name: 'Admin User',
      role: 'admin',
      password: await bcrypt.hash('admin123', 10),
    },
  });

  const managerUser = await prisma.user.upsert({
    where: { email: 'manager@sns.lk' },
    update: {},
    create: {
      email: 'manager@sns.lk',
      name: 'Priya Fernando',
      role: 'manager',
      password: await bcrypt.hash('manager123', 10),
    },
  });

  const salesmanUser = await prisma.user.upsert({
    where: { email: 'salesman1@sns.lk' },
    update: {},
    create: {
      email: 'salesman1@sns.lk',
      name: 'Nimal Perera',
      role: 'salesman',
      password: await bcrypt.hash('sales123', 10),
    },
  });

  // Create additional salesman users
  const salesman2User = await prisma.user.upsert({
    where: { email: 'salesman2@sns.lk' },
    update: {},
    create: {
      email: 'salesman2@sns.lk',
      name: 'Kumari Silva',
      role: 'salesman',
      password: await bcrypt.hash('sales123', 10),
    },
  });

  const salesman3User = await prisma.user.upsert({
    where: { email: 'salesman3@sns.lk' },
    update: {},
    create: {
      email: 'salesman3@sns.lk',
      name: 'Ravi Wickramasinghe',
      role: 'salesman',
      password: await bcrypt.hash('sales123', 10),
    },
  });

  console.log('✅ Users created');

  // Create employees
  const managerEmployee = await prisma.employee.upsert({
    where: { email: 'manager@sns.lk' },
    update: {},
    create: {
      name: 'Channa Fernando',
      email: 'manager@sns.lk',
      phone: '+94 77 123 4567',
      role: 'manager',
      address: '123 Galle Road, Colombo 03',
      joinDate: new Date('2023-01-15'),
      salary: 150000,
      commission: 0,
      target: 0,
      status: 'active',
      userId: managerUser.id,
    },
  });

  const salesmanEmployee = await prisma.employee.upsert({
    where: { email: 'salesman1@sns.lk' },
    update: {},
    create: {
      name: 'Nimal Perera',
      email: 'salesman1@sns.lk',
      phone: '+94 77 234 5678',
      role: 'salesman',
      address: '45 Kandy Road, Kaduwela',
      joinDate: new Date('2023-03-20'),
      salary: 60000,
      commission: 5,
      target: 500000,
      status: 'active',
      userId: salesmanUser.id,
    },
  });

  const salesman2Employee = await prisma.employee.upsert({
    where: { email: 'salesman2@sns.lk' },
    update: {},
    create: {
      name: 'Kumari Silva',
      email: 'salesman2@sns.lk',
      phone: '+94 77 345 6789',
      role: 'salesman',
      address: '78 Negombo Road, Ja-Ela',
      joinDate: new Date('2023-02-10'),
      salary: 60000,
      commission: 5,
      target: 500000,
      status: 'active',
      userId: salesman2User.id,
    },
  });

  const salesman3Employee = await prisma.employee.upsert({
    where: { email: 'salesman3@sns.lk' },
    update: {},
    create: {
      name: 'Ravi Wickramasinghe',
      email: 'salesman3@sns.lk',
      phone: '+94 77 456 7890',
      role: 'salesman',
      address: '12 High Level Road, Nugegoda',
      joinDate: new Date('2023-04-05'),
      salary: 60000,
      commission: 5,
      target: 500000,
      status: 'active',
      userId: salesman3User.id,
    },
  });

  console.log('✅ Employees created');

  // Create products
  const products = [
    {
      name: 'Basmati Rice - Premium',
      category: 'rice' as const,
      sku: 'RICE-BAS-001',
      unit: 'kg',
      price: 350,
      stock: 5000,
      reorderLevel: 1000,
      description: 'Premium quality Basmati rice from Pakistan',
    },
    {
      name: 'Samba Rice - Local',
      category: 'rice' as const,
      sku: 'RICE-SAM-002',
      unit: 'kg',
      price: 180,
      stock: 8000,
      reorderLevel: 2000,
      description: 'Local Samba rice from Ampara district',
    },
    {
      name: 'Nadu Rice - White',
      category: 'rice' as const,
      sku: 'RICE-NAD-003',
      unit: 'kg',
      price: 160,
      stock: 10000,
      reorderLevel: 2500,
      description: 'White Nadu rice for daily consumption',
    },
    {
      name: 'Red Rice - Organic',
      category: 'rice' as const,
      sku: 'RICE-RED-004',
      unit: 'kg',
      price: 220,
      stock: 3000,
      reorderLevel: 800,
      description: 'Organic red rice from Anuradhapura',
    },
    {
      name: 'Coconut Oil - Pure',
      category: 'oil' as const,
      sku: 'OIL-COC-001',
      unit: 'liter',
      price: 650,
      stock: 2000,
      reorderLevel: 500,
      description: 'Pure coconut oil extracted from fresh coconuts',
    },
    {
      name: 'Sunflower Oil',
      category: 'oil' as const,
      sku: 'OIL-SUN-002',
      unit: 'liter',
      price: 580,
      stock: 2500,
      reorderLevel: 600,
      description: 'Refined sunflower cooking oil',
    },
    {
      name: 'Palmolein Oil',
      category: 'oil' as const,
      sku: 'OIL-PAL-003',
      unit: 'liter',
      price: 520,
      stock: 3000,
      reorderLevel: 700,
      description: 'Palmolein cooking oil',
    },
    {
      name: 'Sesame Oil - Cold Pressed',
      category: 'oil' as const,
      sku: 'OIL-SES-004',
      unit: 'liter',
      price: 1200,
      stock: 500,
      reorderLevel: 150,
      description: 'Cold pressed sesame oil (Gingelly oil)',
    },
  ];

  for (const product of products) {
    await prisma.product.upsert({
      where: { sku: product.sku },
      update: {},
      create: product,
    });
  }

  console.log('✅ Products created');

  // Create customers with unique IDs for upsert
  const customers = [
    {
      id: 'customer-001',
      shopName: 'Cargills Food City - Nugegoda',
      ownerName: 'Sunil Jayawardena',
      phone: '+94 11 281 5656',
      email: 'nugegoda@cargills.lk',
      address: 'Old Kesbewa Road',
      city: 'Nugegoda',
      district: 'Colombo',
      creditLimit: 500000,
      outstandingBalance: 75000,
      salesmanId: salesmanEmployee.id,
      status: 'active' as const,
    },
    {
      id: 'customer-002',
      shopName: 'Keells Super - Kaduwela',
      ownerName: 'Ashoka Perera',
      phone: '+94 11 253 4567',
      email: 'kaduwela@keells.lk',
      address: 'Colombo Road',
      city: 'Kaduwela',
      district: 'Colombo',
      creditLimit: 800000,
      outstandingBalance: 120000,
      salesmanId: salesmanEmployee.id,
      status: 'active' as const,
    },
    {
      id: 'customer-003',
      shopName: 'Sathosa - Ja-Ela',
      ownerName: 'Lakshmi Fernando',
      phone: '+94 11 223 7788',
      email: 'jaela@sathosa.lk',
      address: 'Main Street',
      city: 'Ja-Ela',
      district: 'Gampaha',
      creditLimit: 300000,
      outstandingBalance: 45000,
      salesmanId: salesman2Employee.id,
      status: 'active' as const,
    },
    {
      id: 'customer-004',
      shopName: 'Arpico Supercenter - Negombo',
      ownerName: 'Chaminda Silva',
      phone: '+94 31 222 3344',
      email: 'negombo@arpico.lk',
      address: 'Chilaw Road',
      city: 'Negombo',
      district: 'Gampaha',
      creditLimit: 600000,
      outstandingBalance: 85000,
      salesmanId: salesman2Employee.id,
      status: 'active' as const,
    },
    {
      id: 'customer-005',
      shopName: 'Laugfs Supermarket - Maharagama',
      ownerName: 'Ranjith Wijesinghe',
      phone: '+94 11 285 6677',
      email: 'maharagama@laugfs.lk',
      address: 'High Level Road',
      city: 'Maharagama',
      district: 'Colombo',
      creditLimit: 400000,
      outstandingBalance: 60000,
      salesmanId: salesman3Employee.id,
      status: 'active' as const,
    },
  ];

  for (const customer of customers) {
    await prisma.customer.upsert({
      where: { id: customer.id },
      update: {},
      create: customer,
    });
  }

  console.log('✅ Customers created');

  // Create sample sales - FIXED: Use userId instead of employeeId for salesmanId
  const riceProduct = await prisma.product.findFirst({ where: { sku: 'RICE-BAS-001' } });
  const oilProduct = await prisma.product.findFirst({ where: { sku: 'OIL-COC-001' } });
  const sambaProduct = await prisma.product.findFirst({ where: { sku: 'RICE-SAM-002' } });
  const sunflowerProduct = await prisma.product.findFirst({ where: { sku: 'OIL-SUN-002' } });

  const customer1 = await prisma.customer.findFirst({ where: { phone: '+94 11 281 5656' } });
  const customer2 = await prisma.customer.findFirst({ where: { phone: '+94 11 253 4567' } });

  if (riceProduct && oilProduct && sambaProduct && sunflowerProduct && customer1 && customer2) {
    // Sale 1 - FIXED: Use salesmanUser.id instead of salesmanEmployee.id
    const sale1 = await prisma.sale.create({
      data: {
        invoiceNumber: 'INV-2025-0001',
        customerId: customer1.id,
        salesmanId: salesmanUser.id, // Use user ID, not employee ID
        date: new Date('2025-01-15'),
        subtotal: 67500,
        tax: 6750,
        discount: 2000,
        total: 72250,
        paymentStatus: 'paid',
        paymentMethod: 'bank',
        notes: 'Monthly order',
        items: {
          create: [
            {
              productId: riceProduct.id,
              quantity: 100,
              price: 350,
              total: 35000,
            },
            {
              productId: oilProduct.id,
              quantity: 50,
              price: 650,
              total: 32500,
            },
          ],
        },
      },
    });

    // Sale 2 - FIXED: Use salesmanUser.id instead of salesmanEmployee.id
    const sale2 = await prisma.sale.create({
      data: {
        invoiceNumber: 'INV-2025-0002',
        customerId: customer2.id,
        salesmanId: salesmanUser.id, // Use user ID, not employee ID
        date: new Date('2025-01-18'),
        subtotal: 82400,
        tax: 8240,
        discount: 3000,
        total: 87640,
        paymentStatus: 'partial',
        paymentMethod: 'credit',
        notes: 'Partial payment received',
        items: {
          create: [
            {
              productId: sambaProduct.id,
              quantity: 200,
              price: 180,
              total: 36000,
            },
            {
              productId: sunflowerProduct.id,
              quantity: 80,
              price: 580,
              total: 46400,
            },
          ],
        },
      },
    });

    // Create payments for sale 2
    await prisma.payment.create({
      data: {
        saleId: sale2.id,
        customerId: customer2.id,
        amount: 40000,
        method: 'bank',
        reference: 'BANK-001',
        notes: 'Partial payment',
        userId: salesmanUser.id,
      },
    });

    console.log('✅ Sample sales and payments created');
  }

  console.log('🎉 Database seeding completed successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Error during seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });