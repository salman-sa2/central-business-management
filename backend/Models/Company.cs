using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace CentralBusinessManagement.Models;

[Table("companies", Schema = "public")]
public class Company
{
    [Column("reporting_currency")] public string Currency { get; set; } = "TRY";
    [Column("is_active")] public bool IsActive { get; set; } = true;
    [Key]
    [Column("companyID")]
    public long CompanyId { get; set; }

    [Column("name")]
    public string Name { get; set; } = string.Empty;

    [Column("description")]
    public string? Description { get; set; }

    [Column("created_at")]
    public DateTime CreatedAt { get; set; }

    [Column("updated_at")]
    public DateTime UpdatedAt { get; set; }
}
