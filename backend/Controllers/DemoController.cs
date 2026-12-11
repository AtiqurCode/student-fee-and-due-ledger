using Microsoft.AspNetCore.Mvc;
using StudentFeeDueLedger.Services;

namespace StudentFeeDueLedger.Controllers;

[ApiController]
[Route("demo")]
public class DemoController(SeedService seed) : ControllerBase
{
    [HttpPost("seed")]
    public Task<object> Seed([FromQuery] bool force = false, CancellationToken ct = default) =>
        seed.SeedDemoAsync(force, ct);
}
