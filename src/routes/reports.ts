import express from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticate, authorize, AuthRequest } from '../middleware/auth';

const router = express.Router();
const prisma = new PrismaClient();

// @route   GET /api/reports/dashboard
// @desc    Get dashboard statistics
// @access  Private
router.get('/dashboard', authenticate, async (req: AuthRequest, res) => {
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
      totalCustomers,
      totalProducts,
      lowStockProducts,
      salesByCategory,
      recentSales,
    ] = await Promise.all([
      prisma.sale.count({ where }),
      prisma.sale.aggregate({
        where,
        _sum: { total: true },
      }),
      prisma.customer.count({
        where: req.user!.role === 'salesman' ? {
          salesman: {
            userId: req.user!.id,
          },
        } : {},
      }),
      prisma.product.count(),
      prisma.product.findMany({
        where: {
          stock: {
            lte: prisma.product.fields.reorderLevel,
          },
        },
        select: {
          id: true,
          name: true,
          stock: true,
          reorderLevel: true,
          unit: true,
        },
      }),
      prisma.sale.groupBy({
        by: ['paymentMethod'],
        where,
        _sum: { total: true },
        _count: { paymentMethod: true },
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

    res.json({
      success: true,
      data: {
        totalSales,
        totalRevenue: totalRevenue._sum.total || 0,
        totalCustomers,
        totalProducts,
        lowStockProducts,
        salesByCategory,
        recentSales,
      },
    });
  } catch (error) {
    console.error('Get dashboard statistics error:', error);
    res.status(500).json({
      success: false,
      error: 'Server error',
    });
  }
});

// @route   GET /api/reports/sales
// @desc    Get sales report
// @access  Private (Admin, Manager)
router.get('/sales', authenticate, authorize('admin', 'manager'), async (req: AuthRequest, res) => {
  try {
    const { startDate, endDate, groupBy = 'day' } = req.query;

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

    let groupByField: any = {};
    if (groupBy === 'day') {
      groupByField = { date: true };
    } else if (groupBy === 'month') {
      groupByField = {
        year: prisma.sale.fields.date,
        month: prisma.sale.fields.date,
      };
    }

    const [
      salesData,
      salesByStatus,
      salesByMethod,
      topCustomers,
      topProducts,
    ] = await Promise.all([
      prisma.sale.groupBy({
        by: groupByField,
        where,
        _sum: { total: true },
        _count: { total: true },
        orderBy: groupByField,
      }),
      prisma.sale.groupBy({
        by: ['paymentStatus'],
        where,
        _sum: { total: true },
        _count: { paymentStatus: true },
      }),
      prisma.sale.groupBy({
        by: ['paymentMethod'],
        where,
        _sum: { total: true },
        _count: { paymentMethod: true },
      }),
      prisma.sale.groupBy({
        by: ['customerId'],
        where,
        _sum: { total: true },
        _count: { customerId: true },
        orderBy: {
          _sum: {
            total: 'desc',
          },
        },
        take: 10,
      }),
      prisma.saleItem.groupBy({
        by: ['productId'],
        where: {
          sale: where,
        },
        _sum: { total: true, quantity: true },
        _count: { productId: true },
        orderBy: {
          _sum: {
            total: 'desc',
          },
        },
        take: 10,
      }),
    ]);

    // Get customer and product details for top lists
    const topCustomersWithDetails = await Promise.all(
      topCustomers.map(async (item) => {
        const customer = await prisma.customer.findUnique({
          where: { id: item.customerId },
          select: {
            shopName: true,
            ownerName: true,
            city: true,
            district: true,
          },
        });
        return {
          ...item,
          customer,
        };
      })
    );

    const topProductsWithDetails = await Promise.all(
      topProducts.map(async (item) => {
        const product = await prisma.product.findUnique({
          where: { id: item.productId },
          select: {
            name: true,
            sku: true,
            category: true,
            unit: true,
          },
        });
        return {
          ...item,
          product,
        };
      })
    );

    res.json({
      success: true,
      data: {
        salesData,
        salesByStatus,
        salesByMethod,
        topCustomers: topCustomersWithDetails,
        topProducts: topProductsWithDetails,
      },
    });
  } catch (error) {
    console.error('Get sales report error:', error);
    res.status(500).json({
      success: false,
      error: 'Server error',
    });
  }
});

// @route   GET /api/reports/employees
// @desc    Get employee performance report
// @access  Private (Admin, Manager)
router.get('/employees', authenticate, authorize('admin', 'manager'), async (req: AuthRequest, res) => {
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

    const employees = await prisma.employee.findMany({
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        _count: {
          select: {
            customers: true,
          },
        },
      },
    });

    const employeePerformance = await Promise.all(
      employees.map(async (employee) => {
        const sales = await prisma.sale.findMany({
          where: {
            salesmanId: employee.userId,
            ...where,
          },
          include: {
            items: true,
          },
        });

        const totalSales = sales.reduce((sum, sale) => sum + sale.total, 0);
        const totalItems = sales.reduce((sum, sale) => sum + sale.items.length, 0);
        const averageSaleValue = sales.length > 0 ? totalSales / sales.length : 0;
        const targetAchievement = employee.target > 0 ? (totalSales / employee.target) * 100 : 0;

        return {
          employee: {
            id: employee.id,
            name: employee.name,
            email: employee.email,
            target: employee.target,
            commission: employee.commission,
            status: employee.status,
          },
          metrics: {
            totalSales,
            totalItems,
            averageSaleValue,
            targetAchievement,
            salesCount: sales.length,
            customerCount: 0, // Will be calculated separately
          },
        };
      })
    );

    res.json({
      success: true,
      data: employeePerformance,
    });
  } catch (error) {
    console.error('Get employee performance report error:', error);
    res.status(500).json({
      success: false,
      error: 'Server error',
    });
  }
});

// @route   GET /api/reports/employees/timeseries
// @desc    Get per-salesman sales metrics with daily/monthly aggregations
// @access  Private (Admin, Manager)
router.get('/employees/timeseries', authenticate, authorize('admin', 'manager'), async (req: AuthRequest, res) => {
  try {
    const { startDate, endDate } = req.query as { startDate?: string; endDate?: string };

    let start = startDate ? new Date(startDate) : undefined;
    let end = endDate ? new Date(endDate) : undefined;

    const where: any = {};
    if (start || end) {
      where.date = {};
      if (start) where.date.gte = start;
      if (end) where.date.lte = end;
    }

    // Pull sales within window and aggregate in code for flexible grouping
    const [employees, sales] = await Promise.all([
      prisma.employee.findMany({
        include: {
          user: { select: { id: true, name: true, email: true } },
        },
      }),
      prisma.sale.findMany({
        where,
        select: {
          id: true,
          salesmanId: true,
          total: true,
          date: true,
        },
        orderBy: { date: 'asc' },
      }),
    ]);

    const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const startOfMonth = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1);

    const today = startOfDay(new Date());
    const firstOfThisMonth = startOfMonth(new Date());

    // Helper maps
    const perSalesmanToday: Record<string, number> = {};
    const perSalesmanThisMonth: Record<string, number> = {};

    // Time series maps: day and month keys per salesman
    const dailySeries: Record<string, Record<string, number>> = {};
    const monthlySeries: Record<string, Record<string, number>> = {};

    for (const s of sales) {
      const sid = s.salesmanId;
      const dt = new Date(s.date);
      const dayKey = startOfDay(dt).toISOString().slice(0, 10); // YYYY-MM-DD
      const monthKey = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`; // YYYY-MM

      // today and this month aggregates
      if (dt >= today) {
        perSalesmanToday[sid] = (perSalesmanToday[sid] || 0) + s.total;
      }
      if (dt >= firstOfThisMonth) {
        perSalesmanThisMonth[sid] = (perSalesmanThisMonth[sid] || 0) + s.total;
      }

      // daily
      if (!dailySeries[sid]) dailySeries[sid] = {};
      dailySeries[sid][dayKey] = (dailySeries[sid][dayKey] || 0) + s.total;

      // monthly
      if (!monthlySeries[sid]) monthlySeries[sid] = {};
      monthlySeries[sid][monthKey] = (monthlySeries[sid][monthKey] || 0) + s.total;
    }

    // Normalize employees output
    const items = employees.map((e) => {
      const sid = e.userId; // salesmanId in Sale references User.id
      return {
        employee: {
          id: e.id,
          name: e.name,
          email: e.email,
          userId: e.userId,
          target: e.target,
          commission: e.commission,
          status: e.status,
        },
        metrics: {
          todayTotal: perSalesmanToday[sid] || 0,
          monthTotal: perSalesmanThisMonth[sid] || 0,
          targetAchievement: e.target > 0 ? (((perSalesmanThisMonth[sid] || 0) / e.target) * 100) : 0,
        },
        series: {
          daily: dailySeries[sid] || {},
          monthly: monthlySeries[sid] || {},
        },
      };
    });

    res.json({ success: true, data: items });
  } catch (error) {
    console.error('Get employees timeseries report error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// @route   GET /api/reports/products
// @desc    Get product performance report
// @access  Private (Admin, Manager)
router.get('/products', authenticate, authorize('admin', 'manager'), async (req: AuthRequest, res) => {
  try {
    const { startDate, endDate, category } = req.query;

    const where: any = {};

    if (startDate || endDate) {
      where.sale = {
        date: {},
      };
      if (startDate) {
        where.sale.date.gte = new Date(startDate as string);
      }
      if (endDate) {
        where.sale.date.lte = new Date(endDate as string);
      }
    }

    if (category) {
      where.product = {
        category: category,
      };
    }

    const productPerformance = await prisma.saleItem.groupBy({
      by: ['productId'],
      where,
      _sum: { total: true, quantity: true },
      _count: { productId: true },
      orderBy: {
        _sum: {
          total: 'desc',
        },
      },
    });

    const productsWithDetails = await Promise.all(
      productPerformance.map(async (item) => {
        const product = await prisma.product.findUnique({
          where: { id: item.productId },
          select: {
            name: true,
            sku: true,
            category: true,
            unit: true,
            price: true,
            stock: true,
            reorderLevel: true,
          },
        });

        return {
          ...item,
          product,
        };
      })
    );

    res.json({
      success: true,
      data: productsWithDetails,
    });
  } catch (error) {
    console.error('Get product performance report error:', error);
    res.status(500).json({
      success: false,
      error: 'Server error',
    });
  }
});

// @route   GET /api/reports/customers
// @desc    Get customer analysis report
// @access  Private (Admin, Manager)
router.get('/customers', authenticate, authorize('admin', 'manager'), async (req: AuthRequest, res) => {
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
      customerStats,
      customersByDistrict,
      customersByCity,
      topCustomers,
    ] = await Promise.all([
      prisma.customer.groupBy({
        by: ['status'],
        _count: { status: true },
      }),
      prisma.customer.groupBy({
        by: ['district'],
        _count: { district: true },
        orderBy: {
          _count: {
            district: 'desc',
          },
        },
      }),
      prisma.customer.groupBy({
        by: ['city'],
        _count: { city: true },
        orderBy: {
          _count: {
            city: 'desc',
          },
        },
        take: 10,
      }),
      prisma.sale.groupBy({
        by: ['customerId'],
        where,
        _sum: { total: true },
        _count: { customerId: true },
        orderBy: {
          _sum: {
            total: 'desc',
          },
        },
        take: 10,
      }),
    ]);

    const topCustomersWithDetails = await Promise.all(
      topCustomers.map(async (item) => {
        const customer = await prisma.customer.findUnique({
          where: { id: item.customerId },
          select: {
            shopName: true,
            ownerName: true,
            city: true,
            district: true,
            outstandingBalance: true,
          },
        });
        return {
          ...item,
          customer,
        };
      })
    );

    res.json({
      success: true,
      data: {
        customerStats,
        customersByDistrict,
        customersByCity,
        topCustomers: topCustomersWithDetails,
      },
    });
  } catch (error) {
    console.error('Get customer analysis report error:', error);
    res.status(500).json({
      success: false,
      error: 'Server error',
    });
  }
});

export default router;
