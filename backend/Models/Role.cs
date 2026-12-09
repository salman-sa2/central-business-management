using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace CentralBusinessManagement.Models;

[Table("roles", Schema = "public")]
public class Role
{
    [Key]
    [Column("roleID")]
    public long RoleId { get; set; }

    [Column("name")]
    public string Name { get; set; } = string.Empty;

    [Column("level")]
    public short Level { get; set; }
}