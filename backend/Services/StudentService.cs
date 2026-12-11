using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using StudentFeeDueLedger.Contracts;
using StudentFeeDueLedger.Data;
using StudentFeeDueLedger.Domain;

namespace StudentFeeDueLedger.Services;

public class StudentService(AppDbContext db, CacheService cacheService)
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public async Task<StudentDetailDto> EnrollAsync(CreateStudentRequest request, CancellationToken ct)
    {
        var name = request.Name?.Trim() ?? "";
        var mobile = request.Mobile?.Trim() ?? "";
        var errors = new Dictionary<string, string[]>();

        if (request.BranchId == Guid.Empty)
        {
            errors["branchId"] = ["Branch is required."];
        }

        if (request.ProgramId == Guid.Empty)
        {
            errors["programId"] = ["Program is required."];
        }

        if (string.IsNullOrWhiteSpace(name))
        {
            errors["name"] = ["Student name is required."];
        }

        if (string.IsNullOrWhiteSpace(mobile))
        {
            errors["mobile"] = ["Mobile is required."];
        }

        if (!MoneyMath.IsValidDiscountPercent(request.DiscountPercent))
        {
            errors["discountPercent"] = ["Discount must be 0–100 with at most 2 decimal places."];
        }

        if (request.CourseIds is null || request.CourseIds.Count == 0)
        {
            errors["courseIds"] = ["Select at least one course."];
        }

        if (errors.Count > 0)
        {
            throw AppException.BadRequest("Invalid enrollment.", errors);
        }

        var program = await db.Programs
            .Include(p => p.Courses)
            .Include(p => p.Branch)
            .FirstOrDefaultAsync(p => p.Id == request.ProgramId, ct)
            ?? throw AppException.NotFound("Program not found.");

        if (program.BranchId != request.BranchId)
        {
            throw AppException.BadRequest("Program does not belong to the selected branch.");
        }

        var mobileTaken = await db.Students.AnyAsync(s => s.Mobile == mobile, ct);
        if (mobileTaken)
        {
            throw AppException.Conflict(
                "Student already exists — look up by mobile to add courses.");
        }

        var selected = program.Courses.Where(c => request.CourseIds!.Contains(c.Id)).ToList();
        if (selected.Count != request.CourseIds!.Distinct().Count())
        {
            throw AppException.BadRequest("One or more courses are invalid for this program.");
        }

        var enrolledAt = DateTimeOffset.UtcNow;
        var fees = selected.Select(c => c.CurrentFee).ToList();
        var discounts = MoneyMath.AllocateCourseDiscounts(fees, request.DiscountPercent);
        var totalFee = fees.Sum();
        var totalDiscount = discounts.Sum();
        var totalPayable = totalFee - totalDiscount;

        var student = new Student
        {
            Id = Guid.NewGuid(),
            BranchId = request.BranchId,
            ProgramId = request.ProgramId,
            Name = name,
            Mobile = mobile,
            DiscountPercent = request.DiscountPercent,
            TotalFee = totalFee,
            TotalDiscount = totalDiscount,
            TotalPayable = totalPayable,
            EnrolledAt = enrolledAt,
            Courses = selected.Select((c, i) => new StudentCourse
            {
                Id = Guid.NewGuid(),
                CourseId = c.Id,
                CourseName = c.Name,
                ProgramName = program.Name,
                FeeSnapshot = c.CurrentFee,
                DiscountPercent = request.DiscountPercent,
                DiscountAmount = discounts[i],
                EnrolledAt = enrolledAt
            }).ToList()
        };

        db.Students.Add(student);
        await db.SaveChangesAsync(ct);
        await cacheService.InvalidateStudentListsAsync();

        return await GetDetailAsync(student.Id, ct);
    }

    public async Task<StudentDetailDto> GetByMobileAsync(string? mobile, CancellationToken ct)
    {
        var normalized = mobile?.Trim() ?? "";
        if (string.IsNullOrWhiteSpace(normalized))
        {
            throw AppException.BadRequest("Mobile is required.", new Dictionary<string, string[]>
            {
                ["mobile"] = ["Mobile is required."]
            });
        }

        var student = await db.Students
            .AsNoTracking()
            .FirstOrDefaultAsync(s => s.Mobile == normalized, ct)
            ?? throw AppException.NotFound("Student not found.");

        return await GetDetailAsync(student.Id, ct);
    }

    public async Task<StudentDetailDto> AddCoursesAsync(
        Guid studentId,
        AddStudentCoursesRequest request,
        CancellationToken ct)
    {
        if (request.CourseIds is null || request.CourseIds.Count == 0)
        {
            throw AppException.BadRequest("Invalid request.", new Dictionary<string, string[]>
            {
                ["courseIds"] = ["Select at least one new course."]
            });
        }

        var student = await db.Students
            .Include(s => s.Courses)
            .FirstOrDefaultAsync(s => s.Id == studentId, ct)
            ?? throw AppException.NotFound("Student not found.");

        var discount = request.DiscountPercent ?? student.DiscountPercent;
        if (!MoneyMath.IsValidDiscountPercent(discount))
        {
            throw AppException.BadRequest("Invalid request.", new Dictionary<string, string[]>
            {
                ["discountPercent"] = ["Discount must be 0–100 with at most 2 decimal places."]
            });
        }

        var distinctIds = request.CourseIds.Distinct().ToList();
        var already = student.Courses.Select(c => c.CourseId).ToHashSet();
        if (distinctIds.Any(already.Contains))
        {
            throw AppException.Conflict("One or more courses are already on this student.");
        }

        // Courses may belong to any program/branch (one student, unique mobile).
        var selected = await db.Courses
            .Include(c => c.Program)
            .Where(c => distinctIds.Contains(c.Id))
            .ToListAsync(ct);
        if (selected.Count != distinctIds.Count)
        {
            throw AppException.BadRequest("One or more courses were not found.");
        }

        // Discount applies only to newly added fees — never re-discount prior enrollment.
        var enrolledAt = DateTimeOffset.UtcNow;
        var fees = selected.Select(c => c.CurrentFee).ToList();
        var discounts = MoneyMath.AllocateCourseDiscounts(fees, discount);
        var addedFee = fees.Sum();
        var addedDiscount = discounts.Sum();

        for (var i = 0; i < selected.Count; i++)
        {
            var course = selected[i];
            db.StudentCourses.Add(new StudentCourse
            {
                Id = Guid.NewGuid(),
                StudentId = student.Id,
                CourseId = course.Id,
                CourseName = course.Name,
                ProgramName = course.Program.Name,
                FeeSnapshot = course.CurrentFee,
                DiscountPercent = discount,
                DiscountAmount = discounts[i],
                EnrolledAt = enrolledAt
            });
        }

        student.TotalFee += addedFee;
        student.TotalDiscount += addedDiscount;
        student.TotalPayable += addedFee - addedDiscount;

        await db.SaveChangesAsync(ct);
        await cacheService.InvalidateStudentListsAsync();

        return await GetDetailAsync(student.Id, ct);
    }

    public async Task<PagedResultDto<StudentListItemDto>> ListAsync(
        string? q,
        int page,
        int pageSize,
        string? dueFilter,
        CancellationToken ct)
    {
        var query = (q ?? "").Trim();
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);

        var studentsQuery = db.Students.AsNoTracking().AsQueryable();

        if (!string.IsNullOrEmpty(query))
        {
            studentsQuery = studentsQuery.Where(s =>
                EF.Functions.ILike(s.Name, $"%{query}%") ||
                EF.Functions.ILike(s.Mobile, $"%{query}%"));
        }

        var due = (dueFilter ?? "all").Trim().ToLowerInvariant();
        if (due is "due" or "hasdue" or "has-due")
        {
            studentsQuery = studentsQuery.Where(s =>
                s.TotalPayable > s.Payments.Where(p => !p.IsReversed).Sum(p => p.Amount));
        }
        else if (due is "clear" or "cleared")
        {
            studentsQuery = studentsQuery.Where(s =>
                s.TotalPayable <= s.Payments.Where(p => !p.IsReversed).Sum(p => p.Amount));
        }

        var totalCount = await studentsQuery.CountAsync(ct);

        var items = await studentsQuery
            .OrderBy(s => s.Name)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(s => new StudentListItemDto(
                s.Id,
                s.Name,
                s.Mobile,
                s.BranchId,
                s.Branch.Name,
                s.ProgramId,
                s.Program.Name,
                s.TotalPayable,
                s.Payments.Where(p => !p.IsReversed).Sum(p => p.Amount),
                s.TotalPayable - s.Payments.Where(p => !p.IsReversed).Sum(p => p.Amount)))
            .ToListAsync(ct);

        return new PagedResultDto<StudentListItemDto>(items, totalCount, page, pageSize);
    }

    public async Task<StudentDetailDto> GetDetailAsync(Guid studentId, CancellationToken ct)
    {
        var student = await db.Students
            .AsNoTracking()
            .Include(s => s.Branch)
            .Include(s => s.Program)
            .Include(s => s.Courses)
            .Include(s => s.Payments)
                .ThenInclude(p => p.Reversal)
            .Include(s => s.Payments)
                .ThenInclude(p => p.Branch)
            .FirstOrDefaultAsync(s => s.Id == studentId, ct)
            ?? throw AppException.NotFound("Student not found.");

        var paid = student.Payments.Where(p => !p.IsReversed).Sum(p => p.Amount);

        return new StudentDetailDto(
            student.Id,
            student.Name,
            student.Mobile,
            student.BranchId,
            student.Branch.Name,
            student.ProgramId,
            student.Program.Name,
            student.DiscountPercent,
            student.TotalFee,
            student.TotalDiscount,
            student.TotalPayable,
            paid,
            student.TotalPayable - paid,
            student.Courses
                .OrderBy(c => c.EnrolledAt)
                .ThenBy(c => c.CourseName)
                .Select(c => new StudentCourseDto(
                    c.CourseId,
                    c.CourseName,
                    c.ProgramName,
                    c.FeeSnapshot,
                    c.DiscountPercent,
                    c.DiscountAmount,
                    c.PayableSnapshot,
                    c.EnrolledAt))
                .ToList(),
            student.Payments
                .OrderByDescending(p => p.ReceivedAt)
                .Select(p => new PaymentDto(
                    p.Id,
                    p.BranchId,
                    p.Branch.Name,
                    p.Amount,
                    p.ReceiptNumber,
                    p.ReceivedAt,
                    p.IsReversed,
                    p.Reversal?.Reason,
                    p.Reversal?.ReversedAt))
                .ToList());
    }
}
