using Microsoft.EntityFrameworkCore;
using StudentFeeDueLedger.Data;
using StudentFeeDueLedger.Domain;

namespace StudentFeeDueLedger.Services;

public class SeedService(AppDbContext db, ReceiptService receipts, CacheService cache)
{
    public async Task<object> SeedDemoAsync(bool force, CancellationToken ct)
    {
        var hasData = await db.Branches.AnyAsync(ct);
        if (!force && hasData)
        {
            return new
            {
                seeded = false,
                message = "Data already exists. Pass force=true to wipe and reseed."
            };
        }

        if (force && hasData)
        {
            await WipeAllAsync(ct);
        }

        await using var tx = await db.Database.BeginTransactionAsync(ct);

        var dhaka = await CreateBranch("DHK", "Dhaka Gulshan", ct);
        var ctg = await CreateBranch("CTG", "Chattogram Agrabad", ct);
        var syl = await CreateBranch("SYL", "Sylhet Zindabazar", ct);

        var webDhk = await CreateProgram(dhaka, "Web Development - Spring 2027",
        [
            ("Frontend", 15000),
            ("Backend", 20000),
            ("Database", 12000)
        ], ct);

        var qaDhk = await CreateProgram(dhaka, "SQA - Winter 2026",
        [
            ("Manual Testing", 10000),
            ("Automation", 18000)
        ], ct);

        var webCtg = await CreateProgram(ctg, "Web Development - Spring 2027",
        [
            ("Frontend", 14000),
            ("Backend", 19000)
        ], ct);

        var mobileSyl = await CreateProgram(syl, "Mobile App - Fall 2026",
        [
            ("Flutter", 22000),
            ("UI/UX", 11000)
        ], ct);

        var students = new List<(Student student, int paid)>();

        students.Add(await Enroll(dhaka, webDhk, "Nadia Rahman", "01711110001", 15m,
            webDhk.Courses.Select(c => c.Id).ToList(), ct));
        students.Add(await Enroll(dhaka, webDhk, "Karim Hossain", "01711110002", 0m,
            webDhk.Courses.Where(c => c.Name != "Database").Select(c => c.Id).ToList(), ct));
        students.Add(await Enroll(dhaka, webDhk, "Ayesha Akter", "01711110003", 10m,
            webDhk.Courses.Select(c => c.Id).ToList(), ct));
        students.Add(await Enroll(dhaka, qaDhk, "Tanvir Ahmed", "01711110004", 5m,
            qaDhk.Courses.Select(c => c.Id).ToList(), ct));
        students.Add(await Enroll(dhaka, qaDhk, "Farhana Islam", "01711110005", 0m,
            qaDhk.Courses.Take(1).Select(c => c.Id).ToList(), ct));

        students.Add(await Enroll(ctg, webCtg, "Rakib Hasan", "01822220001", 20m,
            webCtg.Courses.Select(c => c.Id).ToList(), ct));
        students.Add(await Enroll(ctg, webCtg, "Mitu Chowdhury", "01822220002", 0m,
            webCtg.Courses.Select(c => c.Id).ToList(), ct));
        students.Add(await Enroll(ctg, webCtg, "Sabbir Khan", "01822220003", 12.5m,
            webCtg.Courses.Take(1).Select(c => c.Id).ToList(), ct));

        students.Add(await Enroll(syl, mobileSyl, "Nusrat Jahan", "01933330001", 10m,
            mobileSyl.Courses.Select(c => c.Id).ToList(), ct));
        students.Add(await Enroll(syl, mobileSyl, "Imran Kabir", "01933330002", 0m,
            mobileSyl.Courses.Select(c => c.Id).ToList(), ct));
        students.Add(await Enroll(syl, mobileSyl, "Lamia Sultana", "01933330003", 25m,
            mobileSyl.Courses.Take(1).Select(c => c.Id).ToList(), ct));
        students.Add(await Enroll(dhaka, webDhk, "Jamal Uddin", "01711110006", 0m,
            webDhk.Courses.Take(1).Select(c => c.Id).ToList(), ct));

        // Spread across day / week / month / prior year so report filters have data
        await Pay(students[0].student, dhaka, 10000, daysAgo: 0, ct);
        await Pay(students[0].student, dhaka, 5000, daysAgo: 12, ct);
        await Pay(students[1].student, dhaka, 15000, daysAgo: 0, ct);
        await Pay(students[2].student, dhaka, students[2].student.TotalPayable, daysAgo: 45, ct);
        await Pay(students[3].student, dhaka, 8000, daysAgo: 3, ct);
        await Pay(students[4].student, dhaka, 4000, daysAgo: 80, ct);
        await Pay(students[5].student, ctg, 7000, daysAgo: 0, ct);
        await Pay(students[6].student, ctg, 10000, daysAgo: 20, ct);
        await Pay(students[7].student, ctg, 3000, daysAgo: 110, ct);
        await Pay(students[8].student, syl, 5000, daysAgo: 0, ct);
        await Pay(students[9].student, syl, 12000, daysAgo: 35, ct);
        await Pay(students[10].student, syl, 2000, daysAgo: 400, ct);
        await Pay(students[11].student, dhaka, 3000, daysAgo: 370, ct);

        var karimPay = await db.Payments
            .Where(p => p.StudentId == students[1].student.Id && !p.IsReversed)
            .OrderBy(p => p.ReceivedAt)
            .FirstAsync(ct);
        karimPay.IsReversed = true;
        db.PaymentReversals.Add(new PaymentReversal
        {
            Id = Guid.NewGuid(),
            PaymentId = karimPay.Id,
            Reason = "Wrong amount entered by cashier",
            ReversedAt = DateTimeOffset.UtcNow.AddHours(-2)
        });

        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        await cache.InvalidateProgramsAsync();
        await cache.InvalidateStudentListsAsync();

        return new
        {
            seeded = true,
            wiped = force && hasData,
            branches = 3,
            programs = 4,
            students = students.Count,
            message = force && hasData
                ? "Wiped old data and seeded a fresh demo set (unique branches)."
                : "Demo data ready. Pick a branch in the header and open Students."
        };
    }

    private async Task WipeAllAsync(CancellationToken ct)
    {
        // Order-safe wipe; CASCADE covers FKs if any remain.
        await db.Database.ExecuteSqlRawAsync(
            """
            TRUNCATE TABLE
              "PaymentReversals",
              "Payments",
              "StudentCourses",
              "Students",
              "Courses",
              "Programs",
              "ReceiptSequences",
              "Branches"
            RESTART IDENTITY CASCADE
            """,
            ct);
    }

    private async Task<Branch> CreateBranch(string code, string name, CancellationToken ct)
    {
        var max = await db.Branches.Select(b => (int?)b.ReceiptPrefix).MaxAsync(ct) ?? 0;

        var branch = new Branch
        {
            Id = Guid.NewGuid(),
            Code = code,
            Name = name,
            ReceiptPrefix = max + 1,
            CreatedAt = DateTimeOffset.UtcNow,
            ReceiptSequence = new ReceiptSequence { NextValue = 1 }
        };
        db.Branches.Add(branch);
        await db.SaveChangesAsync(ct);
        return branch;
    }

    private async Task<TrainingProgram> CreateProgram(
        Branch branch,
        string name,
        (string name, int fee)[] courses,
        CancellationToken ct)
    {
        var program = new TrainingProgram
        {
            Id = Guid.NewGuid(),
            BranchId = branch.Id,
            Name = name,
            CreatedAt = DateTimeOffset.UtcNow,
            Courses = courses.Select(c => new Course
            {
                Id = Guid.NewGuid(),
                Name = c.name,
                CurrentFee = c.fee
            }).ToList()
        };
        db.Programs.Add(program);
        await db.SaveChangesAsync(ct);
        return program;
    }

    private async Task<(Student student, int paid)> Enroll(
        Branch branch,
        TrainingProgram program,
        string name,
        string mobile,
        decimal discount,
        List<Guid> courseIds,
        CancellationToken ct)
    {
        var selected = program.Courses.Where(c => courseIds.Contains(c.Id)).ToList();
        var enrolledAt = DateTimeOffset.UtcNow.AddDays(-Random.Shared.Next(1, 20));
        var fees = selected.Select(c => c.CurrentFee).ToList();
        var discounts = MoneyMath.AllocateCourseDiscounts(fees, discount);
        var totalFee = fees.Sum();
        var totalDiscount = discounts.Sum();
        var student = new Student
        {
            Id = Guid.NewGuid(),
            BranchId = branch.Id,
            ProgramId = program.Id,
            Name = name,
            Mobile = mobile,
            DiscountPercent = discount,
            TotalFee = totalFee,
            TotalDiscount = totalDiscount,
            TotalPayable = totalFee - totalDiscount,
            EnrolledAt = enrolledAt,
            Courses = selected.Select((c, i) => new StudentCourse
            {
                Id = Guid.NewGuid(),
                CourseId = c.Id,
                CourseName = c.Name,
                ProgramName = program.Name,
                FeeSnapshot = c.CurrentFee,
                DiscountPercent = discount,
                DiscountAmount = discounts[i],
                EnrolledAt = enrolledAt
            }).ToList()
        };
        db.Students.Add(student);
        await db.SaveChangesAsync(ct);
        return (student, 0);
    }

    private async Task Pay(Student student, Branch branch, int amount, int daysAgo, CancellationToken ct)
    {
        amount = Math.Min(amount, student.TotalPayable);
        if (amount <= 0)
        {
            return;
        }

        var paid = await db.Payments.Where(p => p.StudentId == student.Id && !p.IsReversed)
            .SumAsync(p => (int?)p.Amount, ct) ?? 0;
        var due = student.TotalPayable - paid;
        amount = Math.Min(amount, due);
        if (amount <= 0)
        {
            return;
        }

        var receipt = await receipts.AllocateAsync(branch.Id, branch.ReceiptPrefix, ct);
        db.Payments.Add(new Payment
        {
            Id = Guid.NewGuid(),
            StudentId = student.Id,
            BranchId = branch.Id,
            Amount = amount,
            ReceiptNumber = receipt,
            ReceivedAt = DateTimeOffset.UtcNow.AddDays(-daysAgo).AddHours(-Random.Shared.Next(1, 8)),
            IsReversed = false,
            CreatedAt = DateTimeOffset.UtcNow
        });
        await db.SaveChangesAsync(ct);
    }
}
