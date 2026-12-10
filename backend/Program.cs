using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Distributed;
using StudentFeeDueLedger.Data;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddOpenApi();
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

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    await db.Database.EnsureCreatedAsync();

    if (!await db.AppMeta.AnyAsync(m => m.Key == "bootstrap"))
    {
        db.AppMeta.Add(new AppMeta { Key = "bootstrap", Value = "ok" });
        await db.SaveChangesAsync();
    }
}

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseCors();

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

app.Run();
