using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Distributed;
using StackExchange.Redis;
using StudentFeeDueLedger.Contracts;
using StudentFeeDueLedger.Data;
using StudentFeeDueLedger.Services;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddOpenApi();
builder.Services.AddControllers()
    .AddJsonOptions(o =>
    {
        o.JsonSerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
    });
builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
        policy.AllowAnyHeader()
            .AllowAnyMethod()
            .AllowAnyOrigin());
});

var postgresConnection =
    builder.Configuration.GetConnectionString("Postgres")
    ?? builder.Configuration["POSTGRES_CONNECTION"]
    ?? "Host=localhost;Port=5432;Database=student_fee_due_ledger;Username=postgres;Password=postgres";

var redisConnection =
    builder.Configuration.GetConnectionString("Redis")
    ?? builder.Configuration["REDIS_CONNECTION"]
    ?? "localhost:6379";

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseNpgsql(postgresConnection));

builder.Services.AddStackExchangeRedisCache(options =>
{
    options.Configuration = redisConnection;
    options.InstanceName = "StudentFeeDueLedger:";
});

builder.Services.AddSingleton<IConnectionMultiplexer>(_ =>
    ConnectionMultiplexer.Connect(redisConnection));

builder.Services.AddScoped<BranchService>();
builder.Services.AddScoped<ProgramService>();
builder.Services.AddScoped<StudentService>();
builder.Services.AddScoped<PaymentService>();
builder.Services.AddScoped<CollectionService>();
builder.Services.AddScoped<ReceiptService>();
builder.Services.AddScoped<IdempotencyService>();
builder.Services.AddScoped<CacheService>();
builder.Services.AddScoped<SeedService>();

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    await db.Database.MigrateAsync();

    // Auto-load demo data when the database is empty
    if (!await db.Branches.AnyAsync())
    {
        var seeder = scope.ServiceProvider.GetRequiredService<SeedService>();
        await seeder.SeedDemoAsync(force: false, CancellationToken.None);
    }
}

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseCors();

app.Use(async (context, next) =>
{
    try
    {
        await next();
    }
    catch (AppException ex)
    {
        context.Response.StatusCode = ex.StatusCode;
        context.Response.ContentType = "application/json";
        await context.Response.WriteAsJsonAsync(new ApiError(ex.Message, ex.Errors));
    }
    catch (Exception)
    {
        context.Response.StatusCode = StatusCodes.Status500InternalServerError;
        context.Response.ContentType = "application/json";
        await context.Response.WriteAsJsonAsync(new ApiError("Something went wrong on the server. Please try again."));
    }
});

app.MapGet("/", () => Results.Ok(new
{
    service = "StudentFeeDueLedger API",
    status = "running"
}));

app.MapGet("/api/health", async (AppDbContext db, IDistributedCache cache) =>
{
    var postgresOk = false;
    var redisOk = false;
    string? redisHits = null;

    try
    {
        postgresOk = await db.Database.CanConnectAsync();
    }
    catch
    {
        postgresOk = false;
    }

    try
    {
        const string cacheKey = "health:ping-count";
        var raw = await cache.GetStringAsync(cacheKey);
        var count = int.TryParse(raw, out var parsed) ? parsed + 1 : 1;
        await cache.SetStringAsync(
            cacheKey,
            count.ToString(),
            new DistributedCacheEntryOptions
            {
                AbsoluteExpirationRelativeToNow = TimeSpan.FromHours(24)
            });
        redisHits = count.ToString();
        redisOk = true;
    }
    catch
    {
        redisOk = false;
    }

    var healthy = postgresOk && redisOk;
    return Results.Json(
        new
        {
            status = healthy ? "healthy" : "degraded",
            postgres = postgresOk ? "up" : "down",
            redis = redisOk ? "up" : "down",
            redisPingCount = redisHits
        },
        statusCode: healthy ? StatusCodes.Status200OK : StatusCodes.Status503ServiceUnavailable);
});

app.MapControllers();
app.Run();
