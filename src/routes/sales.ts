import express from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticate, AuthRequest } from '../middleware/auth';
import { validate, schemas } from '../middleware/validation';

const router = express.Router();
const prisma = new PrismaClient();

// @route   GET /api/sales
// @desc    Get all sales
// @access  Private
router.get('/', authenticate, async (req: AuthRequest, res) => {
  try {
    const { 
      customerId, 
      salesmanId, 
      paymentStatus, 
      paymentMethod, 
      startDate, 
      endDate,
      page = 1,
      limit = 10
    } = req.query;

    const where: any = {};

    // Filter by salesman if user is a salesman
    if (req.user!.role === 'salesman') {
      where.salesmanId = req.user!.id;
    } else if (salesmanId) {
      where.salesmanId = salesmanId;
    }

    if (customerId) {
      where.customerId = customerId;
    }

    if (paymentStatus) {
      where.paymentStatus = paymentStatus;
    }

    if (paymentMethod) {
      where.paymentMethod = paymentMethod;
    }

    if (startDate || endDate) {
      where.date = {};
      if (startDate) {
        where.date.gte = new Date(startDate as string);
      }
      if (endDate) {
        where.date.lte = new Date(endDate as string);
      }
    }

    const skip = (Number(page) - 1) * Number(limit);

    const [sales, total] = await Promise.all([
      prisma.sale.findMany({
        where,
        include: {
          customer: {
            select: {
              id: true,
              shopName: true,
              ownerName: true,
              phone: true,
            },
          },
          salesman: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          items: {
            include: {
              product: {
                select: {
                  name: true,
                  sku: true,
                  unit: true,
                },
              },
            },
          },
        },
        orderBy: { date: 'desc' },
        skip,
        take: Number(limit),
      }),
      prisma.sale.count({ where }),
    ]);

    return res.json({
      success: true,
      data: sales,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit)),
      },
    });
  } catch (error) {
    console.error('Get sales error:', error);
    return res.status(500).json({
      success: false,
      error: 'Server error',
    });
  }
});

// @route   GET /api/sales/:id
// @desc    Get sale by ID
// @access  Private
router.get('/:id', authenticate, async (req: AuthRequest, res) => {
  try {
    const sale = await prisma.sale.findUnique({
      where: { id: req.params.id },
      include: {
        customer: {
          select: {
            id: true,
            shopName: true,
            ownerName: true,
            phone: true,
            email: true,
            address: true,
            city: true,
            district: true,
          },
        },
        salesman: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        items: {
          include: {
            product: {
              select: {
                name: true,
                sku: true,
                unit: true,
                category: true,
              },
            },
          },
        },
        payments: {
          select: {
            id: true,
            amount: true,
            date: true,
            method: true,
            reference: true,
            notes: true,
          },
          orderBy: { date: 'desc' },
        },
      },
    });

    if (!sale) {
      return res.status(404).json({
        success: false,
        error: 'Sale not found',
      });
    }

    // Check if salesman can access this sale
    if (req.user!.role === 'salesman' && sale.salesmanId !== req.user!.id) {
      return res.status(403).json({
        success: false,
        error: 'Access denied',
      });
    }

    return res.json({
      success: true,
      data: sale,
    });
  } catch (error) {
    console.error('Get sale error:', error);
    return res.status(500).json({
      success: false,
      error: 'Server error',
    });
  }
});

// @route   POST /api/sales
// @desc    Create new sale
// @access  Private
router.post('/', authenticate, validate(schemas.sale), async (req: AuthRequest, res) => {
  try {
    const {
      customerId,
      salesmanId,
      date,
      items,
      subtotal,
      tax,
      discount,
      total,
      paymentStatus,
      paymentMethod,
      notes,
      checkNumber,
      checkDate,
      bankName,
      accountHolder,
    } = req.body;

    // Check if customer exists
    const customer = await prisma.customer.findUnique({
      where: { id: customerId },
    });

    if (!customer) {
      return res.status(400).json({
        success: false,
        error: 'Customer not found',
      });
    }

    // Check if salesman exists
    const salesman = await prisma.user.findUnique({
      where: { id: salesmanId },
    });

    if (!salesman) {
      return res.status(400).json({
        success: false,
        error: 'Salesman not found',
      });
    }

    // Check if salesman can create sales for this customer
    if (req.user!.role === 'salesman') {
      const employee = await prisma.employee.findFirst({
        where: { userId: req.user!.id },
      });
      if (employee && customer.salesmanId !== employee.id) {
        return res.status(403).json({
          success: false,
          error: 'Cannot create sale for customer assigned to another salesman',
        });
      }
    }

    // Validate products and check stock
    for (const item of items) {
      const product = await prisma.product.findUnique({
        where: { id: item.productId },
      });

      if (!product) {
        return res.status(400).json({
          success: false,
          error: `Product with ID ${item.productId} not found`,
        });
      }

      if (product.stock < item.quantity) {
        return res.status(400).json({
          success: false,
          error: `Insufficient stock for product ${product.name}. Available: ${product.stock}`,
        });
      }
    }

    // Generate invoice number robustly (yearly, retry on conflicts)
    async function generateNextInvoiceNumber(): Promise<string> {
      const year = new Date().getFullYear();
      const prefix = `INV-${year}-`;
      const latest = await prisma.sale.findFirst({
        where: {
          invoiceNumber: {
            startsWith: prefix,
          },
        },
        orderBy: { invoiceNumber: 'desc' },
        select: { invoiceNumber: true },
      });

      const nextSeq = latest
        ? (parseInt(latest.invoiceNumber.replace(prefix, ''), 10) || 0) + 1
        : 1;
      return `${prefix}${String(nextSeq).padStart(4, '0')}`;
    }

    let sale;
    for (let attempt = 0; attempt < 5; attempt++) {
      const invoiceNumber = await generateNextInvoiceNumber();
      try {
        // Create sale with items
        sale = await prisma.sale.create({
          data: {
            invoiceNumber,
            customerId,
            salesmanId,
            date: new Date(date),
            subtotal,
            tax: tax || 0,
            discount: discount || 0,
            total,
            paymentStatus: paymentStatus || 'unpaid',
            paymentMethod,
            notes: notes || '',
            checkNumber: checkNumber || '',
            checkDate: checkDate ? new Date(checkDate) : null,
            bankName: bankName || '',
            accountHolder: accountHolder || '',
            items: {
              create: items.map((item: any) => ({
                productId: item.productId,
                quantity: item.quantity,
                price: item.price,
                total: item.quantity * item.price,
              })),
            },
          },
          include: {
            customer: {
              select: {
                id: true,
                shopName: true,
                ownerName: true,
                phone: true,
              },
            },
            salesman: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
            items: {
              include: {
                product: {
                  select: {
                    name: true,
                    sku: true,
                    unit: true,
                  },
                },
              },
            },
          },
        });
        break; // success
      } catch (err: any) {
        // Unique constraint conflict on invoice number: retry
        if (err?.code === 'P2002') {
          if (attempt === 4) {
            throw err;
          }
          continue;
        }
        throw err;
      }
    }

    // Create dependent updates after successful sale creation
    // Update product stock
    // 'sale' is defined by the successful creation above
    for (const item of items) {
      await prisma.product.update({
        where: { id: item.productId },
        data: {
          stock: {
            decrement: item.quantity,
          },
        },
      });
    }

    // Update customer outstanding balance
    await prisma.customer.update({
      where: { id: customerId },
      data: {
        outstandingBalance: {
          increment: total,
        },
      },
    });

    return res.status(201).json({
      success: true,
      data: sale,
    });
  } catch (error) {
    console.error('Create sale error:', error);
    return res.status(500).json({
      success: false,
      error: 'Server error',
    });
  }
});

// @route   PUT /api/sales/:id
// @desc    Update sale
// @access  Private
router.put('/:id', authenticate, async (req: AuthRequest, res) => {
  try {
    const sale = await prisma.sale.findUnique({
      where: { id: req.params.id },
    });

    if (!sale) {
      return res.status(404).json({
        success: false,
        error: 'Sale not found',
      });
    }

    // Check if salesman can access this sale
    if (req.user!.role === 'salesman' && sale.salesmanId !== req.user!.id) {
      return res.status(403).json({
        success: false,
        error: 'Access denied',
      });
    }

    // Only allow updating payment status and notes for existing sales
    const { paymentStatus, notes } = req.body;

    const updatedSale = await prisma.sale.update({
      where: { id: req.params.id },
      data: {
        ...(paymentStatus && { paymentStatus }),
        ...(notes !== undefined && { notes }),
      },
      include: {
        customer: {
          select: {
            id: true,
            shopName: true,
            ownerName: true,
            phone: true,
          },
        },
        salesman: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        items: {
          include: {
            product: {
              select: {
                name: true,
                sku: true,
                unit: true,
              },
            },
          },
        },
      },
    });

    return res.json({
      success: true,
      data: updatedSale,
    });
  } catch (error) {
    console.error('Update sale error:', error);
    return res.status(500).json({
      success: false,
      error: 'Server error',
    });
  }
});

// @route   DELETE /api/sales/:id
// @desc    Delete sale
// @access  Private (Admin, Manager)
router.delete('/:id', authenticate, async (req: AuthRequest, res) => {
  try {
    if (req.user!.role === 'salesman') {
      return res.status(403).json({
        success: false,
        error: 'Access denied',
      });
    }

    const sale = await prisma.sale.findUnique({
      where: { id: req.params.id },
      include: {
        items: true,
      },
    });

    if (!sale) {
      return res.status(404).json({
        success: false,
        error: 'Sale not found',
      });
    }

    // Restore product stock
    for (const item of sale.items) {
      await prisma.product.update({
        where: { id: item.productId },
        data: {
          stock: {
            increment: item.quantity,
          },
        },
      });
    }

    // Update customer outstanding balance
    await prisma.customer.update({
      where: { id: sale.customerId },
      data: {
        outstandingBalance: {
          decrement: sale.total,
        },
      },
    });

    // Delete sale (cascade will delete items and payments)
    await prisma.sale.delete({
      where: { id: req.params.id },
    });

    return res.json({
      success: true,
      message: 'Sale deleted successfully',
    });
  } catch (error) {
    console.error('Delete sale error:', error);
    return res.status(500).json({
      success: false,
      error: 'Server error',
    });
  }
});

// @route   GET /api/sales/statistics
// @desc    Get sales statistics
// @access  Private
router.get('/statistics', authenticate, async (req: AuthRequest, res) => {
  try {
    const { startDate, endDate } = req.query;

    const where: any = {};

    // Filter by salesman if user is a salesman
    if (req.user!.role === 'salesman') {
      where.salesmanId = req.user!.id;
    }

    if (startDate || endDate) {
      where.date = {};
      if (startDate) {
        where.date.gte = new Date(startDate as string);
      }
      if (endDate) {
        where.date.lte = new Date(endDate as string);
      }
    }

    const [
      totalSales,
      totalRevenue,
      salesByStatus,
      salesByMethod,
      recentSales,
    ] = await Promise.all([
      prisma.sale.count({ where }),
      prisma.sale.aggregate({
        where,
        _sum: { total: true },
      }),
      prisma.sale.groupBy({
        by: ['paymentStatus'],
        where,
        _count: { paymentStatus: true },
        _sum: { total: true },
      }),
      prisma.sale.groupBy({
        by: ['paymentMethod'],
        where,
        _count: { paymentMethod: true },
        _sum: { total: true },
      }),
      prisma.sale.findMany({
        where,
        include: {
          customer: {
            select: {
              shopName: true,
            },
          },
        },
        orderBy: { date: 'desc' },
        take: 5,
      }),
    ]);

    return res.json({
      success: true,
      data: {
        totalSales,
        totalRevenue: totalRevenue._sum.total || 0,
        salesByStatus,
        salesByMethod,
        recentSales,
      },
    });
  } catch (error) {
    console.error('Get sales statistics error:', error);
    return res.status(500).json({
      success: false,
      error: 'Server error',
    });
  }
});

export default router;
