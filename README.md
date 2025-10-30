# SNS - Backend API

A comprehensive backend API for the SNS sales management system, built with Node.js, Express, TypeScript, and PostgreSQL.

## 🚀 Features

- **Authentication & Authorization**: JWT-based auth with role-based access control
- **RESTful API**: Complete CRUD operations for all entities
- **Database**: PostgreSQL with Prisma ORM
- **Validation**: Request validation with Joi
- **Security**: Helmet, CORS, rate limiting
- **Error Handling**: Comprehensive error handling middleware
- **Reports**: Advanced reporting and analytics

## 📋 Prerequisites

- Node.js (v18 or higher)
- MySQL (v8.0 or higher)
- npm or yarn

## 🛠️ Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd lanka-sales-buddy-backend
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Environment Setup**
   ```bash
   cp env.example .env
   ```
   
   Update the `.env` file with your database credentials and other configuration:
   ```env
   DATABASE_URL="mysql://username:password@localhost:3306/lanka_sales_buddy"
   JWT_SECRET="your-super-secret-jwt-key-here"
   JWT_EXPIRES_IN="7d"
   PORT=5000
   NODE_ENV="development"
   FRONTEND_URL="http://localhost:5173"
   ```

4. **Database Setup**
   
   **Option 1: Using MySQL Command Line**
   ```bash
   # Create database and user
   mysql -u root -p < scripts/setup-mysql.sql
   ```
   
   **Option 2: Using MySQL Workbench or phpMyAdmin**
   - Create database: `lanka_sales_buddy`
   - Create user with full privileges on the database
   - Update `.env` file with your credentials
   
   **Then run:**
   ```bash
   # Generate Prisma client
   npm run generate
   
   # Run database migrations
   npm run migrate
   
   # Seed the database with sample data
   npx ts-node src/scripts/seed.ts
   ```

5. **Start the server**
   ```bash
   # Development
   npm run dev
   
   # Production
   npm run build
   npm start
   ```

## 📚 API Documentation

### Base URL
```
http://localhost:5000/api
```

### Authentication

#### Login
```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "admin@sns.lk",
  "password": "admin123"
}
```

#### Get Current User
```http
GET /api/auth/me
Authorization: Bearer <token>
```

### API Endpoints

#### Users
- `GET /api/users` - Get all users (Admin only)
- `GET /api/users/:id` - Get user by ID (Admin only)
- `POST /api/users` - Create user (Admin only)
- `PUT /api/users/:id` - Update user (Admin only)
- `DELETE /api/users/:id` - Delete user (Admin only)

#### Employees
- `GET /api/employees` - Get all employees (Admin, Manager)
- `GET /api/employees/:id` - Get employee by ID (Admin, Manager)
- `POST /api/employees` - Create employee (Admin, Manager)
- `PUT /api/employees/:id` - Update employee (Admin, Manager)
- `DELETE /api/employees/:id` - Delete employee (Admin, Manager)
- `GET /api/employees/:id/performance` - Get employee performance (Admin, Manager)

#### Products
- `GET /api/products` - Get all products
- `GET /api/products/:id` - Get product by ID
- `POST /api/products` - Create product (Admin, Manager)
- `PUT /api/products/:id` - Update product (Admin, Manager)
- `DELETE /api/products/:id` - Delete product (Admin, Manager)
- `PUT /api/products/:id/stock` - Update product stock (Admin, Manager)
- `GET /api/products/low-stock` - Get low stock products
- `GET /api/products/categories` - Get product categories

#### Customers
- `GET /api/customers` - Get all customers
- `GET /api/customers/:id` - Get customer by ID
- `POST /api/customers` - Create customer
- `PUT /api/customers/:id` - Update customer
- `DELETE /api/customers/:id` - Delete customer (Admin, Manager)
- `GET /api/customers/:id/sales` - Get customer sales
- `GET /api/customers/statistics` - Get customer statistics (Admin, Manager)

#### Sales
- `GET /api/sales` - Get all sales
- `GET /api/sales/:id` - Get sale by ID
- `POST /api/sales` - Create sale
- `PUT /api/sales/:id` - Update sale
- `DELETE /api/sales/:id` - Delete sale (Admin, Manager)
- `GET /api/sales/statistics` - Get sales statistics

#### Payments
- `GET /api/payments` - Get all payments
- `GET /api/payments/:id` - Get payment by ID
- `POST /api/payments` - Create payment
- `PUT /api/payments/:id` - Update payment
- `DELETE /api/payments/:id` - Delete payment (Admin, Manager)
- `GET /api/payments/statistics` - Get payment statistics

#### Visits
- `GET /api/visits` - Get all visits
- `GET /api/visits/:id` - Get visit by ID
- `POST /api/visits` - Create visit
- `PUT /api/visits/:id` - Update visit
- `DELETE /api/visits/:id` - Delete visit
- `GET /api/visits/statistics` - Get visit statistics

#### Reports
- `GET /api/reports/dashboard` - Get dashboard statistics
- `GET /api/reports/sales` - Get sales report (Admin, Manager)
- `GET /api/reports/employees` - Get employee performance report (Admin, Manager)
- `GET /api/reports/products` - Get product performance report (Admin, Manager)
- `GET /api/reports/customers` - Get customer analysis report (Admin, Manager)

## 🔐 User Roles

### Admin
- Full system access
- Can manage users, employees, products, customers, sales
- Can view all reports and analytics
- Can delete any entity

### Manager
- Can manage employees, products, customers, sales
- Can view reports and analytics
- Cannot manage users
- Cannot delete certain entities

### Salesman
- Can view and manage their assigned customers
- Can create sales for their customers
- Can view products and create visits
- Limited access to reports

## 🗄️ Database Schema

The database uses MySQL with the following main entities:

- **Users**: System users with authentication
- **Employees**: Employee records linked to users
- **Products**: Product catalog with inventory tracking
- **Customers**: Customer database with credit management
- **Sales**: Sales transactions with invoice generation
- **SaleItems**: Individual items in each sale
- **Payments**: Payment records for sales
- **Visits**: Customer visit tracking

## 🛡️ Security Features

- **JWT Authentication**: Secure token-based authentication
- **Role-based Access Control**: Different permissions for different roles
- **Input Validation**: All inputs validated using Joi schemas
- **Rate Limiting**: API rate limiting to prevent abuse
- **CORS Protection**: Configurable CORS settings
- **Helmet Security**: Security headers with Helmet
- **Password Hashing**: Bcrypt for secure password storage

## 📊 Sample Data

The database is seeded with realistic sample data including:

- **3 Users**: Admin, Manager, and Salesman accounts
- **4 Employees**: Mix of managers and salesmen
- **8 Products**: Rice varieties and cooking oils
- **5 Customers**: Major Sri Lankan retailers
- **2 Sample Sales**: Complete transaction examples with payments

## 🚀 Deployment

### Environment Variables
Make sure to set the following environment variables in production:

```env
DATABASE_URL="mysql://username:password@host:port/database"
JWT_SECRET="your-production-jwt-secret"
JWT_EXPIRES_IN="7d"
PORT=5000
NODE_ENV="production"
FRONTEND_URL="https://your-frontend-domain.com"
```

### Production Build
```bash
npm run build
npm start
```

## 🧪 Testing

```bash
# Run tests
npm test

# Run tests with coverage
npm run test:coverage
```

## 📝 API Response Format

All API responses follow this format:

```json
{
  "success": true,
  "data": { ... },
  "pagination": { ... }, // For paginated endpoints
  "error": "Error message" // Only present on errors
}
```

## 🔧 Development

### Database Management
```bash
# View database in Prisma Studio
npm run studio

# Reset database
npx prisma migrate reset

# Generate new migration
npx prisma migrate dev --name migration_name
```

### Code Quality
```bash
# Lint code
npm run lint

# Format code
npm run format
```

## 📞 Support

For support and questions, please contact the development team or create an issue in the repository.

## 📄 License

This project is licensed under the MIT License.
