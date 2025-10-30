import express from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticate, AuthRequest } from '../middleware/auth';
import { validate, schemas } from '../middleware/validation';

const router = express.Router();
const prisma = new PrismaClient();

// @route   GET /api/products
// @desc    Get all products
// @access  Private
router.get('/', authenticate, async (req, res) => {
  try {
    const { category, search, lowStock } = req.query;

    const where: any = {};

    if (category) {
      where.category = category;
    }

    if (search) {
      where.OR = [
        { name: { contains: search as string, mode: 'insensitive' } },
        { sku: { contains: search as string, mode: 'insensitive' } },
        { description: { contains: search as string, mode: 'insensitive' } },
      ];
    }

    if (lowStock === 'true') {
      where.stock = {
        lte: prisma.product.fields.reorderLevel,
      };
    }

    const products = await prisma.product.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });

    return res.json({
      success: true,
      data: products,
    });
  } catch (error) {
    console.error('Get products error:', error);
    return res.status(500).json({
      success: false,
      error: 'Server error',
    });
  }
});

// @route   GET /api/products/:id
// @desc    Get product by ID
// @access  Private
router.get('/:id', authenticate, async (req, res) => {
  try {
    const product = await prisma.product.findUnique({
      where: { id: req.params.id },
    });

    if (!product) {
      return res.status(404).json({
        success: false,
        error: 'Product not found',
      });
    }

    return res.json({
      success: true,
      data: product,
    });
  } catch (error) {
    console.error('Get product error:', error);
    return res.status(500).json({
      success: false,
      error: 'Server error',
    });
  }
});

// @route   POST /api/products
// @desc    Create new product
// @access  Private (Admin, Manager)
router.post('/', authenticate, validate(schemas.product), async (req: AuthRequest, res) => {
  try {
    const { name, category, sku, unit, price, stock, reorderLevel, description } = req.body;

    // Check if SKU already exists
    const existingProduct = await prisma.product.findUnique({
      where: { sku },
    });

    if (existingProduct) {
      return res.status(400).json({
        success: false,
        error: 'Product with this SKU already exists',
      });
    }

    // Create product
    const product = await prisma.product.create({
      data: {
        name,
        category,
        sku,
        unit,
        price,
        stock,
        reorderLevel,
        description: description || '',
      },
    });

    return res.status(201).json({
      success: true,
      data: product,
    });
  } catch (error) {
    console.error('Create product error:', error);
    return res.status(500).json({
      success: false,
      error: 'Server error',
    });
  }
});

// @route   PUT /api/products/:id
// @desc    Update product
// @access  Private (Admin, Manager)
router.put('/:id', authenticate, async (req: AuthRequest, res) => {
  try {
    const { name, category, sku, unit, price, stock, reorderLevel, description } = req.body;

    // Check if product exists
    const existingProduct = await prisma.product.findUnique({
      where: { id: req.params.id },
    });

    if (!existingProduct) {
      return res.status(404).json({
        success: false,
        error: 'Product not found',
      });
    }

    // Check if SKU is already taken by another product
    if (sku && sku !== existingProduct.sku) {
      const skuExists = await prisma.product.findUnique({
        where: { sku },
      });

      if (skuExists) {
        return res.status(400).json({
          success: false,
          error: 'SKU already taken by another product',
        });
      }
    }

    // Update product
    const product = await prisma.product.update({
      where: { id: req.params.id },
      data: {
        ...(name && { name }),
        ...(category && { category }),
        ...(sku && { sku }),
        ...(unit && { unit }),
        ...(price !== undefined && { price }),
        ...(stock !== undefined && { stock }),
        ...(reorderLevel !== undefined && { reorderLevel }),
        ...(description !== undefined && { description }),
      },
    });

    return res.json({
      success: true,
      data: product,
    });
  } catch (error) {
    console.error('Update product error:', error);
    return res.status(500).json({
      success: false,
      error: 'Server error',
    });
  }
});

// @route   DELETE /api/products/:id
// @desc    Delete product
// @access  Private (Admin, Manager)
router.delete('/:id', authenticate, async (req: AuthRequest, res) => {
  try {
    // Check if product exists
    const product = await prisma.product.findUnique({
      where: { id: req.params.id },
    });

    if (!product) {
      return res.status(404).json({
        success: false,
        error: 'Product not found',
      });
    }

    // Check if product has been used in sales
    const saleItemsCount = await prisma.saleItem.count({
      where: { productId: req.params.id },
    });

    if (saleItemsCount > 0) {
      return res.status(400).json({
        success: false,
        error: 'Cannot delete product that has been used in sales',
      });
    }

    // Delete product
    await prisma.product.delete({
      where: { id: req.params.id },
    });

    return res.json({
      success: true,
      message: 'Product deleted successfully',
    });
  } catch (error) {
    console.error('Delete product error:', error);
    return res.status(500).json({
      success: false,
      error: 'Server error',
    });
  }
});

// @route   PUT /api/products/:id/stock
// @desc    Update product stock
// @access  Private (Admin, Manager)
router.put('/:id/stock', authenticate, async (req: AuthRequest, res) => {
  try {
    const { stock, reorderLevel } = req.body;

    if (stock === undefined && reorderLevel === undefined) {
      return res.status(400).json({
        success: false,
        error: 'Stock or reorder level is required',
      });
    }

    // Check if product exists
    const product = await prisma.product.findUnique({
      where: { id: req.params.id },
    });

    if (!product) {
      return res.status(404).json({
        success: false,
        error: 'Product not found',
      });
    }

    // Update stock
    const updatedProduct = await prisma.product.update({
      where: { id: req.params.id },
      data: {
        ...(stock !== undefined && { stock }),
        ...(reorderLevel !== undefined && { reorderLevel }),
      },
    });

    return res.json({
      success: true,
      data: updatedProduct,
    });
  } catch (error) {
    console.error('Update product stock error:', error);
    return res.status(500).json({
      success: false,
      error: 'Server error',
    });
  }
});

// @route   GET /api/products/low-stock
// @desc    Get low stock products
// @access  Private
router.get('/low-stock', authenticate, async (req, res) => {
  try {
    const lowStockProducts = await prisma.product.findMany({
      where: {
        stock: {
          lte: prisma.product.fields.reorderLevel,
        },
      },
      orderBy: { stock: 'asc' },
    });

    return res.json({
      success: true,
      data: lowStockProducts,
    });
  } catch (error) {
    console.error('Get low stock products error:', error);
    return res.status(500).json({
      success: false,
      error: 'Server error',
    });
  }
});

// @route   GET /api/products/categories
// @desc    Get product categories
// @access  Private
router.get('/categories', authenticate, async (req, res) => {
  try {
    const categories = await prisma.product.groupBy({
      by: ['category'],
      _count: {
        category: true,
      },
    });

    return res.json({
      success: true,
      data: categories,
    });
  } catch (error) {
    console.error('Get product categories error:', error);
    return res.status(500).json({
      success: false,
      error: 'Server error',
    });
  }
});

export default router;
