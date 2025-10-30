const { PrismaClient } = require('@prisma/client');

async function testMySQLConnection() {
  const prisma = new PrismaClient();
  
  try {
    console.log('🔌 Testing MySQL connection...');
    
    // Test basic connection
    await prisma.$connect();
    console.log('✅ Database connection successful!');
    
    // Test a simple query
    const result = await prisma.$queryRaw`SELECT 1 as test`;
    console.log('✅ Database query test successful!');
    
    // Check if tables exist
    const tables = await prisma.$queryRaw`
      SELECT TABLE_NAME 
      FROM INFORMATION_SCHEMA.TABLES 
      WHERE TABLE_SCHEMA = DATABASE()
    `;
    
    console.log('📊 Database tables:');
    tables.forEach(table => {
      console.log(`  - ${table.TABLE_NAME}`);
    });
    
    console.log('🎉 MySQL setup is working correctly!');
    
  } catch (error) {
    console.error('❌ Database connection failed:');
    console.error(error.message);
    
    if (error.message.includes('ECONNREFUSED')) {
      console.log('\n💡 Troubleshooting tips:');
      console.log('1. Make sure MySQL server is running');
      console.log('2. Check if port 3306 is accessible');
      console.log('3. Verify your DATABASE_URL in .env file');
    } else if (error.message.includes('Access denied')) {
      console.log('\n💡 Troubleshooting tips:');
      console.log('1. Check username and password in .env file');
      console.log('2. Make sure user has proper privileges');
      console.log('3. Try connecting with MySQL Workbench first');
    } else if (error.message.includes('Unknown database')) {
      console.log('\n💡 Troubleshooting tips:');
      console.log('1. Create the database first:');
      console.log('   mysql -u root -p < scripts/setup-mysql.sql');
      console.log('2. Or create manually in MySQL Workbench');
    }
    
  } finally {
    await prisma.$disconnect();
  }
}

testMySQLConnection();
