using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using System.Text.Json.Serialization;

namespace CentralBusinessManagement.Models;

[Table("users", Schema = "public")]
public class User
{
    [Key]
    [Column("userID")]
    public long UserId { get; set; }

    [Column("name")]
    public string Name { get; set; } = string.Empty;

    [Column("email")]
    public string Email { get; set; } = string.Empty;

    [JsonIgnore]
    [Column("password_hash")]
    public string PasswordHash { get; set; } = string.Empty;

    [Column("roleID")]
    public long RoleId { get; set; }

    [ForeignKey(nameof(RoleId))]
    public Role? Role { get; set; }

    [Column("companyID")]
    public long? CompanyId { get; set; }

    [Column("branchID")]
    public long? BranchId { get; set; }

    [Column("is_active")]
    public bool IsActive { get; set; } = true;

    [Column("created_at")]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public DateTime CreatedAt { get; set; }

    [ConcurrencyCheck, Column("updated_at")]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public DateTime UpdatedAt { get; set; }
}
