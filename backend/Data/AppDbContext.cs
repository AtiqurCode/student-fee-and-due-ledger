using Microsoft.EntityFrameworkCore;

namespace StudentFeeDueLedger.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<AppMeta> AppMeta => Set<AppMeta>();
}

public class AppMeta
{
    public int Id { get; set; }
    public string Key { get; set; } = string.Empty;
    public string Value { get; set; } = string.Empty;
}
