import { Request, Response, NextFunction } from 'express';
import Joi from 'joi';

export const validate = (schema: Joi.ObjectSchema) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const { error } = schema.validate(req.body);
    
    if (error) {
      return res.status(400).json({
        success: false,
        error: error.details[0].message,
      });
    }
    
    return next();
  };
};

// Common validation schemas
export const schemas = {
  login: Joi.object({
    email: Joi.string().email().required(),
    password: Joi.string().min(6).required(),
  }),

  user: Joi.object({
    email: Joi.string().email().required(),
    name: Joi.string().min(2).max(50).required(),
    role: Joi.string().valid('admin', 'manager', 'salesman').required(),
    password: Joi.string().min(6).required(),
  }),

  employee: Joi.object({
    name: Joi.string().min(2).max(50).required(),
    email: Joi.string().email().required(),
    phone: Joi.string().required(),
    role: Joi.string().valid('admin', 'manager', 'salesman').required(),
    address: Joi.string().required(),
    joinDate: Joi.date().required(),
    salary: Joi.number().positive().required(),
    commission: Joi.number().min(0).max(100).required(),
    target: Joi.number().min(0).required(),
    status: Joi.string().valid('active', 'inactive').default('active'),
  }),

  product: Joi.object({
    name: Joi.string().min(2).max(100).required(),
    category: Joi.string().valid('rice', 'oil').required(),
    sku: Joi.string().required(),
    unit: Joi.string().required(),
    price: Joi.number().positive().required(),
    stock: Joi.number().integer().min(0).required(),
    reorderLevel: Joi.number().integer().min(0).required(),
    description: Joi.string().allow(''),
  }),

  customer: Joi.object({
    shopName: Joi.string().min(2).max(100).required(),
    ownerName: Joi.string().min(2).max(50).required(),
    phone: Joi.string().required(),
    email: Joi.string().email().allow(''),
    address: Joi.string().required(),
    city: Joi.string().required(),
    district: Joi.string().required(),
    creditLimit: Joi.number().positive().required(),
    outstandingBalance: Joi.number().min(0).default(0),
    salesmanId: Joi.string().required(),
    status: Joi.string().valid('active', 'inactive').default('active'),
  }),

  sale: Joi.object({
    customerId: Joi.string().required(),
    salesmanId: Joi.string().required(),
    date: Joi.date().required(),
    items: Joi.array().items(
      Joi.object({
        productId: Joi.string().required(),
        quantity: Joi.number().integer().positive().required(),
        price: Joi.number().positive().required(),
      })
    ).min(1).required(),
    subtotal: Joi.number().positive().required(),
    tax: Joi.number().min(0).default(0),
    discount: Joi.number().min(0).default(0),
    total: Joi.number().positive().required(),
    paymentStatus: Joi.string().valid('paid', 'partial', 'unpaid').default('unpaid'),
    paymentMethod: Joi.string().valid('cash', 'credit', 'bank', 'check').required(),
    notes: Joi.string().allow(''),
    checkNumber: Joi.string().allow(''),
    checkDate: Joi.date().allow(null),
    bankName: Joi.string().allow(''),
    accountHolder: Joi.string().allow(''),
  }),

  payment: Joi.object({
    saleId: Joi.string().required(),
    customerId: Joi.string().required(),
    amount: Joi.number().positive().required(),
    method: Joi.string().valid('cash', 'bank', 'cheque').required(),
    reference: Joi.string().allow(''),
    notes: Joi.string().allow(''),
  }),

  visit: Joi.object({
    customerId: Joi.string().required(),
    date: Joi.date().required(),
    purpose: Joi.string().required(),
    notes: Joi.string().allow(''),
    outcome: Joi.string().allow(''),
  }),
};
