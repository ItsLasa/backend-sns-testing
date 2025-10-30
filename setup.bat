@echo off
echo 🚀 Setting up Lanka Sales Buddy Backend...

REM Check if Node.js is installed
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ❌ Node.js is not installed. Please install Node.js 18+ first.
    pause
    exit /b 1
)

REM Check if MySQL is installed
mysql --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ❌ MySQL is not installed. Please install MySQL first.
    pause
    exit /b 1
)

echo ✅ Prerequisites check passed

REM Install dependencies
echo 📦 Installing dependencies...
npm install

REM Copy environment file
if not exist .env (
    echo 📝 Creating environment file...
    copy env.example .env
    echo ⚠️  Please update .env file with your database credentials
)

REM Create MySQL database
echo 🗄️  Creating MySQL database...
mysql -u root -p < scripts/setup-mysql.sql
if %errorlevel% neq 0 (
    echo ⚠️  Database creation failed. Please create database manually or check MySQL connection.
    echo    You can run: mysql -u root -p < scripts/setup-mysql.sql
)

REM Generate Prisma client
echo 🔧 Generating Prisma client...
npx prisma generate

REM Run database migrations
echo 🗄️  Running database migrations...
npx prisma migrate dev --name init

REM Seed the database
echo 🌱 Seeding database with sample data...
npx ts-node src/scripts/seed.ts

echo 🎉 Backend setup completed successfully!
echo.
echo To start the development server:
echo   npm run dev
echo.
echo To start the production server:
echo   npm run build ^&^& npm start
echo.
echo API will be available at: http://localhost:5000
echo Health check: http://localhost:5000/health
pause
