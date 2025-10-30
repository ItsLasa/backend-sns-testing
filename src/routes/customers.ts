import express from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticate, AuthRequest } from '../middleware/auth';
import { validate, schemas } from '../middleware/validation';

const router = express.Router();
const prisma = new PrismaClient();

// @route   GET /api/customers
// @desc    Get all customers
// @access  Private
router.get('/', authenticate, async (req: AuthRequest, res) => {
  try {
    const { search, city, district, status, salesmanId } = req.query;

    const where: any = {};

    // Filter by salesman if user is a salesman
    if (req.user!.role === 'salesman') {
      const employee = await prisma.employee.findFirst({
        where: { userId: req.user!.id },
      });
      if (employee) {
        where.salesmanId = employee.id;
      }
    } else if (salesmanId) {
      where.salesmanId = salesmanId;
    }

    if (search) {
      where.OR = [
        { shopName: { contains: search as string, mode: 'insensitive' } },
        { ownerName: { contains: search as string, mode: 'insensitive' } },
        { phone: { contains: search as string, mode: 'insensitive' } },
        { email: { contains: search as string, mode: 'insensitive' } },
      ];
    }

    if (city) {
      where.city = { contains: city as string, mode: 'insensitive' };
    }

    if (district) {
      where.district = { contains: district as string, mode: 'insensitive' };
    }

    if (status) {
      where.status = status;
    }

    const customers = await prisma.customer.findMany({
      where,
      include: {
        salesman: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        _count: {
          select: {
            sales: true,
            payments: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return res.json({
      success: true,
      data: customers,
    });
  } catch (error) {
    console.error('Get customers error:', error);
    return res.status(500).json({
      success: false,
      error: 'Server error',
    });
  }
});

// @route   GET /api/customers/:id
// @desc    Get customer by ID
// @access  Private
router.get('/:id', authenticate, async (req: AuthRequest, res) => {
  try {
    const customer = await prisma.customer.findUnique({
      where: { id: req.params.id },
      include: {
        salesman: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        sales: {
          select: {
            id: true,
            invoiceNumber: true,
            date: true,
            total: true,
            paymentStatus: true,
            paymentMethod: true,
          },
          orderBy: { date: 'desc' },
          take: 10,
        },
        payments: {
          select: {
            id: true,
            amount: true,
            date: true,
            method: true,
            reference: true,
          },
          orderBy: { date: 'desc' },
          take: 10,
        },
        _count: {
          select: {
            sales: true,
            payments: true,
          },
        },
      },
    });

    if (!customer) {
      return res.status(404).json({
        success: false,
        error: 'Customer not found',
      });
    }

    // Check if salesman can access this customer
    if (req.user!.role === 'salesman') {
      const employee = await prisma.employee.findFirst({
        where: { userId: req.user!.id },
      });
      if (employee && customer.salesmanId !== employee.id) {
        return res.status(403).json({
          success: false,
          error: 'Access denied',
        });
      }
    }

    return res.json({
      success: true,
      data: customer,
    });
  } catch (error) {
    console.error('Get customer error:', error);
    return res.status(500).json({
      success: false,
      error: 'Server error',
    });
  }
});

// @route   POST /api/customers
// @desc    Create new customer
// @access  Private
router.post('/', authenticate, validate(schemas.customer), async (req: AuthRequest, res) => {
  try {
    const { shopName, ownerName, phone, email, address, city, district, creditLimit, outstandingBalance, salesmanId, status } = req.body;

    // Check if salesman exists
    const salesman = await prisma.employee.findUnique({
      where: { id: salesmanId },
    });

    if (!salesman) {
      return res.status(400).json({
        success: false,
        error: 'Salesman not found',
      });
    }

    // Check if salesman is accessible by current user
    if (req.user!.role === 'salesman') {
      const employee = await prisma.employee.findFirst({
        where: { userId: req.user!.id },
      });
      if (employee && salesmanId !== employee.id) {
        return res.status(403).json({
          success: false,
          error: 'Cannot assign customer to another salesman',
        });
      }
    }

    // Create customer
    const customer = await prisma.customer.create({
      data: {
        shopName,
        ownerName,
        phone,
        email: email || '',
        address,
        city,
        district,
        creditLimit,
        outstandingBalance: outstandingBalance || 0,
        salesmanId,
        status: status || 'active',
      },
      include: {
        salesman: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    return res.status(201).json({
      success: true,
      data: customer,
    });
  } catch (error) {
    console.error('Create customer error:', error);
    return res.status(500).json({
      success: false,
      error: 'Server error',
    });
  }
});

// @route   PUT /api/customers/:id
// @desc    Update customer
// @access  Private
router.put('/:id', authenticate, async (req: AuthRequest, res) => {
  try {
    const { shopName, ownerName, phone, email, address, city, district, creditLimit, outstandingBalance, salesmanId, status } = req.body;

    // Check if customer exists
    const existingCustomer = await prisma.customer.findUnique({
      where: { id: req.params.id },
    });

    if (!existingCustomer) {
      return res.status(404).json({
        success: false,
        error: 'Customer not found',
      });
    }

    // Check if salesman can access this customer
    if (req.user!.role === 'salesman') {
      const employee = await prisma.employee.findFirst({
        where: { userId: req.user!.id },
      });
      if (employee && existingCustomer.salesmanId !== employee.id) {
        return res.status(403).json({
          success: false,
          error: 'Access denied',
        });
      }
    }

    // Check if new salesman exists
    if (salesmanId && salesmanId !== existingCustomer.salesmanId) {
      const salesman = await prisma.employee.findUnique({
        where: { id: salesmanId },
      });

      if (!salesman) {
        return res.status(400).json({
          success: false,
          error: 'Salesman not found',
        });
      }

      // Check if salesman is accessible by current user
      if (req.user!.role === 'salesman') {
        const employee = await prisma.employee.findFirst({
          where: { userId: req.user!.id },
        });
        if (employee && salesmanId !== employee.id) {
          return res.status(403).json({
            success: false,
            error: 'Cannot assign customer to another salesman',
          });
        }
      }
    }

    // Update customer
    const customer = await prisma.customer.update({
      where: { id: req.params.id },
      data: {
        ...(shopName && { shopName }),
        ...(ownerName && { ownerName }),
        ...(phone && { phone }),
        ...(email !== undefined && { email }),
        ...(address && { address }),
        ...(city && { city }),
        ...(district && { district }),
        ...(creditLimit !== undefined && { creditLimit }),
        ...(outstandingBalance !== undefined && { outstandingBalance }),
        ...(salesmanId && { salesmanId }),
        ...(status && { status }),
      },
      include: {
        salesman: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    return res.json({
      success: true,
      data: customer,
    });
  } catch (error) {
    console.error('Update customer error:', error);
    return res.status(500).json({
      success: false,
      error: 'Server error',
    });
  }
});

// @route   DELETE /api/customers/:id
// @desc    Delete customer
// @access  Private (Admin, Manager)
router.delete('/:id', authenticate, async (req: AuthRequest, res) => {
  try {
    // Check if customer exists
    const customer = await prisma.customer.findUnique({
      where: { id: req.params.id },
    });

    if (!customer) {
      return res.status(404).json({
        success: false,
        error: 'Customer not found',
      });
    }

    // Check if salesman can access this customer
    if (req.user!.role === 'salesman') {
      const employee = await prisma.employee.findFirst({
        where: { userId: req.user!.id },
      });
      if (employee && customer.salesmanId !== employee.id) {
        return res.status(403).json({
          success: false,
          error: 'Access denied',
        });
      }
    }

    // Check if customer has sales
    const salesCount = await prisma.sale.count({
      where: { customerId: req.params.id },
    });

    if (salesCount > 0) {
      return res.status(400).json({
        success: false,
        error: 'Cannot delete customer with existing sales',
      });
    }

    // Delete customer
    await prisma.customer.delete({
      where: { id: req.params.id },
    });

    return res.json({
      success: true,
      message: 'Customer deleted successfully',
    });
  } catch (error) {
    console.error('Delete customer error:', error);
    return res.status(500).json({
      success: false,
      error: 'Server error',
    });
  }
});

// @route   GET /api/customers/:id/sales
// @desc    Get customer sales
// @access  Private
router.get('/:id/sales', authenticate, async (req: AuthRequest, res) => {
  try {
    const customer = await prisma.customer.findUnique({
      where: { id: req.params.id },
    });

    if (!customer) {
      return res.status(404).json({
        success: false,
        error: 'Customer not found',
      });
    }

    // Check if salesman can access this customer
    if (req.user!.role === 'salesman') {
      const employee = await prisma.employee.findFirst({
        where: { userId: req.user!.id },
      });
      if (employee && customer.salesmanId !== employee.id) {
        return res.status(403).json({
          success: false,
          error: 'Access denied',
        });
      }
    }

    const sales = await prisma.sale.findMany({
      where: { customerId: req.params.id },
      include: {
        items: {
          include: {
            product: {
              select: {
                name: true,
                sku: true,
              },
            },
          },
        },
        salesman: {
          select: {
            name: true,
            email: true,
          },
        },
      },
      orderBy: { date: 'desc' },
    });

    return res.json({
      success: true,
      data: sales,
    });
  } catch (error) {
    console.error('Get customer sales error:', error);
    return res.status(500).json({
      success: false,
      error: 'Server error',
    });
  }
});

// @route   GET /api/customers/statistics
// @desc    Get customer statistics
// @access  Private (Admin, Manager)
router.get('/statistics', authenticate, async (req: AuthRequest, res) => {
  try {
    if (req.user!.role === 'salesman') {
      return res.status(403).json({
        success: false,
        error: 'Access denied',
      });
    }

    const totalCustomers = await prisma.customer.count();
    const activeCustomers = await prisma.customer.count({
      where: { status: 'active' },
    });
    const inactiveCustomers = await prisma.customer.count({
      where: { status: 'inactive' },
    });

    const customersByDistrict = await prisma.customer.groupBy({
      by: ['district'],
      _count: {
        district: true,
      },
      orderBy: {
        _count: {
          district: 'desc',
        },
      },
    });

    const customersByCity = await prisma.customer.groupBy({
      by: ['city'],
      _count: {
        city: true,
      },
      orderBy: {
        _count: {
          city: 'desc',
        },
      },
      take: 10,
    });

    return res.json({
      success: true,
      data: {
        totalCustomers,
        activeCustomers,
        inactiveCustomers,
        customersByDistrict,
        customersByCity,
      },
    });
  } catch (error) {
    console.error('Get customer statistics error:', error);
    return res.status(500).json({
      success: false,
      error: 'Server error',
    });
  }
});

export default router;
