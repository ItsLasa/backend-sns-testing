import express from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticate, AuthRequest } from '../middleware/auth';
import { validate, schemas } from '../middleware/validation';

const router = express.Router();
const prisma = new PrismaClient();

// @route   GET /api/payments
// @desc    Get all payments
// @access  Private
router.get('/', authenticate, async (req: AuthRequest, res) => {
  try {
    const { saleId, customerId, method, startDate, endDate, page = 1, limit = 10 } = req.query;

    const where: any = {};

    if (saleId) {
      where.saleId = saleId;
    }

    if (customerId) {
      where.customerId = customerId;
    }

    if (method) {
      where.method = method;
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

    const [payments, total] = await Promise.all([
      prisma.payment.findMany({
        where,
        include: {
          sale: {
            select: {
              id: true,
              invoiceNumber: true,
              total: true,
            },
          },
          customer: {
            select: {
              id: true,
              shopName: true,
              ownerName: true,
            },
          },
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
        orderBy: { date: 'desc' },
        skip,
        take: Number(limit),
      }),
      prisma.payment.count({ where }),
    ]);

    return res.json({
      success: true,
      data: payments,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit)),
      },
    });
  } catch (error) {
    console.error('Get payments error:', error);
    return res.status(500).json({
      success: false,
      error: 'Server error',
    });
  }
});

// @route   GET /api/payments/:id
// @desc    Get payment by ID
// @access  Private
router.get('/:id', authenticate, async (req: AuthRequest, res) => {
  try {
    const payment = await prisma.payment.findUnique({
      where: { id: req.params.id },
      include: {
        sale: {
          select: {
            id: true,
            invoiceNumber: true,
            total: true,
            paymentStatus: true,
          },
        },
        customer: {
          select: {
            id: true,
            shopName: true,
            ownerName: true,
            phone: true,
            email: true,
          },
        },
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    if (!payment) {
      return res.status(404).json({
        success: false,
        error: 'Payment not found',
      });
    }

    return res.json({
      success: true,
      data: payment,
    });
  } catch (error) {
    console.error('Get payment error:', error);
    return res.status(500).json({
      success: false,
      error: 'Server error',
    });
  }
});

// @route   POST /api/payments
// @desc    Create new payment
// @access  Private
router.post('/', authenticate, validate(schemas.payment), async (req: AuthRequest, res) => {
  try {
    const { saleId, customerId, amount, method, reference, notes } = req.body;

    // Check if sale exists
    const sale = await prisma.sale.findUnique({
      where: { id: saleId },
    });

    if (!sale) {
      return res.status(400).json({
        success: false,
        error: 'Sale not found',
      });
    }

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

    // Check if customer belongs to the sale
    if (sale.customerId !== customerId) {
      return res.status(400).json({
        success: false,
        error: 'Customer does not match the sale',
      });
    }

    // Check if payment amount exceeds remaining balance
    const totalPaid = await prisma.payment.aggregate({
      where: { saleId },
      _sum: { amount: true },
    });

    const remainingBalance = sale.total - (totalPaid._sum.amount || 0);
    if (amount > remainingBalance) {
      return res.status(400).json({
        success: false,
        error: `Payment amount exceeds remaining balance. Remaining: Rs. ${remainingBalance}`,
      });
    }

    // Create payment
    const payment = await prisma.payment.create({
      data: {
        saleId,
        customerId,
        amount,
        method,
        reference: reference || '',
        notes: notes || '',
        userId: req.user!.id,
      },
      include: {
        sale: {
          select: {
            id: true,
            invoiceNumber: true,
            total: true,
          },
        },
        customer: {
          select: {
            id: true,
            shopName: true,
            ownerName: true,
          },
        },
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    // Update sale payment status
    const newTotalPaid = (totalPaid._sum.amount || 0) + amount;
    let paymentStatus = 'unpaid';
    if (newTotalPaid >= sale.total) {
      paymentStatus = 'paid';
    } else if (newTotalPaid > 0) {
      paymentStatus = 'partial';
    }

    await prisma.sale.update({
      where: { id: saleId },
      data: { paymentStatus: paymentStatus as any },
    });

    // Update customer outstanding balance
    await prisma.customer.update({
      where: { id: customerId },
      data: {
        outstandingBalance: {
          decrement: amount,
        },
      },
    });

    return res.status(201).json({
      success: true,
      data: payment,
    });
  } catch (error) {
    console.error('Create payment error:', error);
    return res.status(500).json({
      success: false,
      error: 'Server error',
    });
  }
});

// @route   PUT /api/payments/:id
// @desc    Update payment
// @access  Private
router.put('/:id', authenticate, async (req: AuthRequest, res) => {
  try {
    const { amount, method, reference, notes } = req.body;

    const existingPayment = await prisma.payment.findUnique({
      where: { id: req.params.id },
    });

    if (!existingPayment) {
      return res.status(404).json({
        success: false,
        error: 'Payment not found',
      });
    }

    // Update payment
    const payment = await prisma.payment.update({
      where: { id: req.params.id },
      data: {
        ...(amount !== undefined && { amount }),
        ...(method && { method }),
        ...(reference !== undefined && { reference }),
        ...(notes !== undefined && { notes }),
      },
      include: {
        sale: {
          select: {
            id: true,
            invoiceNumber: true,
            total: true,
          },
        },
        customer: {
          select: {
            id: true,
            shopName: true,
            ownerName: true,
          },
        },
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    // Recalculate sale payment status
    const totalPaid = await prisma.payment.aggregate({
      where: { saleId: payment.saleId },
      _sum: { amount: true },
    });

    const sale = await prisma.sale.findUnique({
      where: { id: payment.saleId },
    });

    if (sale) {
      let paymentStatus = 'unpaid';
      if (totalPaid._sum.amount! >= sale.total) {
        paymentStatus = 'paid';
      } else if (totalPaid._sum.amount! > 0) {
        paymentStatus = 'partial';
      }

      await prisma.sale.update({
        where: { id: payment.saleId },
        data: { paymentStatus: paymentStatus as any },
      });
    }

    return res.json({
      success: true,
      data: payment,
    });
  } catch (error) {
    console.error('Update payment error:', error);
    return res.status(500).json({
      success: false,
      error: 'Server error',
    });
  }
});

// @route   DELETE /api/payments/:id
// @desc    Delete payment
// @access  Private (Admin, Manager)
router.delete('/:id', authenticate, async (req: AuthRequest, res) => {
  try {
    if (req.user!.role === 'salesman') {
      return res.status(403).json({
        success: false,
        error: 'Access denied',
      });
    }

    const payment = await prisma.payment.findUnique({
      where: { id: req.params.id },
    });

    if (!payment) {
      return res.status(404).json({
        success: false,
        error: 'Payment not found',
      });
    }

    // Delete payment
    await prisma.payment.delete({
      where: { id: req.params.id },
    });

    // Recalculate sale payment status
    const totalPaid = await prisma.payment.aggregate({
      where: { saleId: payment.saleId },
      _sum: { amount: true },
    });

    const sale = await prisma.sale.findUnique({
      where: { id: payment.saleId },
    });

    if (sale) {
      let paymentStatus = 'unpaid';
      if (totalPaid._sum.amount! >= sale.total) {
        paymentStatus = 'paid';
      } else if (totalPaid._sum.amount! > 0) {
        paymentStatus = 'partial';
      }

      await prisma.sale.update({
        where: { id: payment.saleId },
        data: { paymentStatus: paymentStatus as any },
      });
    }

    // Update customer outstanding balance
    await prisma.customer.update({
      where: { id: payment.customerId },
      data: {
        outstandingBalance: {
          increment: payment.amount,
        },
      },
    });

    return res.json({
      success: true,
      message: 'Payment deleted successfully',
    });
  } catch (error) {
    console.error('Delete payment error:', error);
    return res.status(500).json({
      success: false,
      error: 'Server error',
    });
  }
});

// @route   GET /api/payments/statistics
// @desc    Get payment statistics
// @access  Private
router.get('/statistics', authenticate, async (req: AuthRequest, res) => {
  try {
    const { startDate, endDate } = req.query;

    const where: any = {};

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
      totalPayments,
      totalAmount,
      paymentsByMethod,
      recentPayments,
    ] = await Promise.all([
      prisma.payment.count({ where }),
      prisma.payment.aggregate({
        where,
        _sum: { amount: true },
      }),
      prisma.payment.groupBy({
        by: ['method'],
        where,
        _count: { method: true },
        _sum: { amount: true },
      }),
      prisma.payment.findMany({
        where,
        include: {
          sale: {
            select: {
              invoiceNumber: true,
            },
          },
          customer: {
            select: {
              shopName: true,
            },
          },
        },
        orderBy: { date: 'desc' },
        take: 10,
      }),
    ]);

    return res.json({
      success: true,
      data: {
        totalPayments,
        totalAmount: totalAmount._sum.amount || 0,
        paymentsByMethod,
        recentPayments,
      },
    });
  } catch (error) {
    console.error('Get payment statistics error:', error);
    return res.status(500).json({
      success: false,
      error: 'Server error',
    });
  }
});

export default router;
