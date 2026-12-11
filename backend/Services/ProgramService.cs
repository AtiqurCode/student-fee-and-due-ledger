using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Distributed;
using StudentFeeDueLedger.Contracts;
using StudentFeeDueLedger.Data;

namespace StudentFeeDueLedger.Services;

public class ProgramService(AppDbContext db, IDistributedCache cache, CacheService cacheService)
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public async Task<ProgramDto> CreateAsync(CreateProgramRequest request, CancellationToken ct)
    {
        var name = request.Name?.Trim() ?? "";
        var errors = new Dictionary<string, string[]>();

        if (request.BranchId == Guid.Empty)
        {
            errors["branchId"] = ["Branch is required."];
        }

        if (string.IsNullOrWhiteSpace(name))
        {
            errors["name"] = ["Program name is required."];
        }

        if (request.Courses is null || request.Courses.Count == 0)
        {
            errors["courses"] = ["At least one course is required."];
        }
        else
        {
            var seenCourseNames = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            for (var i = 0; i < request.Courses.Count; i++)
            {
                var c = request.Courses[i];
                if (string.IsNullOrWhiteSpace(c.Name))
                {
                    errors[$"courses[{i}].name"] = ["Course name is required."];
                }
                else if (!seenCourseNames.Add(c.Name.Trim()))
                {
                    errors[$"courses[{i}].name"] = ["Duplicate course name in this program."];
                }

                if (c.Fee < 0)
                {
                    errors[$"courses[{i}].fee"] = ["Fee must be a non-negative integer."];
                }
            }
        }

        if (errors.Count > 0)
        {
            throw AppException.BadRequest("Invalid program.", errors);
        }

        if (!await db.Branches.AnyAsync(b => b.Id == request.BranchId, ct))
        {
            throw AppException.NotFound("Branch not found.");
        }

        var programNameTaken = await db.Programs.AnyAsync(
            p => p.BranchId == request.BranchId && p.Name.ToLower() == name.ToLower(),
            ct);
        if (programNameTaken)
        {
            throw AppException.Conflict($"A program named “{name}” already exists in this branch.");
        }

        var program = new TrainingProgram
        {
            Id = Guid.NewGuid(),
            BranchId = request.BranchId,
            Name = name,
            CreatedAt = DateTimeOffset.UtcNow,
            Courses = request.Courses!.Select(c => new Course
            {
                Id = Guid.NewGuid(),
                Name = c.Name.Trim(),
                CurrentFee = c.Fee
            }).ToList()
        };

        db.Programs.Add(program);
        await db.SaveChangesAsync(ct);
        await cacheService.InvalidateProgramsAsync();

        return ToDto(program);
    }

    public async Task<List<ProgramDto>> ListAsync(CancellationToken ct)
    {
        var cached = await cache.GetStringAsync("programs:all", ct);
        if (!string.IsNullOrEmpty(cached))
        {
            return JsonSerializer.Deserialize<List<ProgramDto>>(cached, JsonOptions) ?? [];
        }

        var programs = await db.Programs
            .AsNoTracking()
            .Include(p => p.Courses)
            .OrderBy(p => p.Name)
            .ToListAsync(ct);

        var dtos = programs.Select(ToDto).ToList();
        await cache.SetStringAsync(
            "programs:all",
            JsonSerializer.Serialize(dtos, JsonOptions),
            new DistributedCacheEntryOptions
            {
                AbsoluteExpirationRelativeToNow = TimeSpan.FromSeconds(60)
            },
            ct);

        return dtos;
    }

    public async Task<CourseDto> AddCourseAsync(Guid programId, AddCourseRequest request, CancellationToken ct)
    {
        var name = request.Name?.Trim() ?? "";
        var errors = new Dictionary<string, string[]>();
        if (string.IsNullOrWhiteSpace(name))
        {
            errors["name"] = ["Course name is required."];
        }

        if (request.Fee < 0)
        {
            errors["fee"] = ["Fee must be a non-negative integer."];
        }

        if (errors.Count > 0)
        {
            throw AppException.BadRequest("Invalid course.", errors);
        }

        var program = await db.Programs.Include(p => p.Courses).FirstOrDefaultAsync(p => p.Id == programId, ct)
            ?? throw AppException.NotFound("Program not found.");

        if (program.Courses.Any(c => string.Equals(c.Name, name, StringComparison.OrdinalIgnoreCase)))
        {
            throw AppException.Conflict($"Course '{name}' already exists on this program.");
        }

        var course = new Course
        {
            Id = Guid.NewGuid(),
            ProgramId = program.Id,
            Name = name,
            CurrentFee = request.Fee
        };
        db.Courses.Add(course);
        await db.SaveChangesAsync(ct);
        await cacheService.InvalidateProgramsAsync();

        return new CourseDto(course.Id, course.ProgramId, course.Name, course.CurrentFee);
    }

    public async Task<CourseDto> UpdateFeeAsync(Guid courseId, UpdateCourseFeeRequest request, CancellationToken ct)
    {
        if (request.Fee < 0)
        {
            throw AppException.BadRequest("Invalid fee.", new Dictionary<string, string[]>
            {
                ["fee"] = ["Fee must be a non-negative integer."]
            });
        }

        var course = await db.Courses.FirstOrDefaultAsync(c => c.Id == courseId, ct)
            ?? throw AppException.NotFound("Course not found.");

        course.CurrentFee = request.Fee;
        await db.SaveChangesAsync(ct);
        await cacheService.InvalidateProgramsAsync();

        return new CourseDto(course.Id, course.ProgramId, course.Name, course.CurrentFee);
    }

    private static ProgramDto ToDto(TrainingProgram program) =>
        new(
            program.Id,
            program.BranchId,
            program.Name,
            program.Courses
                .OrderBy(c => c.Name)
                .Select(c => new CourseDto(c.Id, c.ProgramId, c.Name, c.CurrentFee))
                .ToList());
}
