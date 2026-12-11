using Microsoft.Extensions.Caching.Distributed;

namespace StudentFeeDueLedger.Services;

public class CacheService(IDistributedCache cache)
{
    public Task RemoveAsync(string key) => cache.RemoveAsync(key);

    public async Task InvalidateProgramsAsync() => await cache.RemoveAsync("programs:all");

    public async Task InvalidateStudentListsAsync()
    {
        // List keys are hashed; clear known prefix via short TTLs in practice.
        // Also drop a marker key so clients can bypass stale reads if needed later.
        await cache.RemoveAsync("students:list:all");
    }
}
