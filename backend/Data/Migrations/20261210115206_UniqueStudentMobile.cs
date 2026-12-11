using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace StudentFeeDueLedger.Data.Migrations
{
    /// <inheritdoc />
    public partial class UniqueStudentMobile : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Students_Mobile",
                table: "Students");

            migrationBuilder.CreateIndex(
                name: "IX_Students_Mobile",
                table: "Students",
                column: "Mobile",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Students_Mobile",
                table: "Students");

            migrationBuilder.CreateIndex(
                name: "IX_Students_Mobile",
                table: "Students",
                column: "Mobile");
        }
    }
}
