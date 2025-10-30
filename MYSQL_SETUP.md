# Setup Guide for SNS DEMO


## 🗄️ MySQL Installation

### Windows
1. Download MySQL Installer from [mysql.com](https://dev.mysql.com/downloads/installer/)
2. Run the installer and select "MySQL Server" and "MySQL Workbench"
3. Set root password during installation
4. Start MySQL service

### Linux (Ubuntu/Debian)
```bash
sudo apt update
sudo apt install mysql-server
sudo mysql_secure_installation
```

### macOS
```bash
brew install mysql
brew services start mysql
mysql_secure_installation
```

## 🔧 Database Configuration

### Step 1: Create Database and User

**Option A: Using MySQL Command Line**
```bash
# Login to MySQL as root
mysql -u root -p

# Run the setup script
source scripts/setup-mysql.sql
```

**Option B: Using MySQL Workbench**
1. Open MySQL Workbench
2. Connect to your MySQL server
3. Open `scripts/setup-mysql.sql`
4. Execute the script

**Option C: Manual Setup**
```sql
-- Create database
CREATE DATABASE lanka_sales_buddy 
CHARACTER SET utf8mb4 
COLLATE utf8mb4_unicode_ci;

-- Create user (replace with your credentials)
CREATE USER 'lanka_user'@'localhost' IDENTIFIED BY 'your_password';

-- Grant privileges
GRANT ALL PRIVILEGES ON lanka_sales_buddy.* TO 'lanka_user'@'localhost';
FLUSH PRIVILEGES;
```

### Step 2: Configure Environment

1. Copy environment file:
   ```bash
   cp env.example .env
   ```

2. Update `.env` with your MySQL credentials:
   ```env
   DATABASE_URL="mysql://lanka_user:your_password@localhost:3306/lanka_sales_buddy"
   JWT_SECRET="your-super-secret-jwt-key-here"
   JWT_EXPIRES_IN="7d"
   PORT=5000
   NODE_ENV="development"
   FRONTEND_URL="http://localhost:5173"
   ```

### Step 3: Install Dependencies and Setup

```bash
# Install dependencies
npm install

# Generate Prisma client
npx prisma generate

# Run database migrations
npx prisma migrate dev --name init

# Seed the database
npx ts-node src/scripts/seed.ts
```

## 🚀 Start the Server

```bash
# Development mode
npm run dev

# Production mode
npm run build
npm start
```

## 🔍 Verify Installation

1. **Check API Health:**
   ```bash
   curl http://localhost:5000/health
   ```

2. **Test Login:**
   ```bash
   curl -X POST http://localhost:5000/api/auth/login \
     -H "Content-Type: application/json" \
     -d '{"email":"admin@sns.lk","password":"admin123"}'
   ```

3. **Check Database:**
   ```sql
   USE lanka_sales_buddy;
   SHOW TABLES;
   SELECT COUNT(*) FROM users;
   ```

## 🛠️ Troubleshooting

### Common Issues

**1. Connection Refused**
- Ensure MySQL service is running
- Check if port 3306 is open
- Verify credentials in `.env` file

**2. Authentication Failed**
- Check username and password
- Ensure user has proper privileges
- Try connecting with MySQL Workbench first

**3. Migration Errors**
- Drop and recreate database if needed
- Check MySQL version compatibility (8.0+)
- Ensure proper character set (utf8mb4)

**4. Prisma Client Issues**
- Run `npx prisma generate` after schema changes
- Clear node_modules and reinstall if needed

### Reset Database

If you need to start fresh:

```bash
# Drop and recreate database
mysql -u root -p -e "DROP DATABASE IF EXISTS lanka_sales_buddy; CREATE DATABASE lanka_sales_buddy CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"

# Reset Prisma migrations
npx prisma migrate reset

# Reseed data
npx ts-node src/scripts/seed.ts
```

## 📊 Database Schema

The MySQL database includes these tables:
- `users` - User authentication
- `employees` - Employee records
- `products` - Product catalog
- `customers` - Customer database
- `sales` - Sales transactions
- `sale_items` - Sale line items
- `payments` - Payment records
- `visits` - Customer visits

## 🔐 Security Notes

- Use strong passwords for database users
- Limit database user privileges to only necessary operations
- Use SSL connections in production
- Regularly backup your database
- Keep MySQL server updated

## 📞 Support

If you encounter issues:
1. Check MySQL error logs
2. Verify all environment variables
3. Ensure all dependencies are installed
4. Check Prisma documentation for MySQL-specific issues
