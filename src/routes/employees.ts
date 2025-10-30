import express from 'express';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import { authenticate, authorize, AuthRequest } from '../middleware/auth';
import { validate, schemas } from '../middleware/validation';

const router = express.Router();
const prisma = new PrismaClient();

// @route   GET /api/employees
// @desc    Get all employees
// @access  Private (Admin, Manager)
router.get('/', authenticate, authorize('admin', 'manager'), async (req, res) => {
  try {
    const employees = await prisma.employee.findMany({
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true,
            role: true,
          },
        },
        _count: {
          select: {
            customers: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return res.json({
      success: true,
      data: employees,
    });
  } catch (error) {
    console.error('Get employees error:', error);
    return res.status(500).json({
      success: false,
      error: 'Server error',
    });
  }
});

// @route   GET /api/employees/:id
// @desc    Get employee by ID
// @access  Private (Admin, Manager)
router.get('/:id', authenticate, authorize('admin', 'manager'), async (req, res) => {
  try {
    const employee = await prisma.employee.findUnique({
      where: { id: req.params.id },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true,
            role: true,
          },
        },
        customers: {
          select: {
            id: true,
            shopName: true,
            ownerName: true,
            phone: true,
            city: true,
            district: true,
            status: true,
          },
        },
        _count: {
          select: {
            customers: true,
          },
        },
      },
    });

    if (!employee) {
      return res.status(404).json({
        success: false,
        error: 'Employee not found',
      });
    }

    return res.json({
      success: true,
      data: employee,
    });
  } catch (error) {
    console.error('Get employee error:', error);
    return res.status(500).json({
      success: false,
      error: 'Server error',
    });
  }
});

// @route   POST /api/employees
// @desc    Create new employee
// @access  Private (Admin, Manager)
router.post('/', authenticate, authorize('admin', 'manager'), validate(schemas.employee), async (req, res) => {
  try {
    const { name, email, phone, role, address, joinDate, salary, commission, target, status } = req.body;

    // Check if employee with email already exists
    const existingEmployee = await prisma.employee.findUnique({
      where: { email },
    });

    if (existingEmployee) {
      return res.status(400).json({
        success: false,
        error: 'Employee with this email already exists',
      });
    }

    // Check if user with email already exists
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      return res.status(400).json({
        success: false,
        error: 'User with this email already exists',
      });
    }

    // Create user first
    const hashedPassword = await bcrypt.hash('password123', 10); // Default password
    const user = await prisma.user.create({
      data: {
        email,
        name,
        role,
        password: hashedPassword,
      },
    });

    // Create employee
    const employee = await prisma.employee.create({
      data: {
        name,
        email,
        phone,
        role,
        address,
        joinDate: new Date(joinDate),
        salary,
        commission,
        target,
        status: status || 'active',
        userId: user.id,
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true,
            role: true,
          },
        },
      },
    });

    return res.status(201).json({
      success: true,
      data: employee,
    });
  } catch (error) {
    console.error('Create employee error:', error);
    return res.status(500).json({
      success: false,
      error: 'Server error',
    });
  }
});

// @route   PUT /api/employees/:id
// @desc    Update employee
// @access  Private (Admin, Manager)
router.put('/:id', authenticate, authorize('admin', 'manager'), async (req, res) => {
  try {
    const { name, email, phone, role, address, joinDate, salary, commission, target, status } = req.body;

    // Check if employee exists
    const existingEmployee = await prisma.employee.findUnique({
      where: { id: req.params.id },
    });

    if (!existingEmployee) {
      return res.status(404).json({
        success: false,
        error: 'Employee not found',
      });
    }

    // Check if email is already taken by another employee
    if (email && email !== existingEmployee.email) {
      const emailExists = await prisma.employee.findUnique({
        where: { email },
      });

      if (emailExists) {
        return res.status(400).json({
          success: false,
          error: 'Email already taken by another employee',
        });
      }
    }

    // Update employee
    const employee = await prisma.employee.update({
      where: { id: req.params.id },
      data: {
        ...(name && { name }),
        ...(email && { email }),
        ...(phone && { phone }),
        ...(role && { role }),
        ...(address && { address }),
        ...(joinDate && { joinDate: new Date(joinDate) }),
        ...(salary !== undefined && { salary }),
        ...(commission !== undefined && { commission }),
        ...(target !== undefined && { target }),
        ...(status && { status }),
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true,
            role: true,
          },
        },
      },
    });

    // Update corresponding user if email or role changed
    if (email || role) {
      await prisma.user.update({
        where: { id: employee.userId },
        data: {
          ...(email && { email }),
          ...(role && { role }),
        },
      });
    }

    return res.json({
      success: true,
      data: employee,
    });
  } catch (error) {
    console.error('Update employee error:', error);
    return res.status(500).json({
      success: false,
      error: 'Server error',
    });
  }
});

// @route   DELETE /api/employees/:id
// @desc    Delete employee
// @access  Private (Admin, Manager)
router.delete('/:id', authenticate, authorize('admin', 'manager'), async (req, res) => {
  try {
    // Check if employee exists
    const employee = await prisma.employee.findUnique({
      where: { id: req.params.id },
    });

    if (!employee) {
      return res.status(404).json({
        success: false,
        error: 'Employee not found',
      });
    }

    // Check if employee has customers or sales
    const customerCount = await prisma.customer.count({
      where: { salesmanId: req.params.id },
    });

    const salesCount = await prisma.sale.count({
      where: { salesmanId: employee.userId },
    });

    if (customerCount > 0 || salesCount > 0) {
      return res.status(400).json({
        success: false,
        error: 'Cannot delete employee with existing customers or sales',
      });
    }

    // Delete employee and associated user
    await prisma.employee.delete({
      where: { id: req.params.id },
    });

    await prisma.user.delete({
      where: { id: employee.userId },
    });

    return res.json({
      success: true,
      message: 'Employee deleted successfully',
    });
  } catch (error) {
    console.error('Delete employee error:', error);
    return res.status(500).json({
      success: false,
      error: 'Server error',
    });
  }
});

// @route   GET /api/employees/:id/performance
// @desc    Get employee performance metrics
// @access  Private (Admin, Manager)
router.get('/:id/performance', authenticate, authorize('admin', 'manager'), async (req, res) => {
  try {
    const employee = await prisma.employee.findUnique({
      where: { id: req.params.id },
    });

    if (!employee) {
      return res.status(404).json({
        success: false,
        error: 'Employee not found',
      });
    }

    // Get sales data for the employee
    const sales = await prisma.sale.findMany({
      where: { salesmanId: employee.userId },
      include: {
        items: true,
      },
    });

    // Calculate metrics
    const totalSales = sales.reduce((sum, sale) => sum + sale.total, 0);
    const totalItems = sales.reduce((sum, sale) => sum + sale.items.length, 0);
    const averageSaleValue = sales.length > 0 ? totalSales / sales.length : 0;
    const targetAchievement = employee.target > 0 ? (totalSales / employee.target) * 100 : 0;

    // Get recent sales (last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const recentSales = sales.filter(sale => new Date(sale.date) >= thirtyDaysAgo);
    const recentSalesValue = recentSales.reduce((sum, sale) => sum + sale.total, 0);

    return res.json({
      success: true,
      data: {
        employee: {
          id: employee.id,
          name: employee.name,
          target: employee.target,
          commission: employee.commission,
        },
        metrics: {
          totalSales,
          totalItems,
          averageSaleValue,
          targetAchievement,
          recentSalesValue,
          totalSalesCount: sales.length,
          recentSalesCount: recentSales.length,
        },
      },
    });
  } catch (error) {
    console.error('Get employee performance error:', error);
    return res.status(500).json({
      success: false,
      error: 'Server error',
    });
  }
});

export default router;
