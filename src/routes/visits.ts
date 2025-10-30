import express from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticate, AuthRequest } from '../middleware/auth';
import { validate, schemas } from '../middleware/validation';

const router = express.Router();
const prisma = new PrismaClient();

// @route   GET /api/visits
// @desc    Get all visits
// @access  Private
router.get('/', authenticate, async (req: AuthRequest, res) => {
  try {
    const { customerId, salesmanId, startDate, endDate, page = 1, limit = 10 } = req.query;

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

    const [visits, total] = await Promise.all([
      prisma.visit.findMany({
        where,
        include: {
          customer: {
            select: {
              id: true,
              shopName: true,
              ownerName: true,
              phone: true,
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
        },
        orderBy: { date: 'desc' },
        skip,
        take: Number(limit),
      }),
      prisma.visit.count({ where }),
    ]);

    return res.json({
      success: true,
      data: visits,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit)),
      },
    });
  } catch (error) {
    console.error('Get visits error:', error);
    return res.status(500).json({
      success: false,
      error: 'Server error',
    });
  }
});

// @route   GET /api/visits/:id
// @desc    Get visit by ID
// @access  Private
router.get('/:id', authenticate, async (req: AuthRequest, res) => {
  try {
    const visit = await prisma.visit.findUnique({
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
      },
    });

    if (!visit) {
      return res.status(404).json({
        success: false,
        error: 'Visit not found',
      });
    }

    // Check if salesman can access this visit
    if (req.user!.role === 'salesman' && visit.salesmanId !== req.user!.id) {
      return res.status(403).json({
        success: false,
        error: 'Access denied',
      });
    }

    return res.json({
      success: true,
      data: visit,
    });
  } catch (error) {
    console.error('Get visit error:', error);
    return res.status(500).json({
      success: false,
      error: 'Server error',
    });
  }
});

// @route   POST /api/visits
// @desc    Create new visit
// @access  Private
router.post('/', authenticate, validate(schemas.visit), async (req: AuthRequest, res) => {
  try {
    const { customerId, date, purpose, notes, outcome } = req.body;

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

    // Check if salesman can create visits for this customer
    if (req.user!.role === 'salesman') {
      const employee = await prisma.employee.findFirst({
        where: { userId: req.user!.id },
      });
      if (employee && customer.salesmanId !== employee.id) {
        return res.status(403).json({
          success: false,
          error: 'Cannot create visit for customer assigned to another salesman',
        });
      }
    }

    // Create visit
    const visit = await prisma.visit.create({
      data: {
        customerId,
        salesmanId: req.user!.id,
        date: new Date(date),
        purpose,
        notes: notes || '',
        outcome: outcome || '',
      },
      include: {
        customer: {
          select: {
            id: true,
            shopName: true,
            ownerName: true,
            phone: true,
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
      },
    });

    return res.status(201).json({
      success: true,
      data: visit,
    });
  } catch (error) {
    console.error('Create visit error:', error);
    return res.status(500).json({
      success: false,
      error: 'Server error',
    });
  }
});

// @route   PUT /api/visits/:id
// @desc    Update visit
// @access  Private
router.put('/:id', authenticate, async (req: AuthRequest, res) => {
  try {
    const { date, purpose, notes, outcome } = req.body;

    const existingVisit = await prisma.visit.findUnique({
      where: { id: req.params.id },
    });

    if (!existingVisit) {
      return res.status(404).json({
        success: false,
        error: 'Visit not found',
      });
    }

    // Check if salesman can access this visit
    if (req.user!.role === 'salesman' && existingVisit.salesmanId !== req.user!.id) {
      return res.status(403).json({
        success: false,
        error: 'Access denied',
      });
    }

    // Update visit
    const visit = await prisma.visit.update({
      where: { id: req.params.id },
      data: {
        ...(date && { date: new Date(date) }),
        ...(purpose && { purpose }),
        ...(notes !== undefined && { notes }),
        ...(outcome !== undefined && { outcome }),
      },
      include: {
        customer: {
          select: {
            id: true,
            shopName: true,
            ownerName: true,
            phone: true,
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
      },
    });

    return res.json({
      success: true,
      data: visit,
    });
  } catch (error) {
    console.error('Update visit error:', error);
    return res.status(500).json({
      success: false,
      error: 'Server error',
    });
  }
});

// @route   DELETE /api/visits/:id
// @desc    Delete visit
// @access  Private
router.delete('/:id', authenticate, async (req: AuthRequest, res) => {
  try {
    const visit = await prisma.visit.findUnique({
      where: { id: req.params.id },
    });

    if (!visit) {
      return res.status(404).json({
        success: false,
        error: 'Visit not found',
      });
    }

    // Check if salesman can access this visit
    if (req.user!.role === 'salesman' && visit.salesmanId !== req.user!.id) {
      return res.status(403).json({
        success: false,
        error: 'Access denied',
      });
    }

    // Delete visit
    await prisma.visit.delete({
      where: { id: req.params.id },
    });

    return res.json({
      success: true,
      message: 'Visit deleted successfully',
    });
  } catch (error) {
    console.error('Delete visit error:', error);
    return res.status(500).json({
      success: false,
      error: 'Server error',
    });
  }
});

// @route   GET /api/visits/statistics
// @desc    Get visit statistics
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
      totalVisits,
      visitsByPurpose,
      recentVisits,
    ] = await Promise.all([
      prisma.visit.count({ where }),
      prisma.visit.groupBy({
        by: ['purpose'],
        where,
        _count: { purpose: true },
      }),
      prisma.visit.findMany({
        where,
        include: {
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
        totalVisits,
        visitsByPurpose,
        recentVisits,
      },
    });
  } catch (error) {
    console.error('Get visit statistics error:', error);
    return res.status(500).json({
      success: false,
      error: 'Server error',
    });
  }
});

export default router;
