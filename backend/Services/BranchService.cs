using System.Text;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using StudentFeeDueLedger.Contracts;
using StudentFeeDueLedger.Data;

namespace StudentFeeDueLedger.Services;

public class BranchService(AppDbContext db)
{
    public async Task<BranchDto> CreateAsync(CreateBranchRequest request, CancellationToken ct)
    {
        var name = request.Name?.Trim() ?? "";
        if (string.IsNullOrWhiteSpace(name))
        {
            throw AppException.BadRequest("Invalid branch.", new Dictionary<string, string[]>
            {
                ["name"] = ["Name is required."]
            });
        }

        var nameTaken = await db.Branches.AnyAsync(
            b => b.Name.ToLower() == name.ToLower(),
            ct);
        if (nameTaken)
        {
            throw AppException.Conflict($"A branch named “{name}” already exists.");
        }

        var maxPrefix = await db.Branches.Select(b => (int?)b.ReceiptPrefix).MaxAsync(ct) ?? 0;
        var prefix = maxPrefix + 1;
        if (prefix > 9999)
        {
            throw AppException.Conflict("Maximum number of branches reached for receipt prefixes.");
        }

        // Code is auto-generated (optional override kept for scripts/tests).
        var code = string.IsNullOrWhiteSpace(request.Code)
            ? await GenerateUniqueCodeAsync(name, prefix, ct)
            : request.Code.Trim().ToUpperInvariant();

        if (code.Length is < 2 or > 10)
        {
            throw AppException.BadRequest("Invalid branch.", new Dictionary<string, string[]>
            {
                ["code"] = ["Code must be 2–10 characters."]
            });
        }

        if (await db.Branches.AnyAsync(b => b.Code == code, ct))
        {
            throw AppException.Conflict($"Branch code '{code}' already exists.");
        }

        var branch = new Branch
        {
            Id = Guid.NewGuid(),
            Code = code,
            Name = name,
            ReceiptPrefix = prefix,
            CreatedAt = DateTimeOffset.UtcNow,
            ReceiptSequence = new ReceiptSequence
            {
                NextValue = 1
            }
        };

        db.Branches.Add(branch);
        await db.SaveChangesAsync(ct);
        return new BranchDto(branch.Id, branch.Code, branch.Name, branch.ReceiptPrefix);
    }

    public async Task<List<BranchDto>> ListAsync(CancellationToken ct)
    {
        return await db.Branches
            .AsNoTracking()
            .OrderBy(b => b.Name)
            .Select(b => new BranchDto(b.Id, b.Code, b.Name, b.ReceiptPrefix))
            .ToListAsync(ct);
    }

    private async Task<string> GenerateUniqueCodeAsync(string name, int prefix, CancellationToken ct)
    {
        var letters = Regex.Replace(name.ToUpperInvariant(), @"[^A-Z]", "");
        var stem = new StringBuilder();
        foreach (var word in name.Split(' ', StringSplitOptions.RemoveEmptyEntries))
        {
            var w = Regex.Replace(word.ToUpperInvariant(), @"[^A-Z0-9]", "");
            if (w.Length > 0)
            {
                stem.Append(w[0]);
            }
        }

        var baseCode = stem.Length >= 2
            ? stem.ToString()[..Math.Min(3, stem.Length)]
            : letters.Length >= 2
                ? letters[..Math.Min(3, letters.Length)]
                : "BR";

        // Prefer short code; append receipt prefix digits if taken.
        var candidate = baseCode;
        var n = 0;
        while (await db.Branches.AnyAsync(b => b.Code == candidate, ct))
        {
            n++;
            var suffix = n == 1 ? prefix.ToString() : $"{prefix}{n}";
            candidate = (baseCode + suffix);
            if (candidate.Length > 10)
            {
                candidate = candidate[..10];
            }
        }

        return candidate;
    }
}
