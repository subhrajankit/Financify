# PostgreSQL Database Setup for Financify

## Prerequisites
- PostgreSQL server is installed and running (✓ Port 5432 is accessible)
- pgAdmin 4 is installed (for GUI management)
- PostgreSQL user credentials

## Database Setup Steps

### Option 1: Using pgAdmin (Recommended)

1. **Open pgAdmin 4**
   - Launch pgAdmin from your applications

2. **Connect to PostgreSQL Server**
   - Right-click on "Servers" → "Register" → "Server"
   - Or connect to existing server if already registered
   - Enter your PostgreSQL password when prompted

3. **Create the Database**
   - Right-click on "Databases" → "Create" → "Database..."
   - Database name: `financify`
   - Owner: `postgres` (or your PostgreSQL username)
   - Encoding: `UTF8`
   - Click "Save"

4. **Verify Database Creation**
   - You should see the `financify` database in the list
   - Expand it to see it's ready for tables

### Option 2: Using psql Command Line

1. **Open psql**
   ```bash
   psql -U postgres
   ```
   Enter your PostgreSQL password when prompted

2. **Create the Database**
   ```sql
   CREATE DATABASE financify
       WITH 
       OWNER = postgres
       ENCODING = 'UTF8'
       TABLESPACE = pg_default
       CONNECTION LIMIT = -1;
   ```

3. **Verify**
   ```sql
   \l
   ```
   You should see `financify` in the list

4. **Connect to the Database** (optional)
   ```sql
   \c financify
   ```

### Option 3: Using the SQL Script

1. Open pgAdmin and connect to your server
2. Right-click on your server → "Query Tool"
3. Open the file `setup-postgres.sql`
4. Execute the script (F5 or click Execute)

## Application Configuration

The application is configured to connect to:
- **Host**: localhost
- **Port**: 5432
- **Database**: financify
- **Username**: postgres
- **Password**: Subhr@j80927

### Update Credentials (if different)

If your PostgreSQL username or password is different, update `application.properties`:

```properties
spring.datasource.username=your_username
spring.datasource.password=your_password
```

## Starting the Application

1. **Rebuild the project** (to download PostgreSQL driver):
   ```bash
   cd Backend/demo
   mvnw.cmd clean install
   ```

2. **Start the Spring Boot application**:
   ```bash
   mvnw.cmd spring-boot:run
   ```

3. **Verify Connection**:
   - Check the console logs for "HikariPool" messages
   - You should see "HikariPool-1 - Starting..." and "HikariPool-1 - Start completed"
   - Tables will be created automatically on first run (ddl-auto=update)

## Troubleshooting

### Issue: "Connection refused"
- Verify PostgreSQL is running: `Test-NetConnection -ComputerName localhost -Port 5432`
- Check PostgreSQL service status in Windows Services
- Verify PostgreSQL is listening on port 5432

### Issue: "FATAL: database 'financify' does not exist"
- Create the database first using pgAdmin or psql (see steps above)
- Verify the database name in `application.properties` matches

### Issue: "FATAL: password authentication failed"
- Verify the password in `application.properties` matches your PostgreSQL password
- Check if you're using the correct username (default is `postgres`)

### Issue: "Connection to localhost:5432 refused"
- PostgreSQL might not be running
- Check if PostgreSQL service is started: `Get-Service -Name "*postgres*"`
- Start PostgreSQL service if needed

### Issue: Maven dependency issues
- Clean and rebuild: `mvnw.cmd clean install`
- Verify PostgreSQL driver is in pom.xml:
  ```xml
  <dependency>
      <groupId>org.postgresql</groupId>
      <artifactId>postgresql</artifactId>
      <scope>runtime</scope>
  </dependency>
  ```

## Database Tables

The application will automatically create the following tables on first run:
- `users` - User accounts
- `budgets` - Budget information
- `saving_goals` - Savings goals
- `subscriptions` - Subscription tracking
- `transactions` - Transaction records

These are created automatically by JPA/Hibernate with `spring.jpa.hibernate.ddl-auto=update`.

## Next Steps

1. ✅ Create the `financify` database in pgAdmin
2. ✅ Verify database credentials in `application.properties`
3. ✅ Rebuild the project: `mvnw.cmd clean install`
4. ✅ Start the application: `mvnw.cmd spring-boot:run`
5. ✅ Verify tables are created in pgAdmin

## Useful PostgreSQL Commands

```sql
-- List all databases
\l

-- Connect to a database
\c financify

-- List all tables
\dt

-- Describe a table
\d users

-- Exit psql
\q
```

