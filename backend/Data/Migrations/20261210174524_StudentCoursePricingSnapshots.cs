using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace StudentFeeDueLedger.Data.Migrations
{
    /// <inheritdoc />
    public partial class StudentCoursePricingSnapshots : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "DiscountAmount",
                table: "StudentCourses",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<decimal>(
                name: "DiscountPercent",
                table: "StudentCourses",
                type: "numeric(5,2)",
                precision: 5,
                scale: 2,
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "EnrolledAt",
                table: "StudentCourses",
                type: "timestamp with time zone",
                nullable: false,
                defaultValue: new DateTimeOffset(new DateTime(1, 1, 1, 0, 0, 0, 0, DateTimeKind.Unspecified), new TimeSpan(0, 0, 0, 0, 0)));

            migrationBuilder.AddColumn<string>(
                name: "ProgramName",
                table: "StudentCourses",
                type: "character varying(200)",
                maxLength: 200,
                nullable: false,
                defaultValue: "");

            // Backfill snapshots from student/program; keep discount lines summing to TotalDiscount.
            migrationBuilder.Sql(
                """
                UPDATE "StudentCourses" AS sc
                SET
                    "DiscountPercent" = s."DiscountPercent",
                    "EnrolledAt" = s."EnrolledAt",
                    "ProgramName" = p."Name"
                FROM "Students" AS s,
                     "Courses" AS c,
                     "Programs" AS p
                WHERE sc."StudentId" = s."Id"
                  AND c."Id" = sc."CourseId"
                  AND p."Id" = c."ProgramId";

                WITH totals AS (
                    SELECT "StudentId", SUM("FeeSnapshot") AS fee_sum
                    FROM "StudentCourses"
                    GROUP BY "StudentId"
                ),
                ranked AS (
                    SELECT
                        sc."Id",
                        sc."StudentId",
                        s."TotalDiscount",
                        ROW_NUMBER() OVER (
                            PARTITION BY sc."StudentId"
                            ORDER BY sc."CourseName", sc."Id"
                        ) AS rn,
                        COUNT(*) OVER (PARTITION BY sc."StudentId") AS cnt,
                        CASE
                            WHEN t.fee_sum = 0 THEN 0
                            ELSE ROUND(s."TotalDiscount"::numeric * sc."FeeSnapshot" / t.fee_sum)::int
                        END AS provisional
                    FROM "StudentCourses" AS sc
                    INNER JOIN "Students" AS s ON s."Id" = sc."StudentId"
                    INNER JOIN totals AS t ON t."StudentId" = sc."StudentId"
                ),
                adjusted AS (
                    SELECT
                        r."Id",
                        CASE
                            WHEN r.rn = r.cnt THEN r."TotalDiscount" - COALESCE((
                                SELECT SUM(r2.provisional)
                                FROM ranked AS r2
                                WHERE r2."StudentId" = r."StudentId" AND r2.rn < r.cnt
                            ), 0)
                            ELSE r.provisional
                        END AS amount
                    FROM ranked AS r
                )
                UPDATE "StudentCourses" AS sc
                SET "DiscountAmount" = a.amount
                FROM adjusted AS a
                WHERE sc."Id" = a."Id";
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "DiscountAmount",
                table: "StudentCourses");

            migrationBuilder.DropColumn(
                name: "DiscountPercent",
                table: "StudentCourses");

            migrationBuilder.DropColumn(
                name: "EnrolledAt",
                table: "StudentCourses");

            migrationBuilder.DropColumn(
                name: "ProgramName",
                table: "StudentCourses");
        }
    }
}
