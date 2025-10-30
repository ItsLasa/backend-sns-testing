#!/bin/bash

echo "🚀 Setting up Lanka Sales Buddy Backend..."

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 18+ first."
    exit 1
fi

# Check if MySQL is installed
if ! command -v mysql &> /dev/null; then
    echo "❌ MySQL is not installed. Please install MySQL first."
    exit 1
fi

echo "✅ Prerequisites check passed"

# Install dependencies
echo "📦 Installing dependencies..."
npm install

# Copy environment file
if [ ! -f .env ]; then
    echo "📝 Creating environment file..."
    cp env.example .env
    echo "⚠️  Please update .env file with your database credentials"
fi

# Create MySQL database
echo "🗄️  Creating MySQL database..."
mysql -u root -p < scripts/setup-mysql.sql
if [ $? -ne 0 ]; then
    echo "⚠️  Database creation failed. Please create database manually or check MySQL connection."
    echo "   You can run: mysql -u root -p < scripts/setup-mysql.sql"
fi

# Generate Prisma client
echo "🔧 Generating Prisma client..."
npx prisma generate

# Run database migrations
echo "🗄️  Running database migrations..."
npx prisma migrate dev --name init

# Seed the database
echo "🌱 Seeding database with sample data..."
npx ts-node src/scripts/seed.ts

echo "🎉 Backend setup completed successfully!"
echo ""
echo "To start the development server:"
echo "  npm run dev"
echo ""
echo "To start the production server:"
echo "  npm run build && npm start"
echo ""
echo "API will be available at: http://localhost:5000"
echo "Health check: http://localhost:5000/health"
