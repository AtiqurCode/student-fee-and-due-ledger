using System.Text.Json;
using StackExchange.Redis;

namespace StudentFeeDueLedger.Services;

public class IdempotencyService(IConnectionMultiplexer redis)
{
    private static readonly TimeSpan Ttl = TimeSpan.FromHours(24);
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public async Task<(bool isNew, T? cached)> TryBeginAsync<T>(string scope, string key)
    {
        if (string.IsNullOrWhiteSpace(key))
        {
            throw AppException.BadRequest("Idempotency-Key header is required.");
        }

        var db = redis.GetDatabase();
        var redisKey = $"StudentFeeDueLedger:idem:{scope}:{key}";
        var placeholder = await db.StringGetAsync(redisKey);
        if (placeholder.HasValue)
        {
            if (placeholder == "pending")
            {
                throw AppException.Conflict("A request with this Idempotency-Key is already in progress.");
            }

            var cached = JsonSerializer.Deserialize<T>((string)placeholder!, JsonOptions);
            return (false, cached);
        }

        var acquired = await db.StringSetAsync(redisKey, "pending", Ttl, When.NotExists);
        if (!acquired)
        {
            var again = await db.StringGetAsync(redisKey);
            if (again.HasValue && again != "pending")
            {
                var cached = JsonSerializer.Deserialize<T>((string)again!, JsonOptions);
                return (false, cached);
            }

            throw AppException.Conflict("A request with this Idempotency-Key is already in progress.");
        }

        return (true, default);
    }

    public async Task CompleteAsync<T>(string scope, string key, T response)
    {
        var db = redis.GetDatabase();
        var redisKey = $"StudentFeeDueLedger:idem:{scope}:{key}";
        var json = JsonSerializer.Serialize(response, JsonOptions);
        await db.StringSetAsync(redisKey, json, Ttl);
    }

    public async Task AbandonAsync(string scope, string key)
    {
        var db = redis.GetDatabase();
        var redisKey = $"StudentFeeDueLedger:idem:{scope}:{key}";
        var current = await db.StringGetAsync(redisKey);
        if (current == "pending")
        {
            await db.KeyDeleteAsync(redisKey);
        }
    }
}
