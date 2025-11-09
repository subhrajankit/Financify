# Quick Database Check Script
Write-Host "=== PostgreSQL Database Setup Check ===" -ForegroundColor Cyan
Write-Host ""

# Check if PostgreSQL is running
Write-Host "1. Checking PostgreSQL service..." -ForegroundColor Yellow
$pgPort = Test-NetConnection -ComputerName localhost -Port 5432 -InformationLevel Quiet -WarningAction SilentlyContinue
if ($pgPort) {
    Write-Host "   PostgreSQL is running on port 5432" -ForegroundColor Green
} else {
    Write-Host "   PostgreSQL is NOT running on port 5432" -ForegroundColor Red
    Write-Host "   Please start PostgreSQL service first!" -ForegroundColor Red
    exit 1
}

Write-Host ""
Write-Host "2. Next Steps:" -ForegroundColor Yellow
Write-Host "   a) Open pgAdmin 4" -ForegroundColor White
Write-Host "   b) Connect to your PostgreSQL server" -ForegroundColor White
Write-Host "   c) Create database 'financify' if it doesn't exist" -ForegroundColor White
Write-Host "      - Right-click Databases, then Create, then Database" -ForegroundColor Gray
Write-Host "      - Name: financify" -ForegroundColor Gray
Write-Host "      - Owner: postgres" -ForegroundColor Gray
Write-Host ""
Write-Host "   d) Verify credentials in application.properties:" -ForegroundColor White
Write-Host "      - Username: postgres" -ForegroundColor Gray
Write-Host "      - Password: Sans@224" -ForegroundColor Gray
Write-Host "      - Database: financify" -ForegroundColor Gray
Write-Host ""
Write-Host "3. After database is created, restart the backend server" -ForegroundColor Yellow
Write-Host ""

